import { continuationPolicy, continuationScope } from '../continuation-policy.service.js';
import { regularDraftAttempts, regularAttemptSelect } from './regular-draft-attempts.js';
import { presentRegularFinalization, readRegularFinalization } from './finalisasi-readiness-core.service.js';
import { ownStudent, serializable } from '../pengajuan-kp.service.js';
import { afterApplicationChange } from '../realtime.service.js';
import { lockApplication, lockStudentApplications } from '../pengajuan-lock.service.js';
import { ACTIVE_EXTENSION_SCOPE, EXTENSION_APPLICATION, findHistoricalProposal, loadExtensionRequirements } from './perpanjangan-rules.service.js';
import { academicApplicationScope, openExtensionGuidanceIds } from './academic-execution.service.js';
import { Prisma } from '@prisma/client';
import { assertRegularPrerequisite, loadRegularContext } from './pengajuan-reguler-context.service.js';
import { RegularApplicationError, regularProposalCode, regularRequirements, lockRegularRequirements } from './pengajuan-reguler-rules.service.js';
const topicFields = ['judul_penelitian', 'objek_penelitian', 'lokasi_penelitian'];
const academicFields = ['ipk_saat_pengajuan', 'jumlah_sks_saat_pengajuan', 'memiliki_nilai_de', 'daftar_mk_nilai_de'];
export const regularTopicSelect = {
  id: true,
  nomor_versi: true,
  topik_penelitian_id: true,
  judul_penelitian: true,
  objek_penelitian: true,
  lokasi_penelitian: true
};
const statusFields = {
  BERKAS: {
    status: 'status_pemeriksaan_berkas',
    at: 'diperiksa_berkas_at'
  },
  NILAI: {
    status: 'status_pemeriksaan_akademik',
    at: 'akademik_diperiksa_at'
  }
};
const summary = {
  id: true,
  nomor_pengajuan: true,
  jenis_pengajuan: true,
  periode_akademik_id: true,
  pilihan_topik: true,
  pengajuan_prasyarat_id: true,
  status_pengajuan: true,
  status_pengerjaan: true,
  status_pemeriksaan_berkas: true,
  status_pemeriksaan_akademik: true,
  diajukan_at: true,
  updated_at: true,
  versi_topik: {
    select: regularTopicSelect
  },
  periode_akademik: {
    select: {
      id: true,
      tahun_ajaran: true,
      semester: true
    }
  }
};
function takeFields(input, fields) {
  return Object.fromEntries(fields.filter(field => Object.hasOwn(input, field)).map(field => [field, input[field]]));
}
export async function ownedRegular(db, userId, id, select, student, stage = 'ISCP', includeApprovedExtensions = false) {
  const owner = student ?? (await ownStudent(db, userId));
  const application = await db.pengajuan.findFirst({
    where: {
      ...(includeApprovedExtensions ? academicApplicationScope(stage) : continuationScope(stage)),
      id,
      mahasiswa_id: owner.id
    },
    select
  });
  if (!application) throw new RegularApplicationError(404, 'APPLICATION_NOT_FOUND', `Pengajuan ${stage} tidak ditemukan.`);
  return application;
}
export const regularMutationSelect = {
  ...summary,
  tahap_akademik_id: true,
  topik_penelitian_id: true,
  topik_penelitian: {
    select: {
      tema_penelitian_id: true,
      mahasiswa_id: true
    }
  },
  pernyataan_kebenaran_disetujui_at: true,
  diperiksa_berkas_at: true,
  akademik_diperiksa_at: true,
  penugasan_dosen: {
    where: {
      jenis_penugasan: 'PEMBIMBING',
      status_penugasan: 'AKTIF'
    },
    select: {
      id: true
    },
    take: 1
  },
  dokumen_pengajuan: {
    where: {
      is_terkini: true
    },
    select: {
      id: true,
      persyaratan_pengajuan_id: true,
      sumber_dokumen: true,
      sumber_dokumen_pengajuan_id: true,
      status_pemeriksaan: true,
      dokumen: {
        select: {
          mime_type: true
        }
      }
    }
  }
};
export function assertRegularEditable(row, stage = 'ISCP') {
  if (row.penugasan_dosen.length || ['SELESAI', 'DITUTUP'].includes(row.status_pengerjaan)) {
    throw new RegularApplicationError(409, 'APPLICATION_FINALIZED', `Pengajuan ${stage} sudah terkunci.`);
  }
}
export async function createApplicationTopic(tx, studentId, themeId) {
  const theme = await tx.temaPenelitian.findFirst({
    where: {
      id: themeId,
      is_aktif: true
    },
    select: {
      id: true
    }
  });
  if (!theme) throw new RegularApplicationError(422, 'INVALID_THEME', 'Tema penelitian tidak tersedia.');
  return tx.topikPenelitian.create({
    data: {
      mahasiswa_id: studentId,
      tema_penelitian_id: theme.id
    },
    select: {
      id: true
    }
  });
}
export async function createRegularTopicVersion(tx, topicId, input, prior = {}) {
  await tx.$queryRaw`SELECT id FROM topik_penelitian WHERE id = ${topicId} FOR UPDATE`;
  const numbers = await tx.versiTopik.aggregate({
    where: {
      topik_penelitian_id: topicId
    },
    _max: {
      nomor_versi: true
    }
  });
  const version = (numbers._max.nomor_versi ?? 0) + 1;
  if (version > 32767) throw new RegularApplicationError(409, 'VERSION_LIMIT', 'Batas versi topik sudah tercapai.');
  return tx.versiTopik.create({
    data: {
      ...takeFields(prior, topicFields),
      ...takeFields(input, topicFields),
      topik_penelitian_id: topicId,
      nomor_versi: version
    },
    select: {
      id: true
    }
  });
}
export async function createRegularDraft(db, userId, input, stage = 'ISCP') {
  return db.$transaction(async tx => {
    const student = await ownStudent(tx, userId);
    await lockStudentApplications(tx, student.id);
    await lockRegularRequirements(tx, input.periode_akademik_id);
    const source = await assertRegularPrerequisite(tx, userId, student.id, input.pengajuan_prasyarat_id, stage);
    const context = await loadRegularContext(tx, input.periode_akademik_id, input.pilihan_topik, undefined, stage);
    const attempts = regularDraftAttempts(await tx.pengajuan.findMany({
      where: {
        tahap_akademik_id: context.stageId,
        OR: [continuationScope(stage), ACTIVE_EXTENSION_SCOPE],
        mahasiswa_id: student.id,
        periode_akademik_id: input.periode_akademik_id
      },
      select: regularAttemptSelect,
      orderBy: { id: 'asc' },
    }));
    if (attempts.active) throw new RegularApplicationError(409, 'APPLICATION_ALREADY_EXISTS', `Pengajuan ${stage} pada periode ini sudah ada.`, { id: attempts.active.id });
    if (attempts.reason) throw new RegularApplicationError(409, attempts.reason, 'Kesempatan mengajukan kembali pada periode ini sudah digunakan.');
    const isContinuation = input.pilihan_topik === 'LANJUT';
    const { prerequisiteStage } = continuationPolicy(stage);
    if (isContinuation && (!source.topik_penelitian || source.topik_penelitian.mahasiswa_id !== student.id || source.versi_topik?.topik_penelitian_id !== source.topik_penelitian_id || !source.versi_topik?.judul_penelitian)) {
      throw new RegularApplicationError(409, 'KP_TOPIC_UNAVAILABLE', `Topik resmi ${prerequisiteStage} untuk jalur LANJUT tidak tersedia.`);
    }
    if (isContinuation && input.tema_penelitian_id !== undefined && input.tema_penelitian_id !== source.topik_penelitian.tema_penelitian_id) {
      throw new RegularApplicationError(422, 'INVALID_CONTINUATION_THEME', `Tema jalur LANJUT mengikuti pengajuan ${prerequisiteStage}.`);
    }
    const topicId = isContinuation ? source.topik_penelitian_id : (await createApplicationTopic(tx, student.id, input.tema_penelitian_id)).id;
    const version = await createRegularTopicVersion(tx, topicId, input, isContinuation ? source.versi_topik : {});
    return tx.pengajuan.create({
      data: {
        ...takeFields(input, academicFields),
        mahasiswa_id: student.id,
        tahap_akademik_id: context.stageId,
        periode_akademik_id: input.periode_akademik_id,
        jenis_pengajuan: 'REGULER',
        pilihan_topik: input.pilihan_topik,
        pengajuan_prasyarat_id: source.id,
        topik_penelitian_id: topicId,
        versi_topik_id: version.id
      },
      select: summary
    });
  }, {
    isolationLevel: 'ReadCommitted'
  });
}
export async function listOwnRegular(db, userId, query, stage = 'ISCP') {
  const student = await ownStudent(db, userId);
  const where = {
    ...academicApplicationScope(stage),
    mahasiswa_id: student.id,
    ...(query.periode ? {
      periode_akademik_id: query.periode
    } : {}),
    ...(query.status ? {
      status_pengajuan: query.status
    } : {})
  };
  const [items, total] = await Promise.all([db.pengajuan.findMany({
    where,
    orderBy: {
      id: 'desc'
    },
    skip: (query.page - 1) * query.limit,
    take: query.limit,
    select: summary
  }), db.pengajuan.count({
    where
  })]);
  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      total_pages: Math.ceil(total / query.limit)
    }
  };
}
const assignmentSelect = {
  id: true,
  jenis_penugasan: true,
  status_penugasan: true,
  sumber_penugasan: true,
  asal_penugasan_id: true,
  mulai_at: true,
  berakhir_at: true,
  dosen: {
    select: {
      id: true,
      nama_lengkap: true
    }
  }
};
const docSelect = {
  id: true,
  nomor_versi: true,
  is_terkini: true,
  status_pemeriksaan: true,
  catatan_pemeriksaan: true,
  sumber_dokumen_pengajuan_id: true,
  diperiksa_oleh_user_id: true,
  diperiksa_at: true,
  persyaratan_pengajuan: {
    select: {
      id: true,
      jenis_dokumen: {
        select: {
          kode_jenis: true,
          nama_jenis: true
        }
      }
    }
  },
  dokumen: {
    select: {
      nama_file_asli: true,
      mime_type: true,
      ukuran_bytes: true
    }
  }
};
const presentDoc = item => ({
  ...item,
  dokumen: {
    ...item.dokumen,
    ukuran_bytes: Number(item.dokumen.ukuran_bytes)
  }
});
export async function getOwnRegular(db, userId, id, stage = 'ISCP') {
  const row = await ownedRegular(db, userId, id, {
    ...summary,
    tahap_akademik_id: true,
    mahasiswa_id: true,
    topik_penelitian_id: true,
    versi_topik_id: true,
    pengajuan_sebelumnya_id: true,
    ...Object.fromEntries(academicFields.map(field => [field, true])),
    catatan_pemeriksaan_berkas: true,
    catatan_pemeriksaan_akademik: true,
    catatan_keputusan: true,
    topik_penelitian: {
      select: {
        id: true,
        tema_penelitian_id: true
      }
    },
    penugasan_dosen: {
      where: {
        status_penugasan: 'AKTIF'
      },
      select: assignmentSelect
    },
    dokumen_pengajuan: {
      where: {
        is_terkini: true
      },
      select: docSelect
    }
  }, undefined, stage, true);
  const { mahasiswa_id, topik_penelitian_id, versi_topik_id, pengajuan_sebelumnya_id, ...detail } = row;
  if (row.jenis_pengajuan === EXTENSION_APPLICATION) {
    const [requirements, active, historical] = await Promise.all([
      loadExtensionRequirements(db, { periodId: row.periode_akademik_id, stageId: row.tahap_akademik_id, stageCode: stage }, [row.pilihan_topik]),
      openExtensionGuidanceIds(db, Prisma.sql`p.id = ${row.id}`),
      findHistoricalProposal(db, { ...row, tahap_akademik: { kode_tahap: stage } }),
    ]);
    const bimbingan_terbuka = active.length === 1;
    const supervisor = row.penugasan_dosen.find((item) => item.jenis_penugasan === 'PEMBIMBING');
    return { ...detail, pengajuan_sebelumnya_id, previousProposal: historical, reviewRequired: row.pilihan_topik === 'BARU',
      dokumen_pengajuan: row.dokumen_pengajuan.map(presentDoc), persyaratan: requirements[row.pilihan_topik] ?? [],
      finalisasi: { is_ready: bimbingan_terbuka, status_finalisasi: supervisor ? 'SUDAH_DITETAPKAN' : 'BELUM_SIAP',
        pembimbing: supervisor ? { penugasan_id: supervisor.id, dosen_id: supervisor.dosen.id,
          nama_lengkap: supervisor.dosen.nama_lengkap, sumber_penugasan: supervisor.sumber_penugasan,
          asal_penugasan_id: supervisor.asal_penugasan_id } : null, bimbingan_terbuka } };
  }
  const [requirements, readiness] = await Promise.all([regularRequirements(db, row.periode_akademik_id, row.tahap_akademik_id, [row.pilihan_topik]), readRegularFinalization(db, row.id, undefined, stage)]);
  const reusable = requirements.filter(requirement => requirement.boleh_gunakan_dokumen_sebelumnya && requirement.jenis_dokumen.kode_jenis !== regularProposalCode(stage));
  const candidates = reusable.length && row.pengajuan_prasyarat_id ? await db.dokumenPengajuan.findMany({
    where: {
      pengajuan_id: row.pengajuan_prasyarat_id,
      is_terkini: true,
      status_pemeriksaan: {
        in: ['BELUM_DIPERIKSA', 'OK_LENGKAP']
      },
      pengajuan: {
        mahasiswa: {
          user_id: userId
        },
        tahap_akademik: {
          kode_tahap: stage === 'TA' ? 'ISCP' : 'KP'
        },
        status_pengajuan: 'ACC',
        status_pengerjaan: 'SELESAI',
        status_pemeriksaan_berkas: 'OK_LENGKAP'
      },
      persyaratan_pengajuan: {
        jenis_dokumen_id: {
          in: reusable.map(rule => rule.jenis_dokumen_id)
        }
      },
      dokumen: {
        mime_type: 'application/pdf',
        checksum_sha256: {
          not: null
        }
      }
    },
    select: {
      id: true,
      dokumen: {
        select: {
          nama_file_asli: true
        }
      },
      persyaratan_pengajuan: {
        select: {
          jenis_dokumen_id: true
        }
      }
    }
  }) : [];
  return {
    ...detail,
    finalisasi: readiness ? presentRegularFinalization(readiness) : null,
    dokumen_pengajuan: row.dokumen_pengajuan.map(presentDoc),
    persyaratan: requirements.map(({
      id: ruleId,
      is_wajib,
      boleh_gunakan_dokumen_sebelumnya,
      petunjuk,
      jenis_dokumen
    }) => ({
      id: ruleId,
      is_wajib,
      boleh_gunakan_dokumen_sebelumnya,
      petunjuk,
      sumber_guna_ulang: boleh_gunakan_dokumen_sebelumnya ? candidates.filter(item => item.persyaratan_pengajuan.jenis_dokumen_id === jenis_dokumen.id).map(item => ({
        id: item.id,
        nama_file_asli: item.dokumen.nama_file_asli
      })) : [],
      jenis_dokumen: {
        kode_jenis: jenis_dokumen.kode_jenis,
        nama_jenis: jenis_dokumen.nama_jenis,
        format_diizinkan: jenis_dokumen.format_diizinkan,
        maks_ukuran_mb: jenis_dokumen.maks_ukuran_mb
      }
    }))
  };
}
export async function getOwnRegularHistory(db, userId, id, stage = 'ISCP') {
  const row = await ownedRegular(db, userId, id, {
    riwayat_status: {
      orderBy: [{
        created_at: 'desc'
      }, {
        id: 'desc'
      }],
      select: {
        id: true,
        jenis_status: true,
        status_sebelum: true,
        status_sesudah: true,
        catatan: true,
        created_at: true
      }
    },
    dokumen_pengajuan: {
      orderBy: {
        id: 'desc'
      },
      select: docSelect
    },
    penugasan_dosen: {
      orderBy: {
        id: 'desc'
      },
      select: {
        ...assignmentSelect,
        review_proposal: {
          select: {
            riwayat_review: {
              orderBy: {
                putaran_ke: 'desc'
              },
              select: {
                id: true,
                hasil_review: true,
                catatan_reviewer: true,
                reviewed_at: true,
                dokumen_pengajuan_id: true,
                versi_topik_id: true
              }
            }
          }
        }
      }
    }
  }, undefined, stage, true);
  return {
    ...row,
    riwayat_status: row.riwayat_status.map(item => ({
      ...item,
      id: String(item.id)
    })),
    dokumen_pengajuan: row.dokumen_pengajuan.map(presentDoc),
    penugasan_dosen: row.penugasan_dosen.map(item => ({
      ...item,
      review_proposal: item.review_proposal ? {
        riwayat_review: item.review_proposal.riwayat_review.map(review => ({
          ...review,
          id: String(review.id)
        }))
      } : null
    }))
  };
}
async function saveRegularChanges(tx, studentId, row, input, stage) {
  let topicId = row.topik_penelitian_id;
  if (input.tema_penelitian_id && input.tema_penelitian_id !== row.topik_penelitian.tema_penelitian_id) {
    if (row.pilihan_topik !== 'BARU') {
      throw new RegularApplicationError(422, 'INVALID_CONTINUATION_THEME',
        `Tema jalur LANJUT mengikuti pengajuan ${continuationPolicy(stage).prerequisiteStage}.`);
    }
    topicId = (await createApplicationTopic(tx, studentId, input.tema_penelitian_id)).id;
  }
  const changesTopic = topicId !== row.topik_penelitian_id || topicFields.some(key => Object.hasOwn(input, key) && input[key] !== row.versi_topik[key]);
  const version = changesTopic ? await createRegularTopicVersion(tx, topicId, input, row.versi_topik) : row.versi_topik;
  return tx.pengajuan.update({
    where: {
      id: row.id
    },
    data: {
      ...takeFields(input, academicFields),
      topik_penelitian_id: topicId,
      versi_topik_id: version.id
    },
    select: summary
  });
}
export async function updateRegularDraft(db, userId, id, input, stage = 'ISCP') {
  return serializable(db, async tx => {
    await lockApplication(tx, id);
    const student = await ownStudent(tx, userId);
    const row = await ownedRegular(tx, userId, id, regularMutationSelect, student, stage);
    assertRegularEditable(row, stage);
    if (row.status_pengajuan !== 'DRAFT') throw new RegularApplicationError(409, 'APPLICATION_LOCKED', `Hanya draft ${stage} yang dapat diedit.`);
    return saveRegularChanges(tx, student.id, row, input, stage);
  });
}
export function assertCompleteRegular(row, context, stage = 'ISCP') {
  const missingFields = topicFields.filter(field => !row.versi_topik?.[field]?.trim());
  if (missingFields.length) throw new RegularApplicationError(422, 'INCOMPLETE_FORM', `Topik ${stage} belum lengkap.`, {
    missing: missingFields
  });
  const docs = new Map(row.dokumen_pengajuan.map(item => [item.persyaratan_pengajuan_id, item]));
  const proposal = docs.get(context.proposal.id);
  const missing = context.requirements.filter(item => item.is_wajib && (!docs.has(item.id) || ['BELUM_OK', 'DITOLAK'].includes(docs.get(item.id).status_pemeriksaan))).map(item => item.jenis_dokumen.kode_jenis);
  const proposalCode = context.proposal.jenis_dokumen.kode_jenis;
  if ((!proposal || proposal.sumber_dokumen !== 'UNGGAH_BARU' || proposal.sumber_dokumen_pengajuan_id || proposal.dokumen.mime_type !== 'application/pdf') && !missing.includes(proposalCode)) missing.push(proposalCode);
  if (missing.length) throw new RegularApplicationError(422, 'INCOMPLETE_DOCUMENTS', `Dokumen ${stage} belum lengkap.`, {
    missing
  });
}
export async function submitRegular(db, userId, id, stage = 'ISCP') {
  return afterApplicationChange(db, 'pengajuan.administration.updated', () => serializable(db, async tx => {
    await lockApplication(tx, id);
    const student = await ownStudent(tx, userId);
    const row = await ownedRegular(tx, userId, id, regularMutationSelect, student, stage);
    if (row.status_pengajuan === 'DIAJUKAN' && row.diajukan_at && row.pernyataan_kebenaran_disetujui_at) {
      return {
        id,
        status_pengajuan: row.status_pengajuan,
        diajukan_at: row.diajukan_at,
        idempotent: true
      };
    }
    assertRegularEditable(row, stage);
    if (row.status_pengajuan !== 'DRAFT' || row.status_pemeriksaan_berkas !== 'BELUM_DIPERIKSA' || row.status_pemeriksaan_akademik !== 'BELUM_DIPERIKSA') {
      throw new RegularApplicationError(409, 'APPLICATION_LOCKED', `Pengajuan ${stage} tidak dapat dikirim.`);
    }
    await assertRegularPrerequisite(tx, userId, student.id, row.pengajuan_prasyarat_id, stage);
    const context = await loadRegularContext(tx, row.periode_akademik_id, row.pilihan_topik, undefined, stage);
    const extension = await tx.pengajuan.findFirst({ where: { ...ACTIVE_EXTENSION_SCOPE,
      mahasiswa_id: student.id, tahap_akademik_id: context.stageId, periode_akademik_id: row.periode_akademik_id },
    select: { id: true } });
    if (extension) throw new RegularApplicationError(409, 'APPLICATION_ALREADY_EXISTS',
      `Pengajuan ${stage} pada periode ini sudah ada.`, extension);
    assertCompleteRegular(row, context, stage);
    const now = new Date();
    await tx.pengajuan.update({
      where: {
        id
      },
      data: {
        status_pengajuan: 'DIAJUKAN',
        diajukan_at: now,
        pernyataan_kebenaran_disetujui_at: now
      }
    });
    await tx.riwayatStatusPengajuan.create({
      data: {
        pengajuan_id: id,
        jenis_status: 'PENGAJUAN',
        status_sebelum: 'DRAFT',
        status_sesudah: 'DIAJUKAN',
        diubah_oleh_user_id: userId
      }
    });
    return {
      id,
      status_pengajuan: 'DIAJUKAN',
      diajukan_at: now,
      idempotent: false
    };
  }), result => result.idempotent ? [] : [id]);
}
export async function auditRegularRevision(tx, userId, id, category, before, after, stage = 'ISCP') {
  await tx.auditLog.create({
    data: {
      aktor_user_id: userId,
      entitas: 'Pengajuan',
      entitas_id: BigInt(id),
      aksi: `${stage}_REVISI_` + category,
      data_sebelum: before,
      data_sesudah: after
    }
  });
}
export async function reviseRegularAdministration(db, userId, id, input, stage = 'ISCP') {
  return afterApplicationChange(db, 'pengajuan.administration.updated', () => serializable(db, async tx => {
    await lockApplication(tx, id);
    const student = await ownStudent(tx, userId);
    const row = await ownedRegular(tx, userId, id, {
      ...regularMutationSelect,
      ...Object.fromEntries(academicFields.map(field => [field, true]))
    }, student, stage);
    assertRegularEditable(row, stage);
    if (row.status_pengajuan !== 'DIAJUKAN' && !(row.status_pengajuan === 'ACC' && input.kategori === 'BERKAS' && input.aksi === 'KIRIM')) {
      throw new RegularApplicationError(409, 'REVISION_NOT_ALLOWED', `Perbaikan administratif ${stage} belum tersedia.`);
    }
    const rule = statusFields[input.kategori];
    if (row[rule.status] !== 'BELUM_OK') {
      throw new RegularApplicationError(409, 'REVISION_NOT_ALLOWED', 'Kategori ini belum terbuka untuk diperbaiki.');
    }
    if (input.aksi === 'SIMPAN') {
      const fields = input.kategori === 'BERKAS' ? topicFields : academicFields;
      const changes = takeFields(input.fields, fields);
      const before = input.kategori === 'BERKAS' ? row.versi_topik : row;
      const changed = Object.keys(changes).some(key => String(changes[key] ?? '') !== String(before[key] ?? ''));
      if (!changed) throw new RegularApplicationError(409, 'NO_REVISION', 'Tidak ada perubahan untuk disimpan.');
      const updated = await saveRegularChanges(tx, student.id, row, changes, stage);
      await auditRegularRevision(tx, userId, id, input.kategori, {
        versi_topik_id: row.versi_topik.id
      }, {
        versi_topik_id: updated.versi_topik.id,
        fields: Object.keys(changes)
      }, stage);
      return updated;
    }
    const revision = await tx.auditLog.findFirst({
      where: {
        entitas: 'Pengajuan',
        entitas_id: BigInt(id),
        aktor_user_id: userId,
        aksi: `${stage}_REVISI_` + input.kategori,
        created_at: {
          gt: row[rule.at] ?? new Date()
        }
      },
      select: {
        id: true
      }
    });
    if (!revision) throw new RegularApplicationError(409, 'REVISION_NOT_READY', 'Simpan perubahan sebelum mengirim perbaikan.');
    if (input.kategori === 'BERKAS') {
      const context = await loadRegularContext(tx, row.periode_akademik_id, row.pilihan_topik, {
        requireOpen: false
      }, stage);
      assertCompleteRegular(row, context, stage);
      const active = new Set(context.requirements.map(requirement => requirement.id));
      const rejected = row.dokumen_pengajuan.filter(doc => active.has(doc.persyaratan_pengajuan_id) && ['BELUM_OK', 'DITOLAK'].includes(doc.status_pemeriksaan));
      if (rejected.length) throw new RegularApplicationError(422, 'DOCUMENTS_REQUIRE_CORRECTION', 'Perbaiki semua dokumen terkini yang ditolak.', {
        dokumen_pengajuan_ids: rejected.map(doc => doc.id)
      });
    }
    await tx.pengajuan.update({
      where: {
        id
      },
      data: {
        [rule.status]: 'BELUM_DIPERIKSA'
      }
    });
    await tx.riwayatStatusPengajuan.create({
      data: {
        pengajuan_id: id,
        jenis_status: input.kategori,
        status_sebelum: 'BELUM_OK',
        status_sesudah: 'BELUM_DIPERIKSA',
        diubah_oleh_user_id: userId,
        catatan: `Perbaikan ${stage} dikirim oleh mahasiswa.`
      }
    });
    return {
      id,
      status_pengajuan: row.status_pengajuan,
      kategori_dikirim: input.kategori
    };
  }), input.aksi === 'KIRIM' ? [id] : []);
}
