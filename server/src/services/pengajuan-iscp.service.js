import { presentIscpFinalization, readIscpFinalization } from './finalisasi-iscp-readiness.service.js';
import { ownStudent, serializable } from './pengajuan-kp.service.js';
import { afterKpChange } from './realtime.service.js';
import { lockKpApplication } from './kp-application-lock.service.js';
import { assertIscpPrerequisite, loadIscpContext } from './pengajuan-iscp-context.service.js';
import { ISCP_SCOPE, IscpApplicationError, iscpProposalCode, iscpRequirements, lockIscpRequirements } from './pengajuan-iscp-rules.service.js';

const topicFields = ['judul_penelitian', 'objek_penelitian', 'lokasi_penelitian'];
const academicFields = ['ipk_saat_pengajuan', 'jumlah_sks_saat_pengajuan', 'memiliki_nilai_de', 'daftar_mk_nilai_de'];
export const iscpTopicSelect = {
  id: true, nomor_versi: true, topik_penelitian_id: true,
  judul_penelitian: true, objek_penelitian: true, lokasi_penelitian: true,
};
const statusFields = {
  BERKAS: { status: 'status_pemeriksaan_berkas', at: 'diperiksa_berkas_at' },
  NILAI: { status: 'status_pemeriksaan_akademik', at: 'akademik_diperiksa_at' },
};
const summary = {
  id: true, nomor_pengajuan: true, periode_akademik_id: true, pilihan_topik: true,
  pengajuan_prasyarat_id: true, status_pengajuan: true, status_pengerjaan: true,
  status_pemeriksaan_berkas: true, status_pemeriksaan_akademik: true, diajukan_at: true,
  versi_topik: { select: iscpTopicSelect },
  periode_akademik: { select: { id: true, tahun_ajaran: true, semester: true } },
};

function takeFields(input, fields) {
  return Object.fromEntries(fields.filter((field) => Object.hasOwn(input, field)).map((field) => [field, input[field]]));
}

export async function ownedIscp(db, userId, id, select, student) {
  const owner = student ?? await ownStudent(db, userId);
  const application = await db.pengajuan.findFirst({
    where: { ...ISCP_SCOPE, id, mahasiswa_id: owner.id }, select,
  });
  if (!application) throw new IscpApplicationError(404, 'APPLICATION_NOT_FOUND', 'Pengajuan ISCP tidak ditemukan.');
  return application;
}

export const iscpMutationSelect = {
  ...summary, tahap_akademik_id: true, topik_penelitian_id: true,
  topik_penelitian: { select: { tema_penelitian_id: true, mahasiswa_id: true } },
  pernyataan_kebenaran_disetujui_at: true, diperiksa_berkas_at: true, akademik_diperiksa_at: true,
  penugasan_dosen: { where: { jenis_penugasan: 'PEMBIMBING', status_penugasan: 'AKTIF' },
    select: { id: true }, take: 1 },
  dokumen_pengajuan: { where: { is_terkini: true }, select: {
    id: true, persyaratan_pengajuan_id: true, sumber_dokumen: true, sumber_dokumen_pengajuan_id: true,
    status_pemeriksaan: true, dokumen: { select: { mime_type: true } },
  } },
};

export function assertIscpEditable(row) {
  if (row.penugasan_dosen.length || ['SELESAI', 'DITUTUP'].includes(row.status_pengerjaan)) {
    throw new IscpApplicationError(409, 'APPLICATION_FINALIZED', 'Pengajuan ISCP sudah terkunci.');
  }
}

async function createTopic(tx, studentId, themeId) {
  const theme = await tx.temaPenelitian.findFirst({ where: { id: themeId, is_aktif: true }, select: { id: true } });
  if (!theme) throw new IscpApplicationError(422, 'INVALID_THEME', 'Tema penelitian tidak tersedia.');
  return tx.topikPenelitian.create({ data: { mahasiswa_id: studentId, tema_penelitian_id: theme.id }, select: { id: true } });
}

export async function createIscpTopicVersion(tx, topicId, input, prior = {}) {
  await tx.$queryRaw`SELECT id FROM topik_penelitian WHERE id = ${topicId} FOR UPDATE`;
  const numbers = await tx.versiTopik.aggregate({ where: { topik_penelitian_id: topicId }, _max: { nomor_versi: true } });
  const version = (numbers._max.nomor_versi ?? 0) + 1;
  if (version > 32767) throw new IscpApplicationError(409, 'VERSION_LIMIT', 'Batas versi topik sudah tercapai.');
  return tx.versiTopik.create({ data: {
    ...takeFields(prior, topicFields), ...takeFields(input, topicFields),
    topik_penelitian_id: topicId, nomor_versi: version,
  }, select: { id: true } });
}

