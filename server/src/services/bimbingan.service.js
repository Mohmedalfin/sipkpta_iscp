import { TA_POLICY } from './ta-policy.service.js';
import { Prisma } from '@prisma/client';
import { regularFinalizationRows as stageFinalizationRows, readRegularFinalization as getStageFinalization } from './shared/finalisasi-readiness-core.service.js';
import { lockApplication } from './pengajuan-lock.service.js';
import { createNotifikasi, studentRecipient } from './notifikasi.service.js';
import { publishApplicationChanges } from './realtime.service.js';
import { createHash, randomUUID } from 'node:crypto';
import { readPrivateDocument, removePrivateDocument, validatePdfDocument, writePrivateDocument } from './data-diri.service.js';
import { serializable } from './pengajuan-kp.service.js';
import { getStorageBucketName, getSupabaseClient, isSupabaseStorageConfigured } from './supabase-storage.service.js';
import { academicApplicationScope, approvedExtensionScope, openExtensionGuidanceIds } from './shared/academic-execution.service.js';
import { EXTENSION_APPLICATION } from './shared/perpanjangan-rules.service.js';

export const BIMBINGAN = Object.freeze({
  OFFLINE: 'OFFLINE', ONLINE: 'ONLINE', DRAFT: 'DRAFT', MENUNGGU: 'MENUNGGU_VALIDASI',
  VALID: 'TERVALIDASI', REVISI: 'PERLU_PERBAIKAN', DITOLAK: 'DITOLAK',
  KIRIM: 'KIRIM', KIRIM_REVISI: 'KIRIM_REVISI', PERIKSA: 'PERIKSA',
});
const MAX_FILES = 3;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const activeSupervisor = { jenis_penugasan: 'PEMBIMBING', status_penugasan: 'AKTIF' };
const submittedBimbingan = { not: BIMBINGAN.DRAFT };
const privatePdfType = { maks_ukuran_mb: 5, format_diizinkan: ['PDF'] };

export class BimbinganError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const notFound = () => new BimbinganError(404, 'BIMBINGAN_NOT_FOUND', 'Bimbingan tidak ditemukan.');
const conflict = (message = 'Status atau versi bimbingan berubah; muat ulang.') =>
  new BimbinganError(409, 'BIMBINGAN_CONFLICT', message);

async function studentId(db, userId) {
  const row = await db.mahasiswa.findUnique({ where: { user_id: userId },
    select: { id: true, status_data: true } });
  if (!row || row.status_data !== 'AKTIF') throw new BimbinganError(403, 'PROFILE_UNAVAILABLE', 'Profil mahasiswa tidak aktif.');
  return row.id;
}

async function supervisorProfile(db, userId) {
  const row = await db.dosen.findUnique({ where: { user_id: userId },
    select: { id: true, program_studi_id: true, status_data: true } });
  if (!row || row.status_data !== 'AKTIF') throw new BimbinganError(403, 'PROFILE_UNAVAILABLE', 'Profil pembimbing tidak aktif.');
  return row;
}

const stageScope = (stage) => stage === 'KP' ? { tahap_akademik: { kode_tahap: 'KP' } } : academicApplicationScope(stage);

async function application(db, id, actorId, actor, stage) {
  const scope = actor === 'student'
    ? { ...stageScope(stage), mahasiswa_id: await studentId(db, actorId) }
    : supervisorApplicationScope(await supervisorProfile(db, actorId), stage, { includeHistory: true });
  const row = await db.pengajuan.findFirst({ where: { id, ...scope },
    select: { id: true, jenis_pengajuan: true, status_pengajuan: true, status_pengerjaan: true,
      tahap_akademik_id: true, periode_akademik_id: true, penyelesaian_tahap: { select: { id: true } },
      mahasiswa: { select: { id: true, nim: true, nama_lengkap: true } },
      versi_topik: { select: { judul_penelitian: true } },
      penugasan_dosen: { where: activeSupervisor, select: { id: true, dosen_id: true } } } });
  if (!row) throw notFound();
  return row;
}

function isOpenForGuidance(row) {
  return row.status_pengajuan === 'ACC' && !row.penyelesaian_tahap &&
    !['SELESAI', 'DITUTUP'].includes(row.status_pengerjaan) && row.penugasan_dosen.length === 1;
}

async function canModifyGuidance(db, row, stage) {
  if (!isOpenForGuidance(row)) return false;
  if (row.jenis_pengajuan === EXTENSION_APPLICATION) {
    return (await openExtensionGuidanceIds(db, Prisma.sql`p.id = ${row.id}`)).length === 1;
  }
  if (stage === 'KP') return true;
  const readiness = await getStageFinalization(db, row.id, undefined, stage);
  return Boolean(readiness?.is_ready && readiness.pembimbing_valid);
}

