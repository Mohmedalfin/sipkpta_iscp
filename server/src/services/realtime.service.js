import { randomUUID } from 'node:crypto';
import { authorizedProdiId } from './mahasiswa.service.js';

const listeners = new Map();
export const ACADEMIC_SETTINGS_UPDATED = 'konfigurasi.akademik.updated';
const BIMBINGAN_UPDATED = 'bimbingan.updated';
const BIMBINGAN_DRAFT_UPDATED = 'bimbingan.draft.updated';
const activeBimbinganSupervisor = {
  jenis_penugasan: 'PEMBIMBING',
  status_penugasan: 'AKTIF',
  dosen: { status_data: 'AKTIF' },
};

const MAX_PENDING_EVENTS = 64;
const DELIVERY_TIMEOUT_MS = 10000;

export function subscribeToUser(userId, listener, role = 'MAHASISWA', { onDisconnect = () => {} } = {}) {
  const group = listeners.get(userId) ?? new Set();
  const entry = { role, enqueue };
  const pending = new Map();
  let active = true;
  let draining = false;
  let timer;
  group.add(entry);
  listeners.set(userId, group);

  function unsubscribe() {
    if (!active) return;
    active = false;
    clearTimeout(timer);
    pending.clear();
    group.delete(entry);
    if (!group.size && listeners.get(userId) === group) listeners.delete(userId);
  }

  function disconnect() {
    unsubscribe();
    try { onDisconnect(); } catch { /* Transport may already be closed. */ }
  }

  async function drain() {
    draining = true;
    try {
      while (active && pending.size) {
        const [key, event] = pending.entries().next().value;
        pending.delete(key);
        timer = setTimeout(disconnect, DELIVERY_TIMEOUT_MS);
        timer.unref?.();
        try { await listener(event); } catch { disconnect(); }
        finally { clearTimeout(timer); }
      }
    } finally { draining = false; }
  }

  function enqueue(event) {
    if (!active) return;
    const key = `${event.type}:${event.resource_type}:${event.resource_id}`;
    if (!pending.has(key) && pending.size >= MAX_PENDING_EVENTS) return disconnect();
    // Events are invalidation hints; only the latest pending hint per resource is needed.
    pending.set(key, event);
    if (!draining) void drain();
  }

  return unsubscribe;
}

export function publishAcademicSettingsChange(resource, row) {
  const event = { event_id: randomUUID(), schema_version: 1, type: ACADEMIC_SETTINGS_UPDATED,
    resource_type: resource, resource_id: row.id, occurred_at: new Date().toISOString(),
    ...(resource === 'requirements' && {
      periode_akademik_id: row.periode_akademik_id, tahap_akademik_id: row.tahap_akademik_id,
      jenis_pengajuan: row.jenis_pengajuan, pilihan_topik: row.pilihan_topik, jenis_dokumen_id: row.jenis_dokumen_id,
    }),
  };
  for (const entries of listeners.values()) {
    for (const { role, enqueue } of entries) {
      if (role === 'ADMIN_PRODI') enqueue(event);
    }
  }
}

export function publishNotificationChanges(userIds) {
  for (const userId of new Set(userIds)) {
    const entries = listeners.get(userId);
    if (!entries) continue;
    const event = { event_id: randomUUID(), schema_version: 1,
      type: 'notifikasi.updated', resource_type: 'notifikasi', resource_id: 0,
      occurred_at: new Date().toISOString() };
    for (const { enqueue } of entries) enqueue(event);
  }
}

export async function publishReviewChanges(prisma, applicationIds) {
  return publishApplicationChanges(prisma, applicationIds, 'pengajuan.review.updated');
}

