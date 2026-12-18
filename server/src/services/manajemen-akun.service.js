import { authorizedProdiId } from './dosen.service.js';
import { lockLecturerAssignment } from './semester-quota.service.js';

const REVIEWER = 'REVIEWER';
const PEMBIMBING = 'PEMBIMBING';
const KAPRODI = 'KAPRODI';
const MANAGEABLE_ROLES = [REVIEWER, PEMBIMBING, KAPRODI];
const assignmentLabels = { [REVIEWER]: 'penugasan Reviewer', [PEMBIMBING]: 'bimbingan' };
const AUDIT_ENTITY = 'UserRole';
const ROLE_ACTIONS = { ROLE_ASSIGNED: 'ASSIGNED', ROLE_REVOKED: 'REVOKED' };
const accountSelect = {
  id: true,
  user_id: true,
  kode_dosen: true,
  nidn: true,
  nama_lengkap: true,
  status_data: true,
  user: { select: {
    login_id: true,
    status_akun: true,
    user_roles_diperoleh: { select: { role: { select: { kode_peran: true } } } },
  } },
};

export class AccountManagementError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function presentAccount({ id, user, ...profile }) {
  const { user_roles_diperoleh: memberships, ...account } = user;
  return { dosen_id: id, ...profile, ...account,
    roles: memberships.map(({ role }) => role.kode_peran).sort() };
}

async function findAccount(db, program_studi_id, user_id, select = accountSelect) {
  const row = await db.dosen.findFirst({ where: { program_studi_id, user_id }, select });
  if (!row) throw new AccountManagementError(404, 'ACCOUNT_NOT_FOUND', 'Akun dosen tidak ditemukan.');
  return row;
}

function activeAssignments(dosen_id, roleCode) {
  return {
    dosen_id, jenis_penugasan: roleCode, status_penugasan: 'AKTIF',
    ...(roleCode === PEMBIMBING ? { pengajuan: {
      status_pengajuan: { not: 'TIDAK_ACC' },
      penyelesaian_tahap: null,
      OR: [{ status_pengerjaan: null }, { status_pengerjaan: { notIn: ['SELESAI', 'DITUTUP'] } }],
    } } : {}),
  };
}

function pagination({ page, limit }, total) {
  return { page, limit, total };
}

export async function listDosenAccounts(db, query) {
  const { page, limit, search, status } = query;
  const where = { program_studi_id: await authorizedProdiId(db) };
  if (status) where.user = { status_akun: status };
  if (search) where.OR = [
    { nama_lengkap: { contains: search, mode: 'insensitive' } },
    { kode_dosen: { contains: search, mode: 'insensitive' } },
    { nidn: { contains: search } },
    { user: { login_id: { contains: search, mode: 'insensitive' } } },
  ];
  const [rows, total] = await db.$transaction([
    db.dosen.findMany({ where, select: accountSelect, orderBy: { id: 'asc' }, skip: (page - 1) * limit, take: limit }),
    db.dosen.count({ where }),
  ]);
  return { items: rows.map(presentAccount), pagination: pagination(query, total) };
}

export async function getDosenAccount(db, userId) {
  const row = await findAccount(db, await authorizedProdiId(db), userId);
  const [reviewer, supervisor] = await Promise.all([
    db.penugasanDosen.count({ where: activeAssignments(row.id, REVIEWER) }),
    db.penugasanDosen.count({ where: activeAssignments(row.id, PEMBIMBING) }),
  ]);
  return { ...presentAccount(row), active_reviewer_assignments: reviewer, active_supervisor_assignments: supervisor };
}

export async function listManageableRoles(db) {
  await authorizedProdiId(db);
  return db.role.findMany({ where: { kode_peran: { in: MANAGEABLE_ROLES } },
    select: { kode_peran: true, nama_peran: true } });
}

export async function listRoleHistory(db, userId, query) {
  await findAccount(db, await authorizedProdiId(db), userId, { id: true });
  const { page, limit } = query;
  const where = { entitas: AUDIT_ENTITY, entitas_id: BigInt(userId), aksi: { in: Object.keys(ROLE_ACTIONS) } };
  const [rows, total] = await db.$transaction([
    db.auditLog.findMany({ where, orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit, take: limit,
      select: { aksi: true, aktor_user_id: true, data_sebelum: true, data_sesudah: true, keterangan: true, created_at: true } }),
    db.auditLog.count({ where }),
  ]);
  const items = rows.map((row) => ({
    action: ROLE_ACTIONS[row.aksi],
    role_code: (row.data_sesudah ?? row.data_sebelum)?.role_code ?? null,
    actor_user_id: row.aktor_user_id,
    reason: row.keterangan,
    at: row.created_at,
  }));
  return { items, pagination: pagination(query, total) };
}