async function assertActive(db, row, stage) {
  if (!await canModifyGuidance(db, row, stage)) {
    throw new BimbinganError(409, 'BIMBINGAN_UNAVAILABLE', 'Pengajuan belum siap untuk bimbingan atau sudah selesai.');
  }
}

export async function studentContext(db, userId, selectedId = null, stage = 'KP') {
  const owner = await studentId(db, userId);
  const scope = { mahasiswa_id: owner, ...stageScope(stage) };
  const orderBy = [{ created_at: 'desc' }, { id: 'desc' }];
  const select = { id: true, nomor_pengajuan: true, status_pengajuan: true,
    versi_topik: { select: { judul_penelitian: true } },
    penugasan_dosen: { where: activeSupervisor, select: { id: true, mulai_at: true,
      dosen: { select: { id: true, kode_dosen: true, nidn: true, nama_lengkap: true } } } } };
  const extension = await db.pengajuan.findFirst({ where: { ...approvedExtensionScope,
    mahasiswa_id: owner, tahap_akademik: { kode_tahap: stage }, ...(selectedId && { id: selectedId }) },
  orderBy: [{ periode_akademik: { tanggal_mulai: 'desc' } }, { id: 'desc' }],
  select: { ...select, jenis_pengajuan: true, status_pengerjaan: true } });
  const extensionActive = extension ? (await openExtensionGuidanceIds(db, Prisma.sql`p.id = ${extension.id}`)).length === 1 : false;
  const extensionContext = () => {
    const { penugasan_dosen, ...summary } = extension;
    return { ...summary, pembimbing: penugasan_dosen[0] ?? null, bimbingan_aktif: extensionActive };
  };
  if (extension && (selectedId || extensionActive)) return extensionContext();
  if (stage !== 'KP') {
    const [target] = await db.$queryRaw(Prisma.sql`
      ${stageFinalizationRows(Prisma.sql`m.id = ${owner} ${selectedId ? Prisma.sql`AND p.id = ${selectedId}` : Prisma.empty}`, stage)}
      SELECT id, (is_ready AND pembimbing_valid) AS available
      FROM classified ORDER BY (is_ready AND pembimbing_valid) DESC, id DESC LIMIT 1`);
    if (!target && selectedId) throw notFound();
    if (extension && !target?.available && (!target || extension.id > target.id)) return extensionContext();
    if (!target) return null;
    const row = await db.pengajuan.findFirst({ where: { id: target.id, ...scope }, select: { ...select, status_pengerjaan: true } });
    if (!row) return null;
    const { penugasan_dosen, ...summary } = row;
    return { ...summary, pembimbing: penugasan_dosen[0] ?? null,
      bimbingan_aktif: target.available && (stage !== 'TA' || penugasan_dosen.length === 1) };
  }
  const ordinaryScope = { ...scope, jenis_pengajuan: { not: EXTENSION_APPLICATION } };
  const active = await db.pengajuan.findFirst({ where: { ...ordinaryScope, status_pengajuan: 'ACC',
    penyelesaian_tahap: null, OR: [{ status_pengerjaan: null }, { status_pengerjaan: { notIn: ['SELESAI', 'DITUTUP'] } }],
    penugasan_dosen: { some: activeSupervisor } }, orderBy, select });
  const row = active ?? await db.pengajuan.findFirst({ where: ordinaryScope, orderBy, select });
  if (!active && extension && (!row || extension.id > row.id)) return extensionContext();
  if (!row) return null;
  const { penugasan_dosen, ...summary } = row;
  return { ...summary, pembimbing: penugasan_dosen[0] ?? null,
    bimbingan_aktif: Boolean(active && penugasan_dosen.length === 1) };
}

function publishBimbingan(db, ids, type = 'bimbingan.updated') {
  return publishApplicationChanges(db, ids, type);
}

async function ownBimbingan(db, pengajuanId, id, actorId, actor, stage) {
  const pengajuan = await application(db, pengajuanId, actorId, actor, stage);
  const item = await db.bimbingan.findFirst({ where: { id, pengajuan_id: pengajuan.id } });
  if (!item) throw notFound();
  return { pengajuan, item };
}

function dateOnly(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BimbinganError(400, 'INVALID_DATE', 'Tanggal harus YYYY-MM-DD.');
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new BimbinganError(400, 'INVALID_DATE', 'Tanggal tidak valid.');
  return date;
}

function text(value, required = false) {
  if (value == null || value === '') {
    if (required) throw new BimbinganError(400, 'INVALID_RINGKASAN', 'Ringkasan wajib diisi.');
    return null;
  }
  if (typeof value !== 'string' || !value.trim() || value.length > 10000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)) {
    throw new BimbinganError(400, 'INVALID_RINGKASAN', 'Ringkasan tidak valid.');
  }
  return value.trim();
}

