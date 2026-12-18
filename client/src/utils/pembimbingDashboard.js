import { supervisorGuidancePath } from '../services/academicStage.js';

export const PEMBIMBING_DASHBOARD_STAGES = Object.freeze(['KP', 'ISCP', 'TA']);
export const PEMBIMBING_STAGE_NAMES = Object.freeze({ KP: 'Kerja Praktik', ISCP: 'Capstone Project', TA: 'Tugas Akhir' });

/** Status ringkas per mahasiswa; `rank` mengurutkan yang butuh tindakan Pembimbing lebih dulu. */
export const STUDENT_STATUS = Object.freeze({
  MENUNGGU_VALIDASI: { label: 'Menunggu validasi', tone: 'amber', rank: 0 },
  SIAP_ACC: { label: 'Siap di-ACC', tone: 'brand', rank: 1 },
  BELUM_MEMENUHI: { label: 'Belum memenuhi', tone: 'gray', rank: 2 },
  KONFIGURASI: { label: 'Konfigurasi belum siap', tone: 'gray', rank: 3 },
  SUDAH_ACC: { label: 'Sudah di-ACC', tone: 'green', rank: 4 },
});

const CONFIGURATION_STATUSES = new Set(['KONFIGURASI_BELUM_LENGKAP', 'KONFIGURASI_BELUM_SIAP']);

/** Sesi yang menunggu validasi menjadi prioritas, kecuali tahap sudah di-ACC. */
export function guidanceStudentStatus(completionStatus, pending) {
  if (completionStatus === 'SUDAH_ACC') return 'SUDAH_ACC';
  if (pending > 0) return 'MENUNGGU_VALIDASI';
  if (completionStatus === 'SIAP_ACC') return 'SIAP_ACC';
  return CONFIGURATION_STATUSES.has(completionStatus) ? 'KONFIGURASI' : 'BELUM_MEMENUHI';
}

export function studentInitials(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  return (words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/**
 * Menggabungkan daftar penyelesaian (syarat dan status) dengan roster (sesi menunggu validasi) satu tahap.
 * Hasil diurutkan: yang butuh tindakan lebih dulu, lalu sesi menunggu terbanyak, lalu nama.
 */
export function toGuidanceStudents(stage, completionItems = [], rosterItems = []) {
  const pendingByStudent = new Map(rosterItems.map(({ id, menunggu_validasi }) => [id, menunggu_validasi ?? 0]));
  return completionItems.map((item) => {
    const menunggu = pendingByStudent.get(item.mahasiswa.id) ?? 0;
    const { minimal, tervalidasi } = item.requirements.bimbingan;
    return {
      key: stage + ':' + item.pengajuan_id, stage, mahasiswaId: item.mahasiswa.id,
      nama: item.mahasiswa.nama_lengkap, nim: item.mahasiswa.nim,
      tervalidasi, minimal, menunggu, siapAcc: item.status === 'SIAP_ACC',
      status: guidanceStudentStatus(item.status, menunggu),
      to: `${supervisorGuidancePath(stage)}/mahasiswa/${item.mahasiswa.id}`,
    };
  }).sort((a, b) => STUDENT_STATUS[a.status].rank - STUDENT_STATUS[b.status].rank
    || b.menunggu - a.menunggu || a.nama.localeCompare(b.nama, 'id'));
}

/** Satu bentuk data per tahap; field bernilai undefined selama datanya belum tersedia. */
export function toGuidanceStage(code, { guidance, completion, roster }) {
  const siapAcc = completion?.summary?.SIAP_ACC;
  const sudahAcc = completion?.summary?.SUDAH_ACC;
  return {
    code, name: PEMBIMBING_STAGE_NAMES[code],
    menunggu: guidance?.menunggu, perbaikan: guidance?.perbaikan, siapAcc,
    memenuhi: Number.isInteger(siapAcc) && Number.isInteger(sudahAcc) ? siapAcc + sudahAcc : undefined,
    total: completion?.pagination?.total,
    students: completion && roster ? toGuidanceStudents(code, completion.items, roster.items) : [],
    ready: Boolean(completion && roster),
    queuePath: supervisorGuidancePath(code) + '/antrean',
    rosterPath: supervisorGuidancePath(code),
  };
}

/** Jumlah seluruh tahap; null bila ada tahap yang datanya belum tersedia. */
export function sumGuidanceStages(stages, field) {
  if (!stages.every((stage) => Number.isInteger(stage[field]))) return null;
  return stages.reduce((total, stage) => total + stage[field], 0);
}

export function priorityGuidanceStage(stages) {
  return stages.reduce((best, stage) => {
    const work = (stage.menunggu ?? 0) + (stage.siapAcc ?? 0);
    return work > (best?.work ?? 0) ? { ...stage, work } : best;
  }, null);
}

export function guidanceStageProgress({ memenuhi, total }) {
  if (!Number.isInteger(memenuhi) || !Number.isInteger(total) || total <= 0) return null;
  return Math.min(memenuhi / total, 1);
}