export async function canReceiveApplicationEvent(prisma, user, event) {
  const id = event.resource_id;
  if (user.activeRole === 'MAHASISWA') return Boolean(await prisma.pengajuan.findFirst({
    where: { id, mahasiswa: { user_id: user.id } }, select: { id: true } }));
  if (event.type === BIMBINGAN_DRAFT_UPDATED) return false;
  if (event.type === BIMBINGAN_UPDATED) {
    if (user.activeRole !== 'PEMBIMBING') return false;
    return Boolean(await prisma.penugasanDosen.findFirst({
      where: { ...activeBimbinganSupervisor, pengajuan_id: id,
        dosen: { ...activeBimbinganSupervisor.dosen, user_id: user.id } },
      select: { id: true },
    }));
  }
  if (user.activeRole === 'REVIEWER') {
    const assignment = await prisma.penugasanDosen.findFirst({ where: {
    pengajuan_id: id, jenis_penugasan: 'REVIEWER',
    ...(event.type === 'pengajuan.assignment.updated' ? {} : { status_penugasan: 'AKTIF' }),
    dosen: { user_id: user.id, status_data: 'AKTIF' },
    }, select: { id: true, dosen: { select: { program_studi_id: true } },
      pengajuan: { select: { mahasiswa: { select: { program_studi_id: true } } } } } });
    return Boolean(assignment && assignment.dosen.program_studi_id === assignment.pengajuan.mahasiswa.program_studi_id);
  }
  if (['ADMIN_PRODI', 'KAPRODI'].includes(user.activeRole)) {
    const prodiId = await authorizedProdiId(prisma);
    return Boolean(await prisma.pengajuan.findFirst({ where: { id,
      mahasiswa: { program_studi_id: prodiId } }, select: { id: true } }));
  }
  return false;
}

function enqueueForRole(userId, activeRole, event) {
  for (const { role, enqueue } of listeners.get(userId) ?? []) {
    if (role === activeRole) enqueue(event);
  }
}

export async function publishApplicationChanges(prisma, applicationIds, type) {
  const guidance = type === BIMBINGAN_UPDATED || type === BIMBINGAN_DRAFT_UPDATED;
  if (!applicationIds.length || (guidance && !listeners.size)) return;
  try {
    const rows = await prisma.pengajuan.findMany({ where: { id: { in: [...new Set(applicationIds)] } },
      select: { id: true, periode_akademik_id: true, mahasiswa: { select: { user_id: true } },
        tahap_akademik: { select: { kode_tahap: true } },
        ...(type === BIMBINGAN_UPDATED && { penugasan_dosen: {
          where: activeBimbinganSupervisor, select: { dosen: { select: { user_id: true } } },
        } }),
      } });
    for (const row of rows) {
      const event = { event_id: randomUUID(), schema_version: 1,
        type, resource_type: 'pengajuan', resource_id: row.id,
        occurred_at: new Date().toISOString(),
        ...((!guidance || row.tahap_akademik?.kode_tahap === 'TA') && { periode_akademik_id: row.periode_akademik_id }),
        ...(['ISCP', 'TA'].includes(row.tahap_akademik?.kode_tahap) ? { tahap: row.tahap_akademik.kode_tahap } : {}) };
      if (guidance) {
        enqueueForRole(row.mahasiswa.user_id, 'MAHASISWA', event);
        for (const { dosen } of row.penugasan_dosen ?? []) {
          enqueueForRole(dosen.user_id, 'PEMBIMBING', event);
        }
        continue;
      }
      for (const [userId, entries] of listeners) {
        for (const { enqueue, role } of entries) {
          if (role === 'PEMBIMBING' || role === 'MAHASISWA' && userId !== row.mahasiswa.user_id) continue;
          enqueue(event);
        }
      }
    }
  } catch { console.error('Realtime application publication failed.'); }
}

/** Jalankan operasi hingga commit, kemudian terbitkan event tanpa mengubah respons bisnis. */
export async function afterApplicationChange(prisma, type, operation, ids) {
  const result = await operation();
  try {
    const applicationIds = typeof ids === 'function' ? await ids(result) : ids;
    await publishApplicationChanges(prisma, applicationIds, type);
  } catch { console.error('Realtime publication failed.'); }
  return result;
}