function content(item, input, sending = false) {
  const ringkasan = Object.hasOwn(input, 'ringkasan') ? text(input.ringkasan) : item.ringkasan;
  const tanggal = Object.hasOwn(input, 'tanggal_bimbingan') ? dateOnly(input.tanggal_bimbingan) : item.tanggal_bimbingan;
  if (item.jenis_bimbingan === BIMBINGAN.ONLINE && tanggal) throw new BimbinganError(400, 'INVALID_DATE', 'Bimbingan online tidak memakai tanggal pertemuan.');
  if (sending) {
    text(ringkasan, true);
    if (item.jenis_bimbingan === BIMBINGAN.OFFLINE) {
      if (!tanggal) throw new BimbinganError(400, 'INVALID_DATE', 'Tanggal pertemuan wajib diisi.');
      const todayJakarta = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      if (tanggal.toISOString().slice(0, 10) > todayJakarta) throw new BimbinganError(400, 'INVALID_DATE', 'Tanggal pertemuan tidak boleh di masa depan.');
    }
  }
  return { ringkasan, tanggal_bimbingan: tanggal };
}

function publicItem(item) {
  return { ...item, boleh_kirim: item.status_bimbingan === BIMBINGAN.DRAFT,
    boleh_revisi: item.status_bimbingan === BIMBINGAN.REVISI,
    boleh_validasi: item.status_bimbingan === BIMBINGAN.MENUNGGU,
    expected_versi_pengiriman: item.versi_pengiriman_terakhir };
}

function publicGuidanceItem(item, status) {
  const response = publicItem(item);
  return status === 'DITUTUP' ? { ...response, boleh_kirim: false, boleh_revisi: false, boleh_validasi: false } : response;
}

function historyItem(row) {
  return { ...row, id: row.id.toString(), lampiran_bimbingan: row.lampiran_bimbingan?.map((file) => ({
    id: file.id, jenis_lampiran: file.jenis_lampiran, keterangan: file.keterangan,
    urutan_tampil: file.urutan_tampil, nama_file_asli: file.dokumen.nama_file_asli,
    ukuran_bytes: file.dokumen.ukuran_bytes.toString(),
  })) };
}

async function history(db, id) {
  return (await db.riwayatBimbingan.findMany({ where: { bimbingan_id: id }, orderBy: { id: 'asc' },
    select: { id: true, aksi: true, versi_pengiriman: true, status_sebelum: true, status_sesudah: true,
      tanggal_bimbingan_snapshot: true, ringkasan_snapshot: true, catatan: true, created_at: true,
      dilakukan_oleh_user_id: true,
      lampiran_bimbingan: { orderBy: { urutan_tampil: 'asc' }, select: { id: true,
        jenis_lampiran: true, keterangan: true, urutan_tampil: true,
        dokumen: { select: { nama_file_asli: true, ukuran_bytes: true } } } } } })).map(historyItem);
}

async function lock(db, id) {
  await db.$queryRaw`SELECT pg_advisory_xact_lock(20261113, ${id}::int) IS NULL AS locked`;
}

export async function createDraft(db, userId, pengajuanId, input, stage = 'KP') {
  const result = await serializable(db, async (tx) => {
    await lockApplication(tx, pengajuanId);
    const pengajuan = await application(tx, pengajuanId, userId, 'student', stage);
    await assertActive(tx, pengajuan, stage);
    const value = content({ jenis_bimbingan: input.jenis_bimbingan, ringkasan: null, tanggal_bimbingan: null }, input);
    return publicItem(await tx.bimbingan.create({ data: { pengajuan_id: pengajuanId,
      jenis_bimbingan: input.jenis_bimbingan, ...value } }));
  });
  await publishBimbingan(db, [pengajuanId], 'bimbingan.draft.updated');
  return result;
}

export async function updateDraft(db, userId, pengajuanId, id, input, stage = 'KP') {
  const result = await serializable(db, async (tx) => {
    await lockApplication(tx, pengajuanId);
    await lock(tx, id);
    const { pengajuan, item } = await ownBimbingan(tx, pengajuanId, id, userId, 'student', stage);
    await assertActive(tx, pengajuan, stage);
    if (item.status_bimbingan !== BIMBINGAN.DRAFT) throw conflict();
    return publicItem(await tx.bimbingan.update({ where: { id }, data: content(item, input) }));
  });
  await publishBimbingan(db, [pengajuanId], 'bimbingan.draft.updated');
  return result;
}
async function filesForSubmission(files) {
  if (!Array.isArray(files) || files.length > MAX_FILES) throw new BimbinganError(400, 'INVALID_DOCUMENT', 'Maksimal tiga lampiran PDF.');
  const prepared = [];
  for (const file of files) {
    try { prepared.push({ file, name: await validatePdfDocument(file, privatePdfType, MAX_FILE_BYTES) }); }
    catch (error) { throw new BimbinganError(error.status || 400, error.code || 'INVALID_DOCUMENT', error.message); }
  }
  return prepared;
}

