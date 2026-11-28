import { continuationScope } from '../continuation-policy.service.js';
import { createHash } from 'node:crypto';
import { resolveAdminApplicationProdi } from '../admin-pengajuan-kp.service.js';
import { readPrivateDocument } from '../data-diri.service.js';
import { assertRegularPrivateStorage } from './pengajuan-reguler-documents.service.js';
import { RegularApplicationError, regularProposal, regularRequirements } from './pengajuan-reguler-rules.service.js';
import { regularTopicSelect } from './pengajuan-reguler-core.service.js';
export const REGULAR_ADMIN_STATUSES = ['DIAJUKAN', 'ACC', 'TIDAK_ACC'];
export const REGULAR_ADMIN_QUEUE_FILTERS = ['DIAJUKAN', 'BELUM_OK', 'SIAP_ACC', 'ACC'];
const submitted = stage => ({
  ...continuationScope(stage),
  status_pengajuan: {
    in: REGULAR_ADMIN_STATUSES
  }
});
const queueConditions = {
  DIAJUKAN: {
    status_pengajuan: 'DIAJUKAN',
    OR: [{
      status_pemeriksaan_berkas: 'BELUM_DIPERIKSA'
    }, {
      status_pemeriksaan_akademik: 'BELUM_DIPERIKSA'
    }]
  },
  BELUM_OK: {
    status_pengajuan: 'DIAJUKAN',
    OR: [{
      status_pemeriksaan_berkas: 'BELUM_OK'
    }, {
      status_pemeriksaan_akademik: 'BELUM_OK'
    }]
  },
  SIAP_ACC: {
    status_pengajuan: 'DIAJUKAN',
    status_pemeriksaan_berkas: 'OK_LENGKAP',
    status_pemeriksaan_akademik: 'OK_LENGKAP'
  },
  ACC: {
    status_pengajuan: 'ACC'
  }
};
const period = {
  select: {
    id: true,
    tahun_ajaran: true,
    semester: true
  }
};
const listSelect = {
  id: true,
  nomor_pengajuan: true,
  pilihan_topik: true,
  diajukan_at: true,
  status_pengajuan: true,
  status_pemeriksaan_berkas: true,
  status_pemeriksaan_akademik: true,
  mahasiswa: {
    select: {
      nim: true,
      nama_lengkap: true
    }
  },
  periode_akademik: period,
  versi_topik: {
    select: {
      judul_penelitian: true
    }
  }
};
const detailSelect = {
  ...listSelect,
  tahap_akademik_id: true,
  periode_akademik_id: true,
  mahasiswa_id: true,
  pengajuan_prasyarat_id: true,
  status_pengerjaan: true,
  versi_topik: {
    select: regularTopicSelect
  },
  ipk_saat_pengajuan: true,
  jumlah_sks_saat_pengajuan: true,
  memiliki_nilai_de: true,
  daftar_mk_nilai_de: true,
  catatan_pemeriksaan_berkas: true,
  diperiksa_berkas_oleh_user_id: true,
  diperiksa_berkas_at: true,
  catatan_pemeriksaan_akademik: true,
  akademik_diperiksa_oleh_user_id: true,
  akademik_diperiksa_at: true,
  catatan_keputusan: true,
  diputuskan_oleh_user_id: true,
  diputuskan_at: true,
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
  mahasiswa: {
    select: {
      ...listSelect.mahasiswa.select,
      id: true,
      user_id: true,
      program_studi_id: true,
      verifikasi_data_diri: {
        select: {
          status_verifikasi: true,
          diverifikasi_at: true
        }
      }
    }
  },
  prasyarat: {
    select: {
      id: true,
      mahasiswa_id: true,
      nomor_pengajuan: true,
      status_pengerjaan: true,
      tahap_akademik: {
        select: {
          kode_tahap: true
        }
      },
      periode_akademik: period,
      penyelesaian_tahap: {
        select: {
          id: true,
          disetujui_at: true
        }
      }
    }
  },
  dokumen_pengajuan: {
    where: {
      is_terkini: true
    },
    orderBy: {
      id: 'asc'
    },
    select: {
      id: true,
      is_terkini: true,
      persyaratan_pengajuan_id: true,
      nomor_versi: true,
      sumber_dokumen: true,
      sumber_dokumen_pengajuan_id: true,
      status_pemeriksaan: true,
      catatan_pemeriksaan: true,
      diperiksa_oleh_user_id: true,
      diperiksa_at: true,
      dokumen: {
        select: {
          nama_file_asli: true,
          mime_type: true,
          ukuran_bytes: true,
          checksum_sha256: true
        }
      }
    }
  }
};
export async function listAdminRegular(db, query, stage = 'ISCP') {
  const prodi = await resolveAdminApplicationProdi(db);
  const scope = {
    ...submitted(stage),
    mahasiswa: {
      program_studi_id: prodi
    }
  };
  const where = {
    ...scope,
    ...(query.antrean ? {
      AND: [queueConditions[query.antrean]]
    } : {}),
    ...(query.periode ? {
      periode_akademik_id: query.periode
    } : {}),
    ...(query.jalur ? {
      pilihan_topik: query.jalur
    } : {}),
    ...(query.status_pengajuan ? {
      status_pengajuan: query.status_pengajuan
    } : {}),
    ...(query.status_berkas ? {
      status_pemeriksaan_berkas: query.status_berkas
    } : {}),
    ...(query.status_nilai ? {
      status_pemeriksaan_akademik: query.status_nilai
    } : {}),
    ...(query.search ? {
      OR: [{
        mahasiswa: {
          nim: {
            contains: query.search
          }
        }
      }, {
        mahasiswa: {
          nama_lengkap: {
            contains: query.search,
            mode: 'insensitive'
          }
        }
      }, {
        nomor_pengajuan: {
          contains: query.search,
          mode: 'insensitive'
        }
      }]
    } : {})
  };
  const [items, total, groups] = await Promise.all([db.pengajuan.findMany({
    where,
    select: listSelect,
    orderBy: [{
      diajukan_at: 'desc'
    }, {
      id: 'desc'
    }],
    skip: (query.page - 1) * query.limit,
    take: query.limit
  }), db.pengajuan.count({
    where
  }), db.pengajuan.groupBy({
    by: ['status_pengajuan', 'status_pemeriksaan_berkas', 'status_pemeriksaan_akademik'],
    where: scope,
    _count: {
      _all: true
    }
  })]);
  const summary = {
    perluDiperiksa: 0,
    perluPerbaikan: 0,
    siapPutusan: 0,
    sudahAcc: 0
  };
  for (const group of groups) {
    const count = group._count._all;
    if (group.status_pengajuan === 'ACC') summary.sudahAcc += count;
    if (group.status_pengajuan !== 'DIAJUKAN') continue;
    const statuses = [group.status_pemeriksaan_berkas, group.status_pemeriksaan_akademik];
    if (statuses.includes('BELUM_DIPERIKSA')) summary.perluDiperiksa += count;
    if (statuses.includes('BELUM_OK')) summary.perluPerbaikan += count;
    if (statuses.every(status => status === 'OK_LENGKAP')) summary.siapPutusan += count;
  }
  return {
    items,
    summary,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      total_pages: Math.ceil(total / query.limit)
    }
  };
}
async function scopedIscp(db, id, select, stage = 'ISCP') {
  const prodi = await resolveAdminApplicationProdi(db);
  const item = await db.pengajuan.findFirst({
    where: {
      ...submitted(stage),
      id,
      mahasiswa: {
        program_studi_id: prodi
      }
    },
    select
  });
  if (!item) throw new RegularApplicationError(404, 'APPLICATION_NOT_FOUND', `Pengajuan ${stage} tidak ditemukan.`);
  return item;
}
export async function loadAdminRegular(db, id, stage = 'ISCP') {
  const item = await scopedIscp(db, id, detailSelect, stage);
  const requirements = await regularRequirements(db, item.periode_akademik_id, item.tahap_akademik_id, [item.pilihan_topik]);
  const proposal = regularProposal(requirements, stage);
  const proposalDoc = item.dokumen_pengajuan.find(doc => doc.persyaratan_pengajuan_id === proposal?.id);
  return {
    item,
    requirements,
    proposal,
    proposalDoc
  };
}
export function adminRegularSnapshot({
  item,
  requirements,
  proposal
}) {
  // Reviewer activity is deliberately excluded from the administrative snapshot.
  const {
    dokumen_pengajuan: docs,
    ...application
  } = item;
  const data = {
    application,
    docs: docs.map(({
      dokumen,
      ...doc
    }) => [doc, dokumen.checksum_sha256]),
    requirements: requirements.map(rule => [rule.id, rule.is_wajib, rule.boleh_gunakan_dokumen_sebelumnya, rule.jenis_dokumen.kode_jenis, rule.jenis_dokumen.format_diizinkan, rule.jenis_dokumen.maks_ukuran_mb]),
    proposal: proposal?.id ?? null
  };
  return createHash('sha256').update(JSON.stringify(data)).digest('hex');
}
async function currentReviewStatus(db, item, proposalDoc) {
  const scope = {
    pengajuan_id: item.id,
    jenis_penugasan: 'REVIEWER',
    status_penugasan: 'AKTIF'
  };
  if (!proposalDoc || !item.versi_topik) {
    const total = await db.penugasanDosen.count({
      where: scope
    });
    return {
      total,
      layak: 0,
      tidak_layak: 0,
      belum_diperiksa: total
    };
  }
  const assignments = await db.penugasanDosen.findMany({
    where: scope,
    select: {
      review_proposal: {
        select: {
          riwayat_review: {
            where: {
              dokumen_pengajuan_id: proposalDoc.id,
              versi_topik_id: item.versi_topik.id
            },
            take: 1,
            orderBy: {
              putaran_ke: 'desc'
            },
            select: {
              hasil_review: true
            }
          }
        }
      }
    }
  });
  const counts = {
    total: assignments.length,
    layak: 0,
    tidak_layak: 0,
    belum_diperiksa: 0
  };
  for (const assignment of assignments) {
    const result = assignment.review_proposal?.riwayat_review[0]?.hasil_review;
    if (result === 'LAYAK') counts.layak += 1;else if (result === 'TIDAK_LAYAK') counts.tidak_layak += 1;else counts.belum_diperiksa += 1;
  }
  return counts;
}
export async function detailAdminRegular(db, id, stage = 'ISCP') {
  const context = await loadAdminRegular(db, id, stage);
  const {
    item,
    requirements,
    proposalDoc
  } = context;
  const [review_status, history] = await Promise.all([currentReviewStatus(db, item, proposalDoc), db.riwayatStatusPengajuan.findMany({
    where: {
      pengajuan_id: id
    },
    orderBy: [{
      created_at: 'desc'
    }, {
      id: 'desc'
    }]
  })]);
  const {
    mahasiswa: {
      user_id,
      ...student
    },
    prasyarat,
    penugasan_dosen,
    ...fields
  } = item;
  const documents = item.dokumen_pengajuan.map(({
    dokumen: {
      checksum_sha256,
      ukuran_bytes,
      ...file
    },
    ...doc
  }) => ({
    ...doc,
    dokumen: {
      ...file,
      ukuran_bytes: Number(ukuran_bytes)
    }
  }));
  const source = prasyarat?.mahasiswa_id === student.id && prasyarat.tahap_akademik.kode_tahap === (stage === 'TA' ? 'ISCP' : 'KP') ? {
    id: prasyarat.id,
    nomor_pengajuan: prasyarat.nomor_pengajuan,
    periode_akademik: prasyarat.periode_akademik,
    status_pengerjaan: prasyarat.status_pengerjaan,
    penyelesaian: prasyarat.penyelesaian_tahap
  } : null;
  return {
    ...fields,
    mahasiswa: student,
    prasyarat: source,
    is_locked: Boolean(penugasan_dosen.length || ['SELESAI', 'DITUTUP'].includes(item.status_pengerjaan) || item.status_pengajuan === 'TIDAK_ACC'),
    ipk_saat_pengajuan: item.ipk_saat_pengajuan === null ? null : Number(item.ipk_saat_pengajuan),
    snapshot: adminRegularSnapshot(context),
    dokumen_pengajuan: documents,
    review_status,
    proposal_terkini: documents.find(doc => doc.id === proposalDoc?.id) ?? null,
    requirements: requirements.map(({
      id: ruleId,
      is_wajib,
      petunjuk,
      boleh_gunakan_dokumen_sebelumnya,
      jenis_dokumen
    }) => ({
      id: ruleId,
      is_wajib,
      petunjuk,
      boleh_gunakan_dokumen_sebelumnya,
      jenis_dokumen: {
        kode_jenis: jenis_dokumen.kode_jenis,
        nama_jenis: jenis_dokumen.nama_jenis
      }
    })),
    riwayat_status: history.map(entry => ({
      ...entry,
      id: String(entry.id)
    }))
  };
}
export async function downloadAdminRegular(db, id, documentId, stage = 'ISCP') {
  const application = await scopedIscp(db, id, {
    id: true,
    tahap_akademik_id: true,
    periode_akademik_id: true,
    pilihan_topik: true
  }, stage);
  const link = await db.dokumenPengajuan.findFirst({
    where: {
      id: documentId,
      pengajuan_id: id,
      persyaratan_pengajuan: {
        tahap_akademik_id: application.tahap_akademik_id,
        periode_akademik_id: application.periode_akademik_id,
        jenis_pengajuan: 'REGULER',
        pilihan_topik: application.pilihan_topik
      },
      dokumen: {
        mime_type: 'application/pdf'
      }
    },
    select: {
      dokumen: {
        select: {
          storage_key: true,
          nama_file_asli: true
        }
      }
    }
  });
  if (!link) throw new RegularApplicationError(404, 'DOCUMENT_NOT_FOUND', `Dokumen ${stage} tidak ditemukan.`);
  await assertRegularPrivateStorage();
  return {
    bytes: await readPrivateDocument(link.dokumen.storage_key),
    filename: link.dokumen.nama_file_asli
  };
}
