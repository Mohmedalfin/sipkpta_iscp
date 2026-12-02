import { recordAdminApplicationStatus } from '../admin-pengajuan-kp.service.js';
import { adminRegularSnapshot, loadAdminRegular } from './admin-pengajuan-query.service.js';
import { reconcileRegularSupervisor } from './supervisor-inheritance.service.js';
import { lockApplication } from '../pengajuan-lock.service.js';
import { assertRegularPrerequisite } from './pengajuan-reguler-context.service.js';
import { RegularApplicationError } from './pengajuan-reguler-rules.service.js';
import { assertCompleteRegular, assertRegularEditable } from './pengajuan-reguler-core.service.js';
import { serializable } from '../pengajuan-kp.service.js';
import { afterApplicationChange } from '../realtime.service.js';
import { approveAdminBatch } from './admin-approval-batch.service.js';
const categories = {
  BERKAS: {
    status: 'status_pemeriksaan_berkas',
    note: 'catatan_pemeriksaan_berkas',
    user: 'diperiksa_berkas_oleh_user_id',
    at: 'diperiksa_berkas_at'
  },
  NILAI: {
    status: 'status_pemeriksaan_akademik',
    note: 'catatan_pemeriksaan_akademik',
    user: 'akademik_diperiksa_oleh_user_id',
    at: 'akademik_diperiksa_at'
  }
};
function conflict(code, message, details) {
  throw new RegularApplicationError(409, code, message, details);
}
function currentFiles({
  item,
  requirements
}) {
  const active = new Set(requirements.map(rule => rule.id));
  return item.dokumen_pengajuan.filter(doc => active.has(doc.persyaratan_pengajuan_id));
}
async function lockAdministration(tx, {
  id,
  expectedSnapshot,
  category
}, stage = 'ISCP') {
  await lockApplication(tx, id);
  const context = await loadAdminRegular(tx, id, stage);
  const {
    item
  } = context;
  assertRegularEditable(item, stage);
  const recheck = item.status_pengajuan === 'ACC' && category === 'BERKAS' && (item.status_pemeriksaan_berkas !== 'OK_LENGKAP' || currentFiles(context).some(doc => doc.status_pemeriksaan !== 'OK_LENGKAP'));
  if (item.status_pengajuan !== 'DIAJUKAN' && !recheck) {
    conflict('APPLICATION_LOCKED', `Pengajuan ${stage} sudah diputuskan.`, undefined);
  }
  if (adminRegularSnapshot(context) !== expectedSnapshot) {
    conflict('STALE_SNAPSHOT', 'Data pemeriksaan berubah. Muat ulang detail pengajuan.', undefined);
  }
  return context;
}
function requireReadyFiles(context, docs, stage = 'ISCP') {
  if (!context.proposal) conflict(`KONFIGURASI_${stage}_BELUM_SIAP`, `Proposal wajib ${stage} belum dikonfigurasi.`, undefined);
  assertCompleteRegular({
    ...context.item,
    dokumen_pengajuan: docs
  }, context, stage);
  const unchecked = docs.filter(doc => doc.status_pemeriksaan !== 'OK_LENGKAP').map(doc => doc.id);
  if (unchecked.length) conflict('DOCUMENTS_NOT_APPROVED', 'Dokumen terkini harus diperiksa dan dinyatakan lengkap.', {
    dokumen_pengajuan_ids: unchecked
  });
}
function planFileExamination(context, items, status, stage = 'ISCP') {
  const docs = currentFiles(context);
  const originals = new Map(docs.map(doc => [doc.id, doc]));
  const changes = new Map();
  for (const update of items) {
    const before = originals.get(update.id);
    if (!before) throw new RegularApplicationError(404, 'DOCUMENT_NOT_FOUND', `Dokumen terkini ${stage} tidak ditemukan.`);
    if (before.status_pemeriksaan === update.status && before.catatan_pemeriksaan === update.note) continue;
    if (context.item.status_pengajuan === 'ACC' && before.status_pemeriksaan === 'OK_LENGKAP') {
      conflict('DOCUMENT_LOCKED', 'Periksa ulang dokumen yang berubah setelah keputusan.', undefined);
    }
    changes.set(update.id, {
      before,
      update
    });
  }
  const after = docs.map(doc => ({
    ...doc,
    status_pemeriksaan: changes.get(doc.id)?.update.status ?? doc.status_pemeriksaan
  }));
  if (status === 'OK_LENGKAP') requireReadyFiles(context, after, stage);
  if (context.item.status_pengajuan === 'ACC' && status === 'BELUM_OK' && !after.some(doc => doc.status_pemeriksaan === 'BELUM_OK')) {
    conflict('MISSING_DOCUMENT_CORRECTION', 'Tandai dokumen yang perlu diperbaiki.', undefined);
  }
  return changes;
}
async function saveFileExaminations(tx, changes, userId, now, stage = 'ISCP') {
  for (const {
    before,
    update
  } of changes) {
    await tx.dokumenPengajuan.update({
      where: {
        id: update.id
      },
      data: {
        status_pemeriksaan: update.status,
        catatan_pemeriksaan: update.note,
        diperiksa_oleh_user_id: userId,
        diperiksa_at: now
      }
    });
    await tx.auditLog.create({
      data: {
        aktor_user_id: userId,
        entitas: 'DokumenPengajuan',
        entitas_id: BigInt(update.id),
        aksi: `${stage}_PEMERIKSAAN_BERKAS`,
        data_sebelum: {
          status: before.status_pemeriksaan,
          catatan: before.catatan_pemeriksaan,
          diperiksa_oleh_user_id: before.diperiksa_oleh_user_id,
          diperiksa_at: before.diperiksa_at?.toISOString() ?? null
        },
        data_sesudah: {
          status: update.status,
          catatan: update.note,
          diperiksa_oleh_user_id: userId,
          diperiksa_at: now.toISOString()
        }
      }
    });
  }
}