export async function submit(db, userId, pengajuanId, id, input, files = [], revision = false, stage = 'KP') {
  if (stage !== 'KP') {
    const { pengajuan } = await ownBimbingan(db, pengajuanId, id, userId, 'student', stage);
    await assertActive(db, pengajuan, stage);
  }
  const prepared = await filesForSubmission(files);
  if (prepared.length && isSupabaseStorageConfigured()) {
    const { data: bucket, error } = await getSupabaseClient().storage.getBucket(getStorageBucketName());
    if (error || bucket?.public !== false) {
      throw new BimbinganError(503, 'PRIVATE_STORAGE_UNAVAILABLE', 'Penyimpanan lampiran privat tidak tersedia.');
    }
  }
  const stored = [];
  let result;
  try {
    for (const entry of prepared) {
      const key = `bimbingan/${randomUUID()}.pdf`;
      await writePrivateDocument(key, entry.file.buffer);
      stored.push({ ...entry, key });
    }
    result = await serializable(db, async (tx) => {
      await lockApplication(tx, pengajuanId);
      await lock(tx, id);
      const { pengajuan, item } = await ownBimbingan(tx, pengajuanId, id, userId, 'student', stage);
      await assertActive(tx, pengajuan, stage);
      if (item.status_bimbingan !== (revision ? BIMBINGAN.REVISI : BIMBINGAN.DRAFT)) throw conflict();
      const value = content(item, input, true);
      const version = item.versi_pengiriman_terakhir + 1;
      if (version > 32767) throw conflict('Batas versi pengiriman tercapai.');
      const now = new Date();
      const updated = await tx.bimbingan.update({ where: { id }, data: { ...value,
        status_bimbingan: BIMBINGAN.MENUNGGU, versi_pengiriman_terakhir: version,
        ...(revision ? {} : { diajukan_pertama_at: now }),
        catatan_pembimbing_terakhir: null, diperiksa_oleh_user_id: null, diperiksa_at: null } });
      const event = await tx.riwayatBimbingan.create({ data: { bimbingan_id: id,
        dilakukan_oleh_user_id: userId, aksi: revision ? BIMBINGAN.KIRIM_REVISI : BIMBINGAN.KIRIM,
        versi_pengiriman: version, status_sebelum: item.status_bimbingan,
        status_sesudah: BIMBINGAN.MENUNGGU, tanggal_bimbingan_snapshot: value.tanggal_bimbingan,
        ringkasan_snapshot: value.ringkasan } });
      for (const [index, entry] of stored.entries()) {
        const document = await tx.dokumen.create({ data: { diunggah_oleh_user_id: userId,
          nama_file_asli: entry.name, storage_key: entry.key, mime_type: 'application/pdf',
          ukuran_bytes: BigInt(entry.file.buffer.length),
          checksum_sha256: createHash('sha256').update(entry.file.buffer).digest('hex') } });
        await tx.lampiranBimbingan.create({ data: { riwayat_bimbingan_id: event.id,
          dokumen_id: document.id, jenis_lampiran: 'MATERI', urutan_tampil: index + 1 } });
      }
      return publicItem(updated);
    });
  } catch (error) {
    for (const entry of stored) {
      try { await removePrivateDocument(entry.key, { strict: true }); }
      catch { console.error('Gagal membersihkan lampiran bimbingan setelah transaksi gagal.'); }
    }
    throw error;
  }
  await publishBimbingan(db, [pengajuanId]);
  return result;
}

async function decide(tx, item, userId, result, note) {
  const now = new Date();
  await tx.bimbingan.update({ where: { id: item.id }, data: { status_bimbingan: result,
    catatan_pembimbing_terakhir: note, diperiksa_oleh_user_id: userId, diperiksa_at: now } });
  await tx.riwayatBimbingan.create({ data: { bimbingan_id: item.id,
    dilakukan_oleh_user_id: userId, aksi: BIMBINGAN.PERIKSA,
    versi_pengiriman: item.versi_pengiriman_terakhir, status_sebelum: item.status_bimbingan,
    status_sesudah: result, tanggal_bimbingan_snapshot: item.tanggal_bimbingan,
    ringkasan_snapshot: item.ringkasan, catatan: note } });
}

const decisionNotice = {
  [BIMBINGAN.VALID]: { label: 'tervalidasi', hasil: 'telah divalidasi' },
  [BIMBINGAN.REVISI]: { label: 'perlu perbaikan', hasil: 'memerlukan perbaikan' },
  [BIMBINGAN.DITOLAK]: { label: 'ditolak', hasil: 'ditolak' },
};

