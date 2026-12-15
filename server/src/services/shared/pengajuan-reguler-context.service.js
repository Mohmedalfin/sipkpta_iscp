import { continuationPolicy, continuationScope } from '../continuation-policy.service.js';
import { regularDraftAttempts, regularAttemptSelect } from './regular-draft-attempts.js';
import { findCompletedApplication, readStageReadiness } from './penyelesaian-readiness-core.service.js';
import { REGULAR_PATHS, RegularApplicationError, regularRequirements, regularProposal } from './pengajuan-reguler-rules.service.js';
import { ACTIVE_EXTENSION_SCOPE, EXTENSION_APPLICATION } from './perpanjangan-rules.service.js';
import { approvedExtensionScope } from './academic-execution.service.js';
const scheduleSelect = {
  id: true,
  tahap_akademik_id: true,
  periode_akademik_id: true,
  is_aktif: true,
  tanggal_buka: true,
  tanggal_tutup: true,
  tahap_akademik: {
    select: {
      is_aktif: true
    }
  },
  periode_akademik: {
    select: {
      id: true,
      tahun_ajaran: true,
      semester: true,
      status_periode: true
    }
  }
};
function scheduleReason(schedule, now) {
  if (!schedule?.is_aktif || !schedule.tahap_akademik.is_aktif || schedule.periode_akademik.status_periode !== 'AKTIF') return 'PERIODE_TIDAK_VALID';
  if (now < schedule.tanggal_buka) return 'JADWAL_BELUM_DIBUKA';
  if (now > schedule.tanggal_tutup) return 'JADWAL_DITUTUP';
  return null;
}
const scheduleScope = stage => ({
  tahap_akademik: {
    kode_tahap: stage
  },
  jenis_proses: 'PENGAJUAN_REGULER'
});
export async function loadRegularContext(db, periodId, path, {
  requireOpen = true
} = {}, stage = 'ISCP') {
  const schedule = await db.jadwalProses.findFirst({
    where: {
      ...scheduleScope(stage),
      periode_akademik_id: periodId
    },
    select: scheduleSelect
  });
  if (requireOpen) {
    const reason = scheduleReason(schedule, new Date());
    if (reason) throw new RegularApplicationError(409, reason, `Jadwal pengajuan ${stage} pada periode ini belum tersedia atau tutup.`);
  } else if (!schedule) {
    throw new RegularApplicationError(409, 'PERIODE_TIDAK_VALID', `Jadwal pengajuan ${stage} tidak tersedia.`);
  }
  const requirements = await regularRequirements(db, periodId, schedule.tahap_akademik_id, [path]);
  const proposal = regularProposal(requirements, stage);
  if (!proposal) {
    throw new RegularApplicationError(409, `KONFIGURASI_${stage}_BELUM_SIAP`, `Proposal wajib ${stage} belum dikonfigurasi.`);
  }
  return {
    stageId: schedule.tahap_akademik_id,
    requirements,
    proposal
  };
}
export async function assertRegularPrerequisite(db, userId, studentId, requestedId, stage = 'ISCP') {
  const sourceStage = continuationPolicy(stage).prerequisiteStage;
  if (requestedId === null) {
    throw new RegularApplicationError(409, `BUKTI_${sourceStage}_TIDAK_KONSISTEN`, `Referensi ${sourceStage} prasyarat pengajuan tidak tersedia.`);
  }
  const actor = {
    id: userId,
    role: 'MAHASISWA'
  };
  const id = requestedId ?? (await findCompletedApplication(db, actor, sourceStage))?.id;
  const [row] = id ? await readStageReadiness(db, actor, [id], sourceStage) : [];
  if (row?.status !== 'SUDAH_ACC') {
    if (requestedId && !row) throw new RegularApplicationError(404, `${sourceStage}_PRASYARAT_TIDAK_DITEMUKAN`, `Pengajuan ${sourceStage} prasyarat tidak ditemukan.`);
    throw new RegularApplicationError(409, row?.reason === 'DATA_PENYELESAIAN_TIDAK_KONSISTEN' ? `BUKTI_${sourceStage}_TIDAK_KONSISTEN` : `${continuationPolicy(stage).prerequisiteStage}_BELUM_SELESAI`, `Bukti penyelesaian ${sourceStage} belum sah.`);
  }
  const source = await db.pengajuan.findFirst({
    where: {
      id,
      mahasiswa_id: studentId,
      tahap_akademik: {
        kode_tahap: sourceStage
      }
    },
    select: {
      id: true,
      topik_penelitian_id: true,
      status_pemeriksaan_berkas: true,
      topik_penelitian: {
        select: {
          mahasiswa_id: true,
          tema_penelitian_id: true
        }
      },
      versi_topik: {
        select: {
          topik_penelitian_id: true,
          judul_penelitian: true,
          objek_penelitian: true,
          lokasi_penelitian: true
        }
      }
    }
  });
  if (!source) throw new RegularApplicationError(404, `${sourceStage}_PRASYARAT_TIDAK_DITEMUKAN`, `Pengajuan ${sourceStage} prasyarat tidak ditemukan.`);
  return source;
}
export async function getRegularEligibilityDetails(db, actor, base, stage = 'ISCP') {
  const student = await db.mahasiswa.findUnique({
    where: {
      user_id: actor.id
    },
    select: {
      id: true,
      status_data: true
    }
  });
  const sourceId = base.prasyarat?.pengajuan_id ?? base.pengajuan_iscp_id ?? null;
  const source = sourceId && student ? await db.pengajuan.findFirst({
    where: {
      id: sourceId,
      mahasiswa_id: student.id
    },
    select: {
      topik_penelitian_id: true,
      topik_penelitian: {
        select: {
          mahasiswa_id: true,
          tema_penelitian_id: true
        }
      },
      versi_topik: {
        select: {
          topik_penelitian_id: true,
          judul_penelitian: true,
          objek_penelitian: true,
          lokasi_penelitian: true
        }
      }
    }
  }) : null;
  const prefill = source?.topik_penelitian?.mahasiswa_id === student?.id && source?.versi_topik?.topik_penelitian_id === source?.topik_penelitian_id && source?.versi_topik?.judul_penelitian ? {
    tema_penelitian_id: source.topik_penelitian.tema_penelitian_id,
    judul_penelitian: source.versi_topik.judul_penelitian,
    objek_penelitian: source.versi_topik.objek_penelitian,
    lokasi_penelitian: source.versi_topik.lokasi_penelitian
  } : null;
  const schedules = await db.jadwalProses.findMany({
    where: scheduleScope(stage),
    orderBy: [{
      tanggal_buka: 'desc'
    }, {
      id: 'desc'
    }],
    select: scheduleSelect
  });
  const stageId = schedules[0]?.tahap_akademik_id;
  const rules = stageId ? await db.persyaratanPengajuan.findMany({
    where: {
      tahap_akademik_id: stageId,
      periode_akademik_id: {
        in: schedules.map(row => row.periode_akademik_id)
      },
      jenis_pengajuan: 'REGULER',
      pilihan_topik: {
        in: REGULAR_PATHS
      },
      is_aktif: true,
      jenis_dokumen: {
        is_aktif: true,
        kategori_dokumen: 'PENGAJUAN'
      }
    },
    include: {
      jenis_dokumen: true
    }
  }) : [];
  const applications = student ? await db.pengajuan.findMany({
    where: {
      mahasiswa_id: student.id, tahap_akademik: { kode_tahap: stage },
      OR: [continuationScope(stage), ACTIVE_EXTENSION_SCOPE]
    },
    select: {
      ...regularAttemptSelect,
      diajukan_at: true,
      diputuskan_oleh_user_id: true,
    }, orderBy: { id: 'asc' },
  }) : [];
  const byPeriod = (rows) => new Map(rows.map((row) => [row.periode_akademik_id, row]));
  const regular = new Map();
  for (const row of applications) {
    if (row.jenis_pengajuan !== 'REGULER') continue;
    const periodRows = regular.get(row.periode_akademik_id) ?? [];
    periodRows.push(row);
    regular.set(row.periode_akademik_id, periodRows);
  }
  const extensions = byPeriod(applications.filter((row) => row.jenis_pengajuan === EXTENSION_APPLICATION));
  const now = new Date();
  const options = schedules.map(schedule => {
    const id = schedule.periode_akademik_id;
    const { active, latestRejected, reason: attemptReason } = regularDraftAttempts(regular.get(id) ?? []);
    const extension = extensions.get(id);
    const approved = extension?.status_pengajuan === approvedExtensionScope.status_pengajuan &&
      extension.diajukan_at && extension.diputuskan_at && extension.diputuskan_oleh_user_id;
    const blockedSchedule = scheduleReason(schedule, now);
    const paths = Object.fromEntries(REGULAR_PATHS.map(path => [path, Boolean(regularProposal(rules.filter(row => row.periode_akademik_id === id && row.pilihan_topik === path), stage))]));
    const reason = blockedSchedule ?? (extension ? 'PENGAJUAN_AKTIF_SUDAH_ADA' : attemptReason) ?? (student?.status_data !== 'AKTIF' || !base[continuationPolicy(stage).prerequisiteFlag] ? `${continuationPolicy(stage).prerequisiteStage}_BELUM_SELESAI` : null) ?? (!Object.values(paths).some(Boolean) ? `KONFIGURASI_${stage}_BELUM_SIAP` : null) ?? (!prefill && !paths.BARU ? 'KP_TOPIC_UNAVAILABLE' : null);
    return {
      periode: schedule.periode_akademik,
      tanggal_buka: schedule.tanggal_buka,
      tanggal_tutup: schedule.tanggal_tutup,
      reason_code: reason,
      konfigurasi_jalur: paths,
      is_open: blockedSchedule === null,
      pengajuan_id: active?.id ?? (approved ? extension.id : latestRejected?.id ?? null),
      penolakan_terakhir: latestRejected ?? null,
      ...(extension && { perpanjangan: { id: extension.id, status_pengajuan: extension.status_pengajuan } }),
      can_create: reason === null,
      can_create_jalur: {
        BARU: !reason && paths.BARU,
        LANJUT: !reason && paths.LANJUT && Boolean(prefill)
      }
    };
  });
  const tema_penelitian = await db.temaPenelitian.findMany({
    where: {
      is_aktif: true
    },
    orderBy: {
      nama_tema: 'asc'
    },
    select: {
      id: true,
      nama_tema: true
    }
  });
  const formattedRequirements = rules.map(({
    id: ruleId,
    is_wajib,
    boleh_gunakan_dokumen_sebelumnya,
    petunjuk,
    urutan_tampil,
    pilihan_topik,
    periode_akademik_id,
    jenis_dokumen
  }) => ({
    id: ruleId,
    is_wajib,
    boleh_gunakan_dokumen_sebelumnya,
    petunjuk,
    urutan_tampil,
    pilihan_topik,
    periode_akademik_id,
    jenis_dokumen: {
      id: jenis_dokumen.id,
      kode_jenis: jenis_dokumen.kode_jenis,
      nama_jenis: jenis_dokumen.nama_jenis,
      format_diizinkan: jenis_dokumen.format_diizinkan,
      maks_ukuran_mb: jenis_dokumen.maks_ukuran_mb
    }
  }));
  return {
    can_create: options.some(row => row.can_create),
    [continuationPolicy(stage).eligibilitySourceKey]: sourceId,
    prefill_lanjut: prefill,
    [continuationPolicy(stage).eligibilityPeriodsKey]: options,
    tema_penelitian,
    persyaratan: formattedRequirements
  };
}