async function saveCategoryExamination(tx, item, { category, status, note, actorUserId }, now) {
  const fields = categories[category];
  await tx.pengajuan.update({ where: { id: item.id }, data: {
    [fields.status]: status,
    [fields.note]: note,
    [fields.user]: actorUserId,
    [fields.at]: now,
  } });
  await recordAdminApplicationStatus(tx, item, category, item[fields.status], status, actorUserId, note, now);
}

export function examineAdminRegular(db, input, stage = 'ISCP') {
  const {
    id,
    category,
    status,
    note,
    actorUserId
  } = input;
  return afterApplicationChange(db, 'pengajuan.administration.updated', () => serializable(db, async tx => {
    const context = await lockAdministration(tx, input, stage);
    const {
      item
    } = context;
    const fields = categories[category];
    const before = item[fields.status];
    if (before === 'BELUM_OK') conflict('REVISION_PENDING', 'Mahasiswa harus mengirim perbaikan dahulu.', undefined);
    const now = new Date();
    if (category === 'BERKAS') {
      const changes = planFileExamination(context, input.documents, status, stage);
      if (!changes.size && (status === null || before === status && item[fields.note] === note)) {
        conflict('NO_STATUS_CHANGE', 'Pemeriksaan berkas sudah sama.', undefined);
      }
      await saveFileExaminations(tx, changes.values(), actorUserId, now, stage);
      if (status === null) {
        // Force transactions waiting on the application to re-read the changed documents.
        await tx.pengajuan.update({
          where: {
            id
          },
          data: {
            updated_at: now
          }
        });
        const finalisasi = item.status_pengajuan === 'ACC' ? await reconcileRegularSupervisor(tx, id, actorUserId, stage) : null;
        return {
          id,
          kategori: category,
          status: before,
          diperiksa_at: now,
          ...(finalisasi ? {
            finalisasi
          } : {})
        };
      }
    } else if (before === status) {
      conflict('NO_STATUS_CHANGE', 'Status kategori sudah sama.', undefined);
    }
    await saveCategoryExamination(tx, item, input, now);
    const finalisasi = item.status_pengajuan === 'ACC' && status === 'OK_LENGKAP' ? await reconcileRegularSupervisor(tx, id, actorUserId, stage) : null;
    return {
      id,
      kategori: category,
      status,
      diperiksa_at: now,
      ...(finalisasi ? {
        finalisasi
      } : {})
    };
  }), [id]);
}