async function notifyStudentDecision(tx, pengajuanId, actorUserId, result, count, stage) {
  const { label, hasil } = decisionNotice[result];
  const number = count === 1 ? 'Sesi' : `${count} sesi`;
  await createNotifikasi(tx, {
    kategori: `BIMBINGAN_${stage}`,
    judul: `Bimbingan ${stage} ${label}`,
    pesan: `${number} bimbingan ${stage} Anda ${hasil}. Lihat hasilnya di menu Bimbingan ${stage}.`,
    route: `/mahasiswa/bimbingan/${stage.toLowerCase()}`,
    actorUserId,
    recipientIds: [await studentRecipient(tx, pengajuanId)],
  });
}

function checkDecision(item, userId, expected, result, note = null) {
  if (item.versi_pengiriman_terakhir !== expected) throw conflict();
  if (item.status_bimbingan === result && item.diperiksa_oleh_user_id === userId &&
      item.catatan_pembimbing_terakhir === note) return false;
  if (item.status_bimbingan !== BIMBINGAN.MENUNGGU) throw conflict();
  return true;
}

export async function decision(db, userId, id, input, stage = 'KP') {
  const result = await serializable(db, async (tx) => {
    const target = await tx.bimbingan.findUnique({ where: { id, status_bimbingan: submittedBimbingan },
      select: { pengajuan_id: true } });
    if (!target) throw notFound();
    await lockApplication(tx, target.pengajuan_id);
    await lock(tx, id);
    const item = await tx.bimbingan.findUnique({ where: { id, status_bimbingan: submittedBimbingan } });
    if (!item) throw notFound();
    const pengajuan = await application(tx, item.pengajuan_id, userId, 'supervisor', stage);
    await assertActive(tx, pengajuan, stage);
    const change = checkDecision(item, userId, input.expected_versi_pengiriman,
      input.hasil, input.catatan || null);
    if (change) {
      await decide(tx, item, userId, input.hasil, input.catatan || null);
      if (stage === 'KP' || pengajuan.jenis_pengajuan === EXTENSION_APPLICATION) {
        await notifyStudentDecision(tx, pengajuan.id, userId, input.hasil, 1, stage);
      }
    }
    return { pengajuanId: item.pengajuan_id, data: { bimbingan_id: id, status_bimbingan: input.hasil,
      versi_pengiriman: item.versi_pengiriman_terakhir, idempotent: !change } };
  });
  if (!result.data.idempotent) await publishBimbingan(db, [result.pengajuanId]);
  return result.data;
}

export async function bulkValidate(db, userId, items, stage = 'KP') {
  const result = await serializable(db, async (tx) => {
    let changed = 0;
    const targets = await tx.bimbingan.findMany({ where: {
      id: { in: items.map(({ bimbingan_id }) => bimbingan_id) }, status_bimbingan: submittedBimbingan,
    }, select: { pengajuan_id: true } });
    if (targets.length !== items.length) throw notFound();
    const targetIds = [...new Set(targets.map(({ pengajuan_id }) => pengajuan_id))].sort((a, b) => a - b);
    for (const id of targetIds) await lockApplication(tx, id);
    const changesByApplication = new Map();
    for (const { bimbingan_id: id, expected_versi_pengiriman: expected } of [...items].sort((a, b) => a.bimbingan_id - b.bimbingan_id)) {
      await lock(tx, id);
      const item = await tx.bimbingan.findUnique({ where: { id, status_bimbingan: submittedBimbingan } });
      if (!item) throw notFound();
      const pengajuan = await application(tx, item.pengajuan_id, userId, 'supervisor', stage);
      await assertActive(tx, pengajuan, stage);
      if (checkDecision(item, userId, expected, BIMBINGAN.VALID)) {
        await decide(tx, item, userId, BIMBINGAN.VALID, null);
        changed += 1;
        const entry = changesByApplication.get(pengajuan.id) ?? { count: 0,
          notify: stage === 'KP' || pengajuan.jenis_pengajuan === EXTENSION_APPLICATION };
        entry.count += 1;
        changesByApplication.set(pengajuan.id, entry);
      }
    }
    for (const [pengajuanId, { count, notify }] of changesByApplication) {
      if (notify) await notifyStudentDecision(tx, pengajuanId, userId, BIMBINGAN.VALID, count, stage);
    }
    return { applicationIds: [...changesByApplication.keys()], data: { hasil: 'BERHASIL', total_dipilih: items.length,
      total_diperbarui: changed, total_idempotent: items.length - changed } };
  });
  await publishBimbingan(db, result.applicationIds);
  return result.data;
}

export async function progress(db, userId, pengajuanId, stage = 'KP') {
  return progressForApplication(db, await application(db, pengajuanId, userId, 'student', stage), stage);
}