export async function createIscpDraft(db, userId, input) {
  return db.$transaction(async (tx) => {
    const student = await ownStudent(tx, userId);
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(20261105, ${student.id}::int) IS NULL AS locked`;
    await lockIscpRequirements(tx, input.periode_akademik_id);
    const source = await assertIscpPrerequisite(tx, userId, student.id, input.pengajuan_prasyarat_id);
    const context = await loadIscpContext(tx, input.periode_akademik_id, input.pilihan_topik);
    const existing = await tx.pengajuan.findFirst({ where: { ...ISCP_SCOPE,
      mahasiswa_id: student.id, periode_akademik_id: input.periode_akademik_id }, select: { id: true } });
    if (existing) throw new IscpApplicationError(409, 'APPLICATION_ALREADY_EXISTS',
      'Pengajuan ISCP pada periode ini sudah ada.', existing);

    const isContinuation = input.pilihan_topik === 'LANJUT';
    if (isContinuation && (!source.topik_penelitian || source.topik_penelitian.mahasiswa_id !== student.id ||
        source.versi_topik?.topik_penelitian_id !== source.topik_penelitian_id || !source.versi_topik?.judul_penelitian)) {
      throw new IscpApplicationError(409, 'KP_TOPIC_UNAVAILABLE', 'Topik resmi KP untuk jalur LANJUT tidak tersedia.');
    }
    if (isContinuation && input.tema_penelitian_id !== undefined &&
        input.tema_penelitian_id !== source.topik_penelitian.tema_penelitian_id) {
      throw new IscpApplicationError(422, 'INVALID_CONTINUATION_THEME', 'Tema jalur LANJUT mengikuti pengajuan KP.');
    }
    const topicId = isContinuation ? source.topik_penelitian_id
      : (await createTopic(tx, student.id, input.tema_penelitian_id)).id;
    const version = await createIscpTopicVersion(tx, topicId, input, isContinuation ? source.versi_topik : {});
    return tx.pengajuan.create({ data: {
      ...takeFields(input, academicFields), mahasiswa_id: student.id, tahap_akademik_id: context.stageId,
      periode_akademik_id: input.periode_akademik_id, jenis_pengajuan: 'REGULER', pilihan_topik: input.pilihan_topik,
      pengajuan_prasyarat_id: source.id, topik_penelitian_id: topicId, versi_topik_id: version.id,
    }, select: summary });
  }, { isolationLevel: 'ReadCommitted' });
}

export async function listOwnIscp(db, userId, query) {
  const student = await ownStudent(db, userId);
  const where = { ...ISCP_SCOPE, mahasiswa_id: student.id,
    ...(query.periode ? { periode_akademik_id: query.periode } : {}),
    ...(query.status ? { status_pengajuan: query.status } : {}) };
  const [items, total] = await Promise.all([
    db.pengajuan.findMany({ where, orderBy: { id: 'desc' }, skip: (query.page - 1) * query.limit,
      take: query.limit, select: summary }),
    db.pengajuan.count({ where }),
  ]);
  return { items, pagination: { page: query.page, limit: query.limit, total, total_pages: Math.ceil(total / query.limit) } };
}

const assignmentSelect = {
  id: true, jenis_penugasan: true, status_penugasan: true, sumber_penugasan: true,
  asal_penugasan_id: true, mulai_at: true, berakhir_at: true,
  dosen: { select: { id: true, nama_lengkap: true } },
};
const docSelect = {
  id: true, nomor_versi: true, is_terkini: true, status_pemeriksaan: true, catatan_pemeriksaan: true,
  sumber_dokumen_pengajuan_id: true, diperiksa_oleh_user_id: true, diperiksa_at: true,
  persyaratan_pengajuan: { select: { id: true, jenis_dokumen: { select: { kode_jenis: true, nama_jenis: true } } } },
  dokumen: { select: { nama_file_asli: true, mime_type: true, ukuran_bytes: true } },
};
const presentDoc = (item) => ({ ...item, dokumen: { ...item.dokumen, ukuran_bytes: Number(item.dokumen.ukuran_bytes) } });

export async function getOwnIscp(db, userId, id) {
  const row = await ownedIscp(db, userId, id, {
    ...summary, tahap_akademik_id: true, ...Object.fromEntries(academicFields.map((field) => [field, true])),
    catatan_pemeriksaan_berkas: true, catatan_pemeriksaan_akademik: true, catatan_keputusan: true,
    topik_penelitian: { select: { id: true, tema_penelitian_id: true } },
    penugasan_dosen: { where: { status_penugasan: 'AKTIF' }, select: assignmentSelect },
    dokumen_pengajuan: { where: { is_terkini: true }, select: docSelect },
  });
  const [requirements, readiness] = await Promise.all([
    iscpRequirements(db, row.periode_akademik_id, row.tahap_akademik_id, [row.pilihan_topik]),
    readIscpFinalization(db, row.id),
  ]);
  const reusable = requirements.filter((requirement) => requirement.boleh_gunakan_dokumen_sebelumnya &&
    requirement.jenis_dokumen.kode_jenis !== iscpProposalCode());
  const candidates = reusable.length && row.pengajuan_prasyarat_id
    ? await db.dokumenPengajuan.findMany({ where: { pengajuan_id: row.pengajuan_prasyarat_id, is_terkini: true,
      status_pemeriksaan: { in: ['BELUM_DIPERIKSA', 'OK_LENGKAP'] },
      pengajuan: { mahasiswa: { user_id: userId }, tahap_akademik: { kode_tahap: 'KP' },
        status_pengajuan: 'ACC', status_pengerjaan: 'SELESAI', status_pemeriksaan_berkas: 'OK_LENGKAP' },
      persyaratan_pengajuan: { jenis_dokumen_id: { in: reusable.map((rule) => rule.jenis_dokumen_id) } },
      dokumen: { mime_type: 'application/pdf', checksum_sha256: { not: null } },
    }, select: { id: true, dokumen: { select: { nama_file_asli: true } },
      persyaratan_pengajuan: { select: { jenis_dokumen_id: true } } } }) : [];
  return {
    ...row, finalisasi: readiness ? presentIscpFinalization(readiness) : null,
    dokumen_pengajuan: row.dokumen_pengajuan.map(presentDoc),
    persyaratan: requirements.map(({ id: ruleId, is_wajib, boleh_gunakan_dokumen_sebelumnya, petunjuk, jenis_dokumen }) => ({
      id: ruleId, is_wajib, boleh_gunakan_dokumen_sebelumnya, petunjuk,
      sumber_guna_ulang: boleh_gunakan_dokumen_sebelumnya ? candidates
        .filter((item) => item.persyaratan_pengajuan.jenis_dokumen_id === jenis_dokumen.id)
        .map((item) => ({ id: item.id, nama_file_asli: item.dokumen.nama_file_asli })) : [],
      jenis_dokumen: { kode_jenis: jenis_dokumen.kode_jenis, nama_jenis: jenis_dokumen.nama_jenis,
        format_diizinkan: jenis_dokumen.format_diizinkan, maks_ukuran_mb: jenis_dokumen.maks_ukuran_mb },
    })),
  };
}

export async function getOwnIscpHistory(db, userId, id) {
  const row = await ownedIscp(db, userId, id, {
    riwayat_status: { orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      select: { id: true, jenis_status: true, status_sebelum: true, status_sesudah: true, catatan: true, created_at: true } },
    dokumen_pengajuan: { orderBy: { id: 'desc' }, select: docSelect },
    penugasan_dosen: { orderBy: { id: 'desc' }, select: { ...assignmentSelect,
      review_proposal: { select: { riwayat_review: { orderBy: { putaran_ke: 'desc' }, select: {
        id: true, hasil_review: true, catatan_reviewer: true, reviewed_at: true,
        dokumen_pengajuan_id: true, versi_topik_id: true,
      } } } } } },
  });
  return { ...row, riwayat_status: row.riwayat_status.map((item) => ({ ...item, id: String(item.id) })),
    dokumen_pengajuan: row.dokumen_pengajuan.map(presentDoc),
    penugasan_dosen: row.penugasan_dosen.map((item) => ({ ...item, review_proposal: item.review_proposal ? {
      riwayat_review: item.review_proposal.riwayat_review.map((review) => ({ ...review, id: String(review.id) })),
    } : null })) };
}

async function saveIscpChanges(tx, studentId, row, input) {
  let topicId = row.topik_penelitian_id;
  if (input.tema_penelitian_id && input.tema_penelitian_id !== row.topik_penelitian.tema_penelitian_id) {
    if (row.pilihan_topik !== 'BARU') throw new IscpApplicationError(422, 'INVALID_CONTINUATION_THEME', 'Tema jalur LANJUT mengikuti KP.');
    topicId = (await createTopic(tx, studentId, input.tema_penelitian_id)).id;
  }
  const changesTopic = topicId !== row.topik_penelitian_id || topicFields.some((key) =>
    Object.hasOwn(input, key) && input[key] !== row.versi_topik[key]);
  const version = changesTopic ? await createIscpTopicVersion(tx, topicId, input, row.versi_topik) : row.versi_topik;
  return tx.pengajuan.update({ where: { id: row.id }, data: {
    ...takeFields(input, academicFields), topik_penelitian_id: topicId, versi_topik_id: version.id,
  }, select: summary });
}

export async function updateIscpDraft(db, userId, id, input) {
  return serializable(db, async (tx) => {
    await lockKpApplication(tx, id);
    const student = await ownStudent(tx, userId);
    const row = await ownedIscp(tx, userId, id, iscpMutationSelect, student);
    assertIscpEditable(row);
    if (row.status_pengajuan !== 'DRAFT') throw new IscpApplicationError(409, 'APPLICATION_LOCKED', 'Hanya draft ISCP yang dapat diedit.');
    return saveIscpChanges(tx, student.id, row, input);
  });
}

export function assertCompleteIscp(row, context) {
  const missingFields = topicFields.filter((field) => !row.versi_topik?.[field]?.trim());
  if (missingFields.length) throw new IscpApplicationError(422, 'INCOMPLETE_FORM', 'Topik ISCP belum lengkap.', { missing: missingFields });
  const docs = new Map(row.dokumen_pengajuan.map((item) => [item.persyaratan_pengajuan_id, item]));
  const proposal = docs.get(context.proposal.id);
  const missing = context.requirements.filter((item) => item.is_wajib &&
    (!docs.has(item.id) || ['BELUM_OK', 'DITOLAK'].includes(docs.get(item.id).status_pemeriksaan)))
    .map((item) => item.jenis_dokumen.kode_jenis);
  const proposalCode = context.proposal.jenis_dokumen.kode_jenis;
  if ((!proposal || proposal.sumber_dokumen !== 'UNGGAH_BARU' || proposal.sumber_dokumen_pengajuan_id ||
       proposal.dokumen.mime_type !== 'application/pdf') && !missing.includes(proposalCode)) missing.push(proposalCode);
  if (missing.length) throw new IscpApplicationError(422, 'INCOMPLETE_DOCUMENTS', 'Dokumen ISCP belum lengkap.', { missing });
}

export async function submitIscp(db, userId, id) {
  return afterKpChange(db, 'pengajuan.administration.updated', () => serializable(db, async (tx) => {
    await lockKpApplication(tx, id);
    const student = await ownStudent(tx, userId);
    const row = await ownedIscp(tx, userId, id, iscpMutationSelect, student);
    if (row.status_pengajuan === 'DIAJUKAN' && row.diajukan_at && row.pernyataan_kebenaran_disetujui_at) {
      return { id, status_pengajuan: row.status_pengajuan, diajukan_at: row.diajukan_at, idempotent: true };
    }
    assertIscpEditable(row);
    if (row.status_pengajuan !== 'DRAFT' || row.status_pemeriksaan_berkas !== 'BELUM_DIPERIKSA' ||
        row.status_pemeriksaan_akademik !== 'BELUM_DIPERIKSA') {
      throw new IscpApplicationError(409, 'APPLICATION_LOCKED', 'Pengajuan ISCP tidak dapat dikirim.');
    }
    await assertIscpPrerequisite(tx, userId, student.id, row.pengajuan_prasyarat_id);
    const context = await loadIscpContext(tx, row.periode_akademik_id, row.pilihan_topik);
    assertCompleteIscp(row, context);
    const now = new Date();
    await tx.pengajuan.update({ where: { id }, data: { status_pengajuan: 'DIAJUKAN',
      diajukan_at: now, pernyataan_kebenaran_disetujui_at: now } });
    await tx.riwayatStatusPengajuan.create({ data: { pengajuan_id: id, jenis_status: 'PENGAJUAN',
      status_sebelum: 'DRAFT', status_sesudah: 'DIAJUKAN', diubah_oleh_user_id: userId } });
    return { id, status_pengajuan: 'DIAJUKAN', diajukan_at: now, idempotent: false };
  }), (result) => result.idempotent ? [] : [id]);
}

export async function auditIscpRevision(tx, userId, id, category, before, after) {
  await tx.auditLog.create({ data: { aktor_user_id: userId, entitas: 'Pengajuan', entitas_id: BigInt(id),
    aksi: 'ISCP_REVISI_' + category, data_sebelum: before, data_sesudah: after } });
}

export async function reviseIscpAdministration(db, userId, id, input) {
  return afterKpChange(db, 'pengajuan.administration.updated', () => serializable(db, async (tx) => {
    await lockKpApplication(tx, id);
    const student = await ownStudent(tx, userId);
    const row = await ownedIscp(tx, userId, id, {
      ...iscpMutationSelect, ...Object.fromEntries(academicFields.map((field) => [field, true])),
    }, student);
    assertIscpEditable(row);
    if (row.status_pengajuan !== 'DIAJUKAN' &&
        !(row.status_pengajuan === 'ACC' && input.kategori === 'BERKAS' && input.aksi === 'KIRIM')) {
      throw new IscpApplicationError(409, 'REVISION_NOT_ALLOWED', 'Perbaikan administratif ISCP belum tersedia.');
    }
    const rule = statusFields[input.kategori];
    if (row[rule.status] !== 'BELUM_OK') {
      throw new IscpApplicationError(409, 'REVISION_NOT_ALLOWED', 'Kategori ini belum terbuka untuk diperbaiki.');
    }
    if (input.aksi === 'SIMPAN') {
      const fields = input.kategori === 'BERKAS' ? topicFields : academicFields;
      const changes = takeFields(input.fields, fields);
      const before = input.kategori === 'BERKAS' ? row.versi_topik : row;
      const changed = Object.keys(changes).some((key) => String(changes[key] ?? '') !== String(before[key] ?? ''));
      if (!changed) throw new IscpApplicationError(409, 'NO_REVISION', 'Tidak ada perubahan untuk disimpan.');
      const updated = await saveIscpChanges(tx, student.id, row, changes);
      await auditIscpRevision(tx, userId, id, input.kategori,
        { versi_topik_id: row.versi_topik.id }, { versi_topik_id: updated.versi_topik.id, fields: Object.keys(changes) });
      return updated;
    }
    const revision = await tx.auditLog.findFirst({ where: { entitas: 'Pengajuan', entitas_id: BigInt(id),
      aktor_user_id: userId, aksi: 'ISCP_REVISI_' + input.kategori, created_at: { gt: row[rule.at] ?? new Date() } },
    select: { id: true } });
    if (!revision) throw new IscpApplicationError(409, 'REVISION_NOT_READY', 'Simpan perubahan sebelum mengirim perbaikan.');
    if (input.kategori === 'BERKAS') {
      const context = await loadIscpContext(tx, row.periode_akademik_id, row.pilihan_topik, { requireOpen: false });
      assertCompleteIscp(row, context);
      const active = new Set(context.requirements.map((requirement) => requirement.id));
      const rejected = row.dokumen_pengajuan.filter((doc) =>
        active.has(doc.persyaratan_pengajuan_id) && ['BELUM_OK', 'DITOLAK'].includes(doc.status_pemeriksaan));
      if (rejected.length) throw new IscpApplicationError(422, 'DOCUMENTS_REQUIRE_CORRECTION',
        'Perbaiki semua dokumen terkini yang ditolak.', { dokumen_pengajuan_ids: rejected.map((doc) => doc.id) });
    }
    await tx.pengajuan.update({ where: { id }, data: { [rule.status]: 'BELUM_DIPERIKSA' } });
    await tx.riwayatStatusPengajuan.create({ data: { pengajuan_id: id, jenis_status: input.kategori,
      status_sebelum: 'BELUM_OK', status_sesudah: 'BELUM_DIPERIKSA', diubah_oleh_user_id: userId,
      catatan: 'Perbaikan ISCP dikirim oleh mahasiswa.' } });
    return { id, status_pengajuan: row.status_pengajuan, kategori_dikirim: input.kategori };
  }), input.aksi === 'KIRIM' ? [id] : []);
}
