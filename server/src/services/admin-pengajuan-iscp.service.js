import { recordAdminApplicationStatus } from './admin-pengajuan-kp.service.js';
import { adminIscpSnapshot, loadAdminIscp } from './admin-pengajuan-iscp-query.service.js';
import { reconcileIscpSupervisor } from './finalisasi-iscp.service.js';
import { lockKpApplication } from './kp-application-lock.service.js';
import { assertIscpPrerequisite } from './pengajuan-iscp-context.service.js';
import { IscpApplicationError } from './pengajuan-iscp-rules.service.js';
import { assertCompleteIscp, assertIscpEditable } from './pengajuan-iscp.service.js';
import { serializable } from './pengajuan-kp.service.js';
import { afterKpChange } from './realtime.service.js';

const categories = {
  BERKAS: { status: 'status_pemeriksaan_berkas', note: 'catatan_pemeriksaan_berkas',
    user: 'diperiksa_berkas_oleh_user_id', at: 'diperiksa_berkas_at' },
  NILAI: { status: 'status_pemeriksaan_akademik', note: 'catatan_pemeriksaan_akademik',
    user: 'akademik_diperiksa_oleh_user_id', at: 'akademik_diperiksa_at' },
};

function conflict(code, message, details) {
  throw new IscpApplicationError(409, code, message, details);
}

function currentFiles({ item, requirements }) {
  const active = new Set(requirements.map((rule) => rule.id));
  return item.dokumen_pengajuan.filter((doc) => active.has(doc.persyaratan_pengajuan_id));
}

async function lockAdministration(tx, { id, expectedSnapshot, category }) {
  await lockKpApplication(tx, id);
  const context = await loadAdminIscp(tx, id);
  const { item } = context;
  assertIscpEditable(item);
  const recheck = item.status_pengajuan === 'ACC' && category === 'BERKAS' &&
    (item.status_pemeriksaan_berkas !== 'OK_LENGKAP' ||
      currentFiles(context).some((doc) => doc.status_pemeriksaan !== 'OK_LENGKAP'));
  if (item.status_pengajuan !== 'DIAJUKAN' && !recheck) {
    conflict('APPLICATION_LOCKED', 'Pengajuan ISCP sudah diputuskan.');
  }
  if (adminIscpSnapshot(context) !== expectedSnapshot) {
    conflict('STALE_SNAPSHOT', 'Data pemeriksaan berubah. Muat ulang detail pengajuan.');
  }
  return context;
}

function requireReadyFiles(context, docs) {
  if (!context.proposal) conflict('KONFIGURASI_ISCP_BELUM_SIAP', 'Proposal wajib ISCP belum dikonfigurasi.');
  assertCompleteIscp({ ...context.item, dokumen_pengajuan: docs }, context);
  const unchecked = docs.filter((doc) => doc.status_pemeriksaan !== 'OK_LENGKAP').map((doc) => doc.id);
  if (unchecked.length) conflict('DOCUMENTS_NOT_APPROVED', 'Dokumen terkini harus diperiksa dan dinyatakan lengkap.', {
    dokumen_pengajuan_ids: unchecked,
  });
}

function planFileExamination(context, items, status) {
  const docs = currentFiles(context);
  const originals = new Map(docs.map((doc) => [doc.id, doc]));
  const changes = new Map();
  for (const update of items) {
    const before = originals.get(update.id);
    if (!before) throw new IscpApplicationError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen terkini ISCP tidak ditemukan.');
    if (before.status_pemeriksaan === update.status && before.catatan_pemeriksaan === update.note) continue;
    if (context.item.status_pengajuan === 'ACC' && before.status_pemeriksaan === 'OK_LENGKAP') {
      conflict('DOCUMENT_LOCKED', 'Periksa ulang dokumen yang berubah setelah keputusan.');
    }
    changes.set(update.id, { before, update });
  }
  const after = docs.map((doc) => ({ ...doc, status_pemeriksaan: changes.get(doc.id)?.update.status ?? doc.status_pemeriksaan }));
  if (status === 'OK_LENGKAP') requireReadyFiles(context, after);
  if (context.item.status_pengajuan === 'ACC' && status === 'BELUM_OK' &&
      !after.some((doc) => doc.status_pemeriksaan === 'BELUM_OK')) {
    conflict('MISSING_DOCUMENT_CORRECTION', 'Tandai dokumen yang perlu diperbaiki.');
  }
  return changes;
}