async function progressForApplication(db, pengajuan, stage) {
  const pengajuanId = pengajuan.id;
  const [counts, rule] = await Promise.all([
    db.bimbingan.groupBy({ by: ['status_bimbingan'], where: { pengajuan_id: pengajuanId }, _count: { id: true } }),
    stage === TA_POLICY.stage ? null : db.aturanPenyelesaianTahap.findUnique({ where: { tahap_akademik_id_periode_akademik_id: {
      tahap_akademik_id: pengajuan.tahap_akademik_id,
      periode_akademik_id: pengajuan.periode_akademik_id } },
    select: { minimal_bimbingan: true, is_aktif: true } }),
  ]);
  const count = (status) => counts.find((row) => row.status_bimbingan === status)?._count.id || 0;
  const minimum = stage === TA_POLICY.stage ? TA_POLICY.minimumGuidanceSessions
    : rule?.is_aktif && rule.minimal_bimbingan > 0 ? rule.minimal_bimbingan : null;
  return { pengajuan_id: pengajuanId, jumlah: { tervalidasi: count(BIMBINGAN.VALID),
    menunggu_validasi: count(BIMBINGAN.MENUNGGU), perlu_perbaikan: count(BIMBINGAN.REVISI),
    ditolak: count(BIMBINGAN.DITOLAK), draft: count(BIMBINGAN.DRAFT) },
  minimal_bimbingan: minimum, target_terkonfigurasi: minimum !== null,
  memenuhi_minimum: minimum === null ? null : count(BIMBINGAN.VALID) >= minimum,
  zona_waktu: 'Asia/Jakarta' };
}

const listSelect = { id: true, pengajuan_id: true, jenis_bimbingan: true, tanggal_bimbingan: true,
  ringkasan: true, status_bimbingan: true, versi_pengiriman_terakhir: true,
  catatan_pembimbing_terakhir: true, diajukan_pertama_at: true, diperiksa_at: true,
  created_at: true, updated_at: true,
  pengajuan: { select: { nomor_pengajuan: true, periode_akademik_id: true, status_pengerjaan: true,
    mahasiswa: { select: { id: true, nim: true, nama_lengkap: true } },
    versi_topik: { select: { judul_penelitian: true } } } } };

function publicListItem(item) {
  const { status_pengerjaan, ...pengajuan } = item.pengajuan;
  return publicGuidanceItem({ ...item, pengajuan }, status_pengerjaan);
}

export async function listStudent(db, userId, pengajuanId, query, stage = 'KP') {
  const search = query.q?.replace(/[\\%_]/g, '\\$&');
  const pengajuan = await application(db, pengajuanId, userId, 'student', stage);
  const where = { pengajuan_id: pengajuanId,
    ...(query.jenis_bimbingan ? { jenis_bimbingan: query.jenis_bimbingan } : {}),
    ...(query.status_bimbingan ? { status_bimbingan: query.status_bimbingan } : {}),
    ...(search ? { OR: [
      { ringkasan: { contains: search, mode: 'insensitive' } },
      { catatan_pembimbing_terakhir: { contains: search, mode: 'insensitive' } },
    ] } : {}) };
  const [items, total, progres] = await Promise.all([
    db.bimbingan.findMany({ where, select: listSelect, orderBy: { id: 'desc' },
      skip: (query.page - 1) * query.limit, take: query.limit }),
    db.bimbingan.count({ where }),
    progressForApplication(db, pengajuan, stage),
  ]);
  return { items: items.map(publicListItem), pagination: { page: query.page, limit: query.limit,
    total, total_pages: Math.ceil(total / query.limit) }, progres };
}

function supervisorApplicationScope(profile, stage, { includeHistory = false } = {}) {
  const active = { status_penugasan: activeSupervisor.status_penugasan };
  const historical = { status_penugasan: 'NONAKTIF', pengajuan: { status_pengerjaan: 'DITUTUP' },
    penugasan_turunan: { some: { jenis_penugasan: 'PEMBIMBING', sumber_penugasan: 'WARISAN',
      pengajuan: { jenis_pengajuan: EXTENSION_APPLICATION, status_pengajuan: 'ACC' } } } };
  return { ...stageScope(stage), mahasiswa: { program_studi_id: profile.program_studi_id },
    penugasan_dosen: { some: { jenis_penugasan: 'PEMBIMBING', dosen_id: profile.id,
      ...(includeHistory ? { OR: [active, historical] } : active) } } };
}

const rosterStudent = { id: true, nim: true, nama_lengkap: true };
const rosterPeriod = { id: true, tahun_ajaran: true, semester: true };

