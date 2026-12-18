import assert from 'node:assert/strict';
import { BIMBINGAN } from '../../src/services/bimbingan.service.js';
import { TA_POLICY } from '../../src/services/ta-policy.service.js';
import { COMPLETION_HISTORY } from '../../src/services/shared/completion-snapshot.service.js';

export const qaGuidanceScenarios = Object.freeze([
  'kosong', 'draf', 'offline', 'online', 'perbaikan', 'ditolak', 'campuran',
  'massal.a', 'massal.b', 'hampir-selesai', 'siap-acc', 'acc-massal.a', 'acc-massal.b', 'selesai',
]);

export function qaGuidancePlan(key, minimum) {
  switch (key) {
    case 'kosong': return [];
    case 'draf': return [{ status: BIMBINGAN.DRAFT }];
    case 'online': return [{ status: BIMBINGAN.MENUNGGU, online: true }];
    case 'perbaikan': return [{ status: BIMBINGAN.REVISI }];
    case 'ditolak': return [{ status: BIMBINGAN.DITOLAK }];
    case 'campuran': return [BIMBINGAN.DRAFT, BIMBINGAN.MENUNGGU, BIMBINGAN.REVISI, BIMBINGAN.DITOLAK]
      .map((status, index) => ({ status, online: index % 2 === 1 }))
      .concat(Array.from({ length: minimum - 1 }, () => ({ status: BIMBINGAN.VALID })));
    case 'massal.a':
    case 'massal.b': return [{ status: BIMBINGAN.MENUNGGU }, { status: BIMBINGAN.MENUNGGU, online: true }];
    case 'hampir-selesai': return Array.from({ length: minimum }, (_, index) => ({
      status: index === minimum - 1 ? BIMBINGAN.MENUNGGU : BIMBINGAN.VALID,
    }));
    case 'siap-acc':
    case 'acc-massal.a':
    case 'acc-massal.b':
    case 'selesai': return Array.from({ length: minimum }, () => ({ status: BIMBINGAN.VALID }));
    case 'offline': return [{ status: BIMBINGAN.MENUNGGU }];
    default: throw new Error('Skenario bimbingan QA tidak dikenali: ' + key);
  }
}

async function seedSession(db, { row, owner, supervisor, savePdf }, session, index) {
  const draft = session.status === BIMBINGAN.DRAFT;
  const reviewed = [BIMBINGAN.VALID, BIMBINGAN.REVISI, BIMBINGAN.DITOLAK].includes(session.status);
  const sentAt = new Date(Date.now() - (120 - index * 2) * 60000);
  const reviewedAt = new Date(sentAt.getTime() + 60000);
  const date = session.online ? null : new Date(new Date().toISOString().slice(0, 10));
  const summary = `Sesi ${index + 1} — ${session.online ? 'Pembahasan daring' : 'Pertemuan langsung'} untuk ${row.nomor_pengajuan}.`;
  const note = session.status === BIMBINGAN.REVISI ? 'Perjelas hasil pengujian dan lampirkan perbaikan laporan.'
    : session.status === BIMBINGAN.DITOLAK ? 'Sesi ini belum menunjukkan pembahasan akademik yang dapat diakui.' : null;
  const guidance = await db.bimbingan.create({ data: {
    pengajuan_id: row.id, jenis_bimbingan: session.online ? BIMBINGAN.ONLINE : BIMBINGAN.OFFLINE,
    tanggal_bimbingan: date, ringkasan: summary, status_bimbingan: session.status,
    versi_pengiriman_terakhir: draft ? 0 : 1, diajukan_pertama_at: draft ? null : sentAt,
    catatan_pembimbing_terakhir: note,
    diperiksa_oleh_user_id: reviewed ? supervisor.id : null, diperiksa_at: reviewed ? reviewedAt : null,
  } });
  if (draft) return;
  const history = await db.riwayatBimbingan.create({ data: {
    bimbingan_id: guidance.id, dilakukan_oleh_user_id: owner.id, aksi: BIMBINGAN.KIRIM,
    versi_pengiriman: 1, status_sebelum: BIMBINGAN.DRAFT, status_sesudah: BIMBINGAN.MENUNGGU,
    tanggal_bimbingan_snapshot: date, ringkasan_snapshot: summary, created_at: sentAt,
  } });
  const file = await savePdf('bimbingan', owner, `materi_${row.nomor_pengajuan}_sesi_${index + 1}`);
  await db.lampiranBimbingan.create({ data: {
    riwayat_bimbingan_id: history.id, dokumen_id: file.id, jenis_lampiran: 'MATERI', urutan_tampil: 1,
  } });
  if (reviewed) await db.riwayatBimbingan.create({ data: {
    bimbingan_id: guidance.id, dilakukan_oleh_user_id: supervisor.id, aksi: BIMBINGAN.PERIKSA,
    versi_pengiriman: 1, status_sebelum: BIMBINGAN.MENUNGGU, status_sesudah: session.status,
    tanggal_bimbingan_snapshot: date, ringkasan_snapshot: summary, catatan: note, created_at: reviewedAt,
  } });
}

export async function seedQaGuidance(db, { seed, settings, supervisor, savePdf }) {
  for (const [order, stage] of settings.stages.entries()) {
    const rule = settings.rules.get(settings.current.id + ':' + stage.kode_tahap)?.completion;
    const minimum = stage.kode_tahap === TA_POLICY.stage ? TA_POLICY.minimumGuidanceSessions : rule?.minimal_bimbingan;
    assert.ok(rule?.is_aktif && Number.isInteger(minimum) && minimum > 0, 'Aturan bimbingan QA harus aktif dan valid.');
    for (const [scenarioIndex, key] of qaGuidanceScenarios.entries()) {
      const row = await seed(order, stage, 'bimbingan.' + key,
        { status: 'ACC', submittedAt: new Date(Date.now() - 7 * 86400000) }, 500 + order * 30 + scenarioIndex);
      if (!row) continue;
      const student = await db.mahasiswa.findUniqueOrThrow({ where: { id: row.mahasiswa_id }, select: { user_id: true } });
      const context = { row, owner: { id: student.user_id }, supervisor, savePdf };
      for (const [index, session] of qaGuidancePlan(key, minimum).entries()) await seedSession(db, context, session, index);
      if (key === 'selesai') {
        const note = 'Tahap diselesaikan untuk simulasi pembacaan bukti ACC.';
        await db.penyelesaianTahap.create({ data: {
          pengajuan_id: row.id, aturan_penyelesaian_tahap_id: rule.id,
          jumlah_bimbingan_saat_acc: minimum, minimal_bimbingan_saat_acc: minimum,
          disetujui_oleh_user_id: supervisor.id, disetujui_at: new Date(), catatan_penyelesaian: note,
        } });
        await db.pengajuan.update({ where: { id: row.id }, data: { status_pengerjaan: 'SELESAI' } });
        await db.riwayatStatusPengajuan.create({ data: {
          pengajuan_id: row.id, jenis_status: COMPLETION_HISTORY, status_sesudah: 'SELESAI',
          diubah_oleh_user_id: supervisor.id, catatan: note,
        } });
      }
    }
  }
}