async function requireApprovalReady(tx, context, docs, stage) {
  const { item } = context;
  if (item.mahasiswa.verifikasi_data_diri?.status_verifikasi !== 'TERVERIFIKASI') {
    conflict('PERSONAL_DATA_NOT_VERIFIED', 'Data diri belum terverifikasi.');
  }
  await assertRegularPrerequisite(tx, item.mahasiswa.user_id, item.mahasiswa_id, item.pengajuan_prasyarat_id, stage);
  requireReadyFiles(context, docs, stage);
}

async function saveDecision(tx, item, { status, note, actorUserId }, now, stage) {
  const { id } = item;
  await tx.pengajuan.update({ where: { id }, data: {
    status_pengajuan: status,
    catatan_keputusan: note,
    diputuskan_oleh_user_id: actorUserId,
    diputuskan_at: now,
  } });
  await recordAdminApplicationStatus(tx, item, 'PENGAJUAN', item.status_pengajuan, status, actorUserId, note, now);
  const finalisasi = status === 'ACC' ? await reconcileRegularSupervisor(tx, id, actorUserId, stage) : null;
  return { id, status_pengajuan: status, diputuskan_at: now, ...(finalisasi && { finalisasi }) };
}

export function decideAdminRegular(db, input, stage = 'ISCP') {
  const { id, status } = input;
  return afterApplicationChange(db, 'pengajuan.administration.updated', () => serializable(db, async tx => {
    const context = await lockAdministration(tx, input, stage);
    const {
      item
    } = context;
    if (status === 'ACC') {
      if (item.status_pemeriksaan_berkas !== 'OK_LENGKAP' || item.status_pemeriksaan_akademik !== 'OK_LENGKAP') {
        conflict('CATEGORIES_NOT_APPROVED', 'Berkas dan Nilai harus OK lengkap.', undefined);
      }
      await requireApprovalReady(tx, context, currentFiles(context), stage);
    }
    return saveDecision(tx, item, input, new Date(), stage);
  }), [id]);
}

async function approveComplete(tx, input, stage) {
  const context = await lockAdministration(tx, input, stage);
  const { item } = context;
  const docs = currentFiles(context);
  if (Object.values(categories).some(({ status }) => item[status] === 'BELUM_OK') ||
      docs.some(({ status_pemeriksaan }) => ['BELUM_OK', 'DITOLAK'].includes(status_pemeriksaan))) {
    conflict('REVISION_PENDING', 'Mahasiswa harus mengirim perbaikan dahulu.');
  }

  const status = 'OK_LENGKAP';
  const reviews = docs.filter((doc) => doc.status_pemeriksaan !== status)
    .map(({ id }) => ({ id, status, note: null }));
  const changes = planFileExamination(context, reviews, null, stage);
  await requireApprovalReady(tx, context, docs.map((doc) => ({ ...doc, status_pemeriksaan: status })), stage);

  const { actorUserId } = input;
  const now = new Date();
  await saveFileExaminations(tx, changes.values(), actorUserId, now, stage);
  for (const category of Object.keys(categories)) {
    if (item[categories[category].status] !== status) {
      await saveCategoryExamination(tx, item, { category, status, note: null, actorUserId }, now);
    }
  }
  return saveDecision(tx, item, { status: 'ACC', note: null, actorUserId }, now, stage);
}

export function approveSelectedAdminRegular(db, { items, actorUserId }, stage) {
  return approveAdminBatch(db, items, (tx, item) => approveComplete(tx, { ...item, actorUserId }, stage));
}