export async function listSupervisorStudents(db, userId, { page, limit, q, periode_id }, stage = 'KP') {
  const scope = supervisorApplicationScope(await supervisorProfile(db, userId), stage);
  const applications = { ...scope, ...(periode_id ? { periode_akademik_id: periode_id } : {}) };
  const search = q?.replace(/[\\%_]/g, '\\$&');
  const where = {
    pengajuan: { some: applications },
    ...(search ? { OR: [
      { nama_lengkap: { contains: search, mode: 'insensitive' } },
      { nim: { contains: search, mode: 'insensitive' } },
    ] } : {}),
  };
  const [students, total, periods] = await Promise.all([
    db.mahasiswa.findMany({ where, select: { ...rosterStudent, pengajuan: {
      where: applications, select: { id: true, periode_akademik_id: true,
        versi_topik: { select: { judul_penelitian: true } } },
      orderBy: [{ periode_akademik: { tanggal_mulai: 'desc' } }, { id: 'desc' }],
    } }, orderBy: [{ nama_lengkap: 'asc' }, { id: 'asc' }], skip: (page - 1) * limit, take: limit }),
    db.mahasiswa.count({ where }),
    db.periodeAkademik.findMany({ where: { pengajuan: { some: scope } }, select: rosterPeriod,
      orderBy: [{ tanggal_mulai: 'desc' }, { id: 'desc' }] }),
  ]);
  const applicationIds = students.flatMap(({ pengajuan }) => pengajuan.map(({ id }) => id));
  const counts = applicationIds.length ? await db.bimbingan.groupBy({
    by: ['pengajuan_id', 'status_bimbingan'],
    where: { pengajuan_id: { in: applicationIds }, pengajuan: applications, status_bimbingan: submittedBimbingan },
    _count: { _all: true },
  }) : [];
  const totals = new Map();
  for (const { pengajuan_id, status_bimbingan, _count } of counts) {
    const count = totals.get(pengajuan_id) ?? { total: 0, pending: 0 };
    count.total += _count._all;
    if (status_bimbingan === BIMBINGAN.MENUNGGU) count.pending += _count._all;
    totals.set(pengajuan_id, count);
  }
  const periodsById = new Map(periods.map((period) => [period.id, period]));
  const items = students.map(({ pengajuan, ...student }) => ({
    ...student,
    periode: [...new Set(pengajuan.map((row) => row.periode_akademik_id))]
      .map((id) => periodsById.get(id)).filter(Boolean),
    pengajuan: pengajuan.map(({ id, periode_akademik_id, versi_topik }) => ({
      id, periode_akademik_id, judul_penelitian: versi_topik?.judul_penelitian ?? null,
    })),
    jumlah_sesi: pengajuan.reduce((sum, { id }) => sum + (totals.get(id)?.total ?? 0), 0),
    menunggu_validasi: pengajuan.reduce((sum, { id }) => sum + (totals.get(id)?.pending ?? 0), 0),
  }));
  return { items, periode: periods, pagination: { page, limit, total, total_pages: Math.ceil(total / limit) } };
}

export async function detailSupervisorStudent(db, userId, mahasiswaId, stage = 'KP') {
  const scope = supervisorApplicationScope(await supervisorProfile(db, userId), stage, { includeHistory: true });
  const student = await db.mahasiswa.findFirst({
    where: { id: mahasiswaId, pengajuan: { some: scope } },
    select: { ...rosterStudent, pengajuan: {
      where: scope, orderBy: [{ periode_akademik: { tanggal_mulai: 'desc' } }, { id: 'desc' }],
      select: { id: true, nomor_pengajuan: true, jenis_pengajuan: true, status_pengajuan: true, status_pengerjaan: true,
        periode_akademik: { select: rosterPeriod },
        penyelesaian_tahap: { select: { id: true } },
        penugasan_dosen: { where: activeSupervisor, select: { id: true } },
      },
    } },
  });
  if (!student?.pengajuan.length) throw notFound();
  const open = student.pengajuan.filter(isOpenForGuidance);
  const extensionIds = open.filter((row) => row.jenis_pengajuan === EXTENSION_APPLICATION).map(({ id }) => id);
  const openIds = open.filter((row) => row.jenis_pengajuan !== EXTENSION_APPLICATION).map(({ id }) => id);
  const eligible = stage === 'KP' || !openIds.length ? openIds : (await db.$queryRaw(Prisma.sql`
    ${stageFinalizationRows(Prisma.sql`p.id IN (${Prisma.join(openIds)})`, stage)}
    SELECT id FROM classified WHERE is_ready AND pembimbing_valid`)).map(({ id }) => id);
  const eligibleExtensions = extensionIds.length
    ? await openExtensionGuidanceIds(db, Prisma.sql`p.id IN (${Prisma.join(extensionIds)})`) : [];
  const eligibleIds = new Set([...eligible, ...eligibleExtensions]);
  return {
    id: student.id,
    nim: student.nim,
    nama_lengkap: student.nama_lengkap,
    pengajuan: student.pengajuan.map(({ id, nomor_pengajuan, periode_akademik }) => ({
      id, nomor_pengajuan, periode_akademik, boleh_validasi: eligibleIds.has(id),
    })),
  };
}