export function changeDosenRole(db, { actorUserId, userId, roleCode, reason, revoke }) {
  if (actorUserId === userId) {
    throw new AccountManagementError(403, 'SELF_ROLE_CHANGE_FORBIDDEN', 'Peran akun sendiri tidak dapat diubah.');
  }
  if (!MANAGEABLE_ROLES.includes(roleCode)) {
    throw new AccountManagementError(403, 'ROLE_NOT_MANAGEABLE', 'Peran ini tidak dapat diubah.');
  }

  return db.$transaction(async (tx) => {
    const prodiId = await authorizedProdiId(tx);
    const { id: dosenId } = await findAccount(tx, prodiId, userId, { id: true });
    if (roleCode === KAPRODI) {
      await tx.$queryRaw`SELECT id FROM program_studi WHERE id = ${prodiId} FOR NO KEY UPDATE`;
    } else {
      // Pakai lock yang sama dengan penugasan akademik agar pencabutan tidak berlomba dengan penugasan baru.
      await lockLecturerAssignment(tx, roleCode, dosenId);
    }
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR NO KEY UPDATE`;
    const account = presentAccount(await findAccount(tx, prodiId, userId));
    if (!revoke && (account.status_akun !== 'AKTIF' || account.status_data !== 'AKTIF')) {
      throw new AccountManagementError(409, 'ACCOUNT_INACTIVE', 'Akun dan profil dosen harus aktif.');
    }
    const role = await tx.role.findUnique({ where: { kode_peran: roleCode }, select: { id: true } });
    if (!role) throw new AccountManagementError(503, 'ROLE_UNAVAILABLE', 'Role belum tersedia di konfigurasi server.');
    const hasRole = account.roles.includes(roleCode);
    if (revoke && !hasRole) {
      throw new AccountManagementError(409, 'ROLE_NOT_ASSIGNED', 'Akun belum memiliki peran ini.');
    }
    if (!revoke && hasRole) {
      throw new AccountManagementError(409, 'ROLE_ALREADY_ASSIGNED', 'Akun sudah memiliki peran ini.');
    }
    const membership = { user_id: userId, role_id: role.id };
    if (revoke) {
      if (roleCode !== KAPRODI && await tx.penugasanDosen.findFirst({
        where: activeAssignments(dosenId, roleCode), select: { id: true },
      })) {
        throw new AccountManagementError(409, 'ACTIVE_ASSIGNMENT_EXISTS', `Selesaikan atau alihkan ${assignmentLabels[roleCode]} aktif terlebih dahulu.`);
      }
      await tx.userRole.delete({ where: { user_id_role_id: membership } });
      await tx.authSession.updateMany({
        where: { user_id: userId, active_role_id: role.id, revoked_at: null },
        data: { revoked_at: new Date() },
      });
    } else {
      if (roleCode === KAPRODI && await tx.userRole.findFirst({
        where: { role_id: role.id, user: { dosen: { program_studi_id: prodiId } } }, select: { user_id: true },
      })) {
        throw new AccountManagementError(409, 'KAPRODI_ALREADY_ASSIGNED', 'Cabut role Kaprodi lama sebelum menetapkan Kaprodi baru.');
      }
      await tx.userRole.create({ data: { ...membership, assigned_by_user_id: actorUserId } });
    }

    const event = revoke ? 'ROLE_REVOKED' : 'ROLE_ASSIGNED';
    await tx.auditLog.create({ data: {
      aktor_user_id: actorUserId, aksi: event, entitas: AUDIT_ENTITY, entitas_id: BigInt(userId),
      ...(revoke ? { data_sebelum: { role_code: roleCode } } : { data_sesudah: { role_code: roleCode } }),
      keterangan: reason,
    } });
    const roles = revoke ? account.roles.filter((code) => code !== roleCode) : [...account.roles, roleCode].sort();
    return { user_id: userId, roles, changed_role: roleCode, action: ROLE_ACTIONS[event] };
  }, { isolationLevel: 'ReadCommitted' });
}
