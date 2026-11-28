import { assertPrivateStorage as assertRegularPrivateStorage } from './proposal-storage.service.js';
export { assertRegularPrivateStorage };
import { createHash, randomUUID } from 'node:crypto';
import { afterApplicationChange } from '../realtime.service.js';
import { readPrivateDocument, removePrivateDocument, validatePdfDocument, writePrivateDocument } from '../data-diri.service.js';
import { ownStudent, serializable } from '../pengajuan-kp.service.js';
import { lockApplication } from '../pengajuan-lock.service.js';
import { assertRegularPrerequisite, loadRegularContext } from './pengajuan-reguler-context.service.js';
import { REGULAR_UPLOAD_LIMIT, RegularApplicationError, regularProposalCode } from './pengajuan-reguler-rules.service.js';
import { assertRegularEditable, auditRegularRevision, createRegularTopicVersion, regularMutationSelect, ownedRegular } from './pengajuan-reguler-core.service.js';
function allowsDocumentChange(row, stage = 'ISCP') {
  assertRegularEditable(row, stage);
  if (row.status_pengajuan !== 'DRAFT' && !(['DIAJUKAN', 'ACC'].includes(row.status_pengajuan) && row.status_pemeriksaan_berkas === 'BELUM_OK')) {
    throw new RegularApplicationError(409, 'APPLICATION_LOCKED', `Dokumen pengajuan ${stage} tidak dapat diubah.`);
  }
}
function assertEditableDocument(row, requirement) {
  if (row.status_pengajuan === 'DRAFT') return;
  const current = row.dokumen_pengajuan.find(doc => doc.persyaratan_pengajuan_id === requirement.id);
  if (current?.status_pemeriksaan === 'OK_LENGKAP' || row.status_pengajuan === 'ACC' && !current) {
    throw new RegularApplicationError(409, 'DOCUMENT_LOCKED', 'Dokumen yang sudah disetujui tetap berlaku.');
  }
}
async function documentContext(db, row, code, stage = 'ISCP') {
  const context = await loadRegularContext(db, row.periode_akademik_id, row.pilihan_topik, {
    requireOpen: false
  }, stage);
  const requirement = context.requirements.find(rule => rule.jenis_dokumen.kode_jenis === code);
  if (!requirement) throw new RegularApplicationError(422, 'INVALID_DOCUMENT_TYPE', `Jenis dokumen bukan persyaratan pengajuan ${stage}.`);
  return requirement;
}
function assertSameDocumentPolicy(original, active) {
  const type = original.jenis_dokumen;
  const next = active.jenis_dokumen;
  if (original.id !== active.id || type.maks_ukuran_mb !== next.maks_ukuran_mb || type.format_diizinkan.join('|') !== next.format_diizinkan.join('|')) {
    throw new RegularApplicationError(409, 'DOCUMENT_POLICY_CHANGED', 'Persyaratan dokumen sudah berubah.');
  }
}
async function writeDocumentVersion(tx, row, requirement, documentId, {
  sourceId = null
} = {}) {
  const where = {
    pengajuan_id: row.id,
    persyaratan_pengajuan_id: requirement.id
  };
  const current = await tx.dokumenPengajuan.findFirst({
    where: {
      ...where,
      is_terkini: true
    },
    select: {
      id: true,
      nomor_versi: true,
      sumber_dokumen_pengajuan_id: true
    }
  });
  if (sourceId && current?.sumber_dokumen_pengajuan_id === sourceId) return {
    ...current,
    idempotent: true
  };
  const next = (current?.nomor_versi ?? 0) + 1;
  if (next > 32767) throw new RegularApplicationError(409, 'VERSION_LIMIT', 'Batas versi dokumen sudah tercapai.');
  if (current) await tx.dokumenPengajuan.update({
    where: {
      id: current.id
    },
    data: {
      is_terkini: false
    }
  });
  const result = await tx.dokumenPengajuan.create({
    data: {
      ...where,
      dokumen_id: documentId,
      nomor_versi: next,
      ...(sourceId ? {
        sumber_dokumen: 'GUNA_ULANG',
        sumber_dokumen_pengajuan_id: sourceId
      } : {})
    },
    select: {
      id: true,
      nomor_versi: true,
      is_terkini: true,
      status_pemeriksaan: true,
      sumber_dokumen_pengajuan_id: true
    }
  });
  // A serializable submit that waited for an upload must re-read the document set.
  await tx.pengajuan.update({
    where: {
      id: row.id
    },
    data: {
      updated_at: new Date()
    }
  });
  return result;
}
async function withNewPdf(file, type, action, stage = 'ISCP') {
  const name = await validatePdfDocument(file, type, REGULAR_UPLOAD_LIMIT);
  const storageKey = 'pengajuan/' + randomUUID() + '.pdf';
  await assertRegularPrivateStorage();
  try {
    await writePrivateDocument(storageKey, file.buffer);
    return await action({
      nama_file_asli: name,
      storage_key: storageKey,
      mime_type: 'application/pdf',
      ukuran_bytes: BigInt(file.buffer.length),
      checksum_sha256: createHash('sha256').update(file.buffer).digest('hex')
    });
  } catch (error) {
    try {
      await removePrivateDocument(storageKey, {
        strict: true
      });
    } catch {
      console.error(`Gagal membersihkan dokumen ${stage} setelah transaksi dibatalkan.`);
    }
    throw error;
  }
}
export async function uploadRegularDocument(db, userId, id, code, file, stage = 'ISCP') {
  const initial = await ownedRegular(db, userId, id, regularMutationSelect, undefined, stage);
  allowsDocumentChange(initial, stage);
  const requirement = await documentContext(db, initial, code, stage);
  assertEditableDocument(initial, requirement);
  return withNewPdf(file, requirement.jenis_dokumen, metadata => serializable(db, async tx => {
    await lockApplication(tx, id);
    const row = await ownedRegular(tx, userId, id, regularMutationSelect, undefined, stage);
    allowsDocumentChange(row, stage);
    const active = await documentContext(tx, row, code, stage);
    assertEditableDocument(row, active);
    assertSameDocumentPolicy(requirement, active);
    const document = await tx.dokumen.create({
      data: {
        ...metadata,
        diunggah_oleh_user_id: userId
      },
      select: {
        id: true
      }
    });
    const link = await writeDocumentVersion(tx, row, active, document.id, undefined);
    if (row.status_pengajuan !== 'DRAFT') {
      await auditRegularRevision(tx, userId, id, 'BERKAS', undefined, {
        dokumen_pengajuan_id: link.id
      }, stage);
    }
    return link;
  }), stage);
}
async function validReuseSource(db, row, sourceId) {
  const source = await db.dokumenPengajuan.findFirst({
    where: {
      id: sourceId,
      pengajuan_id: row.pengajuan_prasyarat_id,
      is_terkini: true,
      status_pemeriksaan: {
        in: ['BELUM_DIPERIKSA', 'OK_LENGKAP']
      },
      pengajuan: {
        status_pemeriksaan_berkas: 'OK_LENGKAP'
      }
    },
    select: {
      dokumen_id: true,
      dokumen: {
        select: {
          storage_key: true,
          nama_file_asli: true,
          mime_type: true,
          checksum_sha256: true
        }
      },
      persyaratan_pengajuan: {
        select: {
          jenis_dokumen_id: true
        }
      }
    }
  });
  if (!source) throw new RegularApplicationError(404, 'DOCUMENT_SOURCE_NOT_FOUND', 'Dokumen sumber tidak tersedia.');
  return source;
}
function assertReuseAllowed(requirement, stage = 'ISCP') {
  if (!requirement.boleh_gunakan_dokumen_sebelumnya || requirement.jenis_dokumen.kode_jenis === regularProposalCode(stage)) {
    throw new RegularApplicationError(422, 'DOCUMENT_REUSE_NOT_ALLOWED', `Persyaratan ${stage} ini memerlukan dokumen baru.`);
  }
}
export async function reuseRegularDocument(db, userId, id, code, sourceId, stage = 'ISCP') {
  const student = await ownStudent(db, userId);
  const initial = await ownedRegular(db, userId, id, regularMutationSelect, student, stage);
  allowsDocumentChange(initial, stage);
  const requirement = await documentContext(db, initial, code, stage);
  assertEditableDocument(initial, requirement);
  assertReuseAllowed(requirement, stage);
  await assertRegularPrerequisite(db, userId, student.id, initial.pengajuan_prasyarat_id, stage);
  const source = await validReuseSource(db, initial, sourceId);
  if (source.persyaratan_pengajuan.jenis_dokumen_id !== requirement.jenis_dokumen_id) {
    throw new RegularApplicationError(422, 'INCOMPATIBLE_DOCUMENT_SOURCE', 'Jenis dokumen sumber tidak sama.');
  }
  await assertRegularPrivateStorage();
  const bytes = await readPrivateDocument(source.dokumen.storage_key);
  const checksum = createHash('sha256').update(bytes).digest('hex');
  if (!source.dokumen.checksum_sha256 || checksum !== source.dokumen.checksum_sha256) {
    throw new RegularApplicationError(422, 'INVALID_DOCUMENT_SOURCE', 'Integritas file sumber tidak dapat diverifikasi.');
  }
  await validatePdfDocument({
    originalname: source.dokumen.nama_file_asli,
    mimetype: source.dokumen.mime_type,
    buffer: bytes
  }, requirement.jenis_dokumen, REGULAR_UPLOAD_LIMIT);
  return serializable(db, async tx => {
    await lockApplication(tx, id);
    const owner = await ownStudent(tx, userId);
    const row = await ownedRegular(tx, userId, id, regularMutationSelect, owner, stage);
    allowsDocumentChange(row, stage);
    await assertRegularPrerequisite(tx, userId, owner.id, row.pengajuan_prasyarat_id, stage);
    const current = await validReuseSource(tx, row, sourceId);
    const active = await documentContext(tx, row, code, stage);
    assertEditableDocument(row, active);
    assertReuseAllowed(active, stage);
    assertSameDocumentPolicy(requirement, active);
    if (current.dokumen_id !== source.dokumen_id || current.dokumen.checksum_sha256 !== checksum || current.persyaratan_pengajuan.jenis_dokumen_id !== active.jenis_dokumen_id) {
      throw new RegularApplicationError(409, 'DOCUMENT_SOURCE_CHANGED', 'Dokumen sumber sudah berubah.');
    }
    const link = await writeDocumentVersion(tx, row, active, source.dokumen_id, {
      sourceId
    });
    if (!link.idempotent && row.status_pengajuan !== 'DRAFT') {
      await auditRegularRevision(tx, userId, id, 'BERKAS', undefined, {
        dokumen_pengajuan_id: link.id
      }, stage);
    }
    return link;
  });
}
export async function downloadRegularDocument(db, userId, id, documentId, stage = 'ISCP') {
  await ownedRegular(db, userId, id, {
    id: true
  }, undefined, stage);
  const link = await db.dokumenPengajuan.findFirst({
    where: {
      id: documentId,
      pengajuan_id: id
    },
    select: {
      dokumen: {
        select: {
          storage_key: true,
          nama_file_asli: true,
          mime_type: true
        }
      }
    }
  });
  if (!link) throw new RegularApplicationError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');
  await assertRegularPrivateStorage();
  return {
    data: await readPrivateDocument(link.dokumen.storage_key),
    name: link.dokumen.nama_file_asli,
    mime: link.dokumen.mime_type
  };
}
async function checkProposalRevision(db, row, input, requirement, stage = 'ISCP') {
  assertRegularEditable(row, stage);
  if (!['DIAJUKAN', 'ACC'].includes(row.status_pengajuan)) {
    throw new RegularApplicationError(409, 'REVISION_NOT_ALLOWED', `Proposal ${stage} belum dapat direvisi.`);
  }
  const proposal = row.dokumen_pengajuan.find(item => item.persyaratan_pengajuan_id === requirement.id);
  if (input.expected_dokumen_pengajuan_id !== proposal?.id || input.expected_versi_topik_id !== row.versi_topik.id) {
    throw new RegularApplicationError(409, 'STALE_PROPOSAL', 'Versi proposal atau topik telah berubah.');
  }
  const reviewers = await db.penugasanDosen.findMany({
    where: {
      pengajuan_id: row.id,
      jenis_penugasan: 'REVIEWER',
      status_penugasan: 'AKTIF'
    },
    select: {
      review_proposal: {
        select: {
          riwayat_review: {
            where: {
              dokumen_pengajuan_id: proposal.id,
              versi_topik_id: row.versi_topik.id
            },
            orderBy: {
              putaran_ke: 'desc'
            },
            take: 1,
            select: {
              hasil_review: true
            }
          }
        }
      }
    }
  });
  if (!reviewers.some(item => item.review_proposal?.riwayat_review[0]?.hasil_review === 'TIDAK_LAYAK')) {
    throw new RegularApplicationError(409, 'REVISION_NOT_ALLOWED', 'Belum ada hasil TIDAK_LAYAK pada versi terkini.');
  }
}
export async function reviseRegularProposal(db, userId, id, input, file, stage = 'ISCP') {
  const initial = await ownedRegular(db, userId, id, regularMutationSelect, undefined, stage);
  const requirement = await documentContext(db, initial, regularProposalCode(stage), stage);
  await checkProposalRevision(db, initial, input, requirement, stage);
  return afterApplicationChange(db, 'pengajuan.review.updated', () => withNewPdf(file, requirement.jenis_dokumen, metadata => serializable(db, async tx => {
    await lockApplication(tx, id);
    const row = await ownedRegular(tx, userId, id, regularMutationSelect, undefined, stage);
    const active = await documentContext(tx, row, regularProposalCode(stage), stage);
    await checkProposalRevision(tx, row, input, active, stage);
    assertSameDocumentPolicy(requirement, active);
    const document = await tx.dokumen.create({
      data: {
        ...metadata,
        diunggah_oleh_user_id: userId
      },
      select: {
        id: true
      }
    });
    const link = await writeDocumentVersion(tx, row, active, document.id, undefined);
    let topicVersion = row.versi_topik.id;
    if (Object.keys(input.topic).length) {
      const version = await createRegularTopicVersion(tx, row.topik_penelitian_id, input.topic, row.versi_topik);
      topicVersion = version.id;
      await tx.pengajuan.update({
        where: {
          id
        },
        data: {
          versi_topik_id: topicVersion
        }
      });
    }
    await auditRegularRevision(tx, userId, id, 'PROPOSAL', {
      dokumen_pengajuan_id: input.expected_dokumen_pengajuan_id,
      versi_topik_id: input.expected_versi_topik_id
    }, {
      dokumen_pengajuan_id: link.id,
      versi_topik_id: topicVersion,
      catatan: input.catatan ?? null
    }, stage);
    if (row.status_pemeriksaan_berkas === 'BELUM_OK' && row.dokumen_pengajuan.some(doc => doc.id === input.expected_dokumen_pengajuan_id && ['BELUM_OK', 'DITOLAK'].includes(doc.status_pemeriksaan))) {
      await auditRegularRevision(tx, userId, id, 'BERKAS', undefined, {
        dokumen_pengajuan_id: link.id
      }, stage);
    }
    return {
      ...link,
      versi_topik_id: topicVersion
    };
  }), stage), [id]);
}