export async function supervisorSummary(db, userId, stage = 'KP') {
  const profile = await supervisorProfile(db, userId);
  const rows = await db.bimbingan.groupBy({
    by: ['status_bimbingan'],
    where: { pengajuan: supervisorApplicationScope(profile, stage), status_bimbingan: submittedBimbingan },
    _count: { _all: true },
  });
  const byStatus = new Map(rows.map((row) => [row.status_bimbingan, row._count._all]));
  return {
    menunggu: byStatus.get(BIMBINGAN.MENUNGGU) ?? 0,
    tervalidasi: byStatus.get(BIMBINGAN.VALID) ?? 0,
    perbaikan: byStatus.get(BIMBINGAN.REVISI) ?? 0,
    ditolak: byStatus.get(BIMBINGAN.DITOLAK) ?? 0,
    total: rows.reduce((total, row) => total + row._count._all, 0),
  };
}

export async function listSupervisor(db, userId, query, stage = 'KP') {
  const profile = await supervisorProfile(db, userId);
  const search = query.q?.replace(/[\\%_]/g, '\\$&');
  const includeHistory = Boolean(query.pengajuan_id || query.mahasiswa_id);
  const where = { pengajuan: { ...supervisorApplicationScope(profile, stage, { includeHistory }),
    ...(query.pengajuan_id ? { id: query.pengajuan_id } : {}),
    ...(query.mahasiswa_id ? { mahasiswa_id: query.mahasiswa_id } : {}),
    ...(query.periode_id ? { periode_akademik_id: query.periode_id } : {}),
    ...(search ? { OR: [
      { mahasiswa: { nama_lengkap: { contains: search, mode: 'insensitive' } } },
      { mahasiswa: { nim: { contains: search, mode: 'insensitive' } } },
      { versi_topik: { judul_penelitian: { contains: search, mode: 'insensitive' } } },
    ] } : {}) },
    ...(query.jenis_bimbingan ? { jenis_bimbingan: query.jenis_bimbingan } : {}),
    status_bimbingan: { ...submittedBimbingan,
      ...(query.status_bimbingan ? { equals: query.status_bimbingan } : {}) },
  };
  const [items, total] = await Promise.all([
    db.bimbingan.findMany({ where, select: listSelect, orderBy: { id: 'desc' },
      skip: (query.page - 1) * query.limit, take: query.limit }),
    db.bimbingan.count({ where }),
  ]);
  return { items: items.map(publicListItem), pagination: { page: query.page, limit: query.limit,
    total, total_pages: Math.ceil(total / query.limit) } };
}

export async function detailStudent(db, userId, pengajuanId, id, stage = 'KP') {
  const { item, pengajuan } = await ownBimbingan(db, pengajuanId, id, userId, 'student', stage);
  return { ...publicGuidanceItem(item, pengajuan.status_pengerjaan), riwayat: await history(db, id) };
}

export async function detailSupervisor(db, userId, id, stage = 'KP') {
  const item = await db.bimbingan.findUnique({ where: { id, status_bimbingan: submittedBimbingan } });
  if (!item) throw notFound();
  const pengajuan = await application(db, item.pengajuan_id, userId, 'supervisor', stage);
  const result = publicGuidanceItem(item, pengajuan.status_pengerjaan);
  const editable = result.boleh_validasi && await canModifyGuidance(db, pengajuan, stage);
  return { ...result, boleh_validasi: editable, riwayat: await history(db, id) };
}

export async function historyStudent(db, userId, pengajuanId, id, stage = 'KP') {
  await ownBimbingan(db, pengajuanId, id, userId, 'student', stage);
  return history(db, id);
}

export async function attachment(db, userId, id, attachmentId, actor, pengajuanId = null, stage = 'KP') {
  const item = await db.bimbingan.findUnique({ where: { id,
    ...(actor === 'supervisor' ? { status_bimbingan: submittedBimbingan } : {}),
  }, select: { pengajuan_id: true } });
  if (!item || (pengajuanId !== null && item.pengajuan_id !== pengajuanId)) throw notFound();
  await application(db, item.pengajuan_id, userId, actor, stage);
  const file = await db.lampiranBimbingan.findFirst({ where: { id: attachmentId,
    riwayat_bimbingan: { bimbingan_id: id, aksi: { in: [BIMBINGAN.KIRIM, BIMBINGAN.KIRIM_REVISI] } } },
  select: { dokumen: { select: { storage_key: true, nama_file_asli: true } } } });
  if (!file) throw notFound();
  return { bytes: await readPrivateDocument(file.dokumen.storage_key), filename: file.dokumen.nama_file_asli };
}

export async function studentGuidanceStage(db, userId, id, fallback = 'KP') {
  const target = await db.pengajuan.findFirst({ where: { id, mahasiswa: { user_id: userId } },
    select: { tahap_akademik: { select: { kode_tahap: true } } } });
  return target?.tahap_akademik.kode_tahap === 'TA' ? 'TA' : fallback;
}