async function saveFileExaminations(tx, changes, userId, now) {
  for (const { before, update } of changes) {
    await tx.dokumenPengajuan.update({ where: { id: update.id }, data: {
      status_pemeriksaan: update.status, catatan_pemeriksaan: update.note, diperiksa_oleh_user_id: userId, diperiksa_at: now,
    } });
    await tx.auditLog.create({ data: { aktor_user_id: userId, entitas: 'DokumenPengajuan', entitas_id: BigInt(update.id),
      aksi: 'ISCP_PEMERIKSAAN_BERKAS',
      data_sebelum: { status: before.status_pemeriksaan, catatan: before.catatan_pemeriksaan,
        diperiksa_oleh_user_id: before.diperiksa_oleh_user_id, diperiksa_at: before.diperiksa_at?.toISOString() ?? null },
      data_sesudah: { status: update.status, catatan: update.note,
        diperiksa_oleh_user_id: userId, diperiksa_at: now.toISOString() },
    } });
  }
}

export function examineAdminIscp(db, input) {
  const { id, category, status, note, actorUserId } = input;
  return afterKpChange(db, 'pengajuan.administration.updated', () => serializable(db, async (tx) => {
    const context = await lockAdministration(tx, input);
    const { item } = context;
    const fields = categories[category];
    const before = item[fields.status];
    if (before === 'BELUM_OK') conflict('REVISION_PENDING', 'Mahasiswa harus mengirim perbaikan dahulu.');
    const now = new Date();
    if (category === 'BERKAS') {
      const changes = planFileExamination(context, input.documents, status);
      if (!changes.size && (status === null || before === status && item[fields.note] === note)) {
        conflict('NO_STATUS_CHANGE', 'Pemeriksaan berkas sudah sama.');
      }
      await saveFileExaminations(tx, changes.values(), actorUserId, now);
      if (status === null) {
        // Force transactions waiting on the application to re-read the changed documents.
        await tx.pengajuan.update({ where: { id }, data: { updated_at: now } });
        const finalisasi = item.status_pengajuan === 'ACC' ? await reconcileIscpSupervisor(tx, id, actorUserId) : null;
        return { id, kategori: category, status: before, diperiksa_at: now, ...(finalisasi ? { finalisasi } : {}) };
      }
    } else if (before === status) {
      conflict('NO_STATUS_CHANGE', 'Status kategori sudah sama.');
    }
    await tx.pengajuan.update({ where: { id }, data: { [fields.status]: status, [fields.note]: note,
      [fields.user]: actorUserId, [fields.at]: now } });
    await recordAdminApplicationStatus(tx, item, category, before, status, actorUserId, note, now);
    const finalisasi = item.status_pengajuan === 'ACC' && status === 'OK_LENGKAP'
      ? await reconcileIscpSupervisor(tx, id, actorUserId) : null;
    return { id, kategori: category, status, diperiksa_at: now, ...(finalisasi ? { finalisasi } : {}) };
  }), [id]);
}

export function decideAdminIscp(db, input) {
  const { id, status, note, actorUserId } = input;
  return afterKpChange(db, 'pengajuan.administration.updated', () => serializable(db, async (tx) => {
    const context = await lockAdministration(tx, input);
    const { item } = context;
    if (status === 'ACC') {
      if (item.status_pemeriksaan_berkas !== 'OK_LENGKAP' || item.status_pemeriksaan_akademik !== 'OK_LENGKAP') {
        conflict('CATEGORIES_NOT_APPROVED', 'Berkas dan Nilai harus OK lengkap.');
      }
      if (item.mahasiswa.verifikasi_data_diri?.status_verifikasi !== 'TERVERIFIKASI') {
        conflict('PERSONAL_DATA_NOT_VERIFIED', 'Data diri belum terverifikasi.');
      }
      await assertIscpPrerequisite(tx, item.mahasiswa.user_id, item.mahasiswa_id, item.pengajuan_prasyarat_id);
      requireReadyFiles(context, currentFiles(context));
    }
    const now = new Date();
    await tx.pengajuan.update({ where: { id }, data: { status_pengajuan: status,
      catatan_keputusan: note, diputuskan_oleh_user_id: actorUserId, diputuskan_at: now } });
    await recordAdminApplicationStatus(tx, item, 'PENGAJUAN', item.status_pengajuan, status, actorUserId, note, now);
    const finalisasi = status === 'ACC' ? await reconcileIscpSupervisor(tx, id, actorUserId) : null;
    return { id, status_pengajuan: status, diputuskan_at: now, ...(finalisasi ? { finalisasi } : {}) };
  }), [id]);
}
