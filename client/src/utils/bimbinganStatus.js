export const DECISION_STATUS = Object.freeze({
  VALID: 'TERVALIDASI',
  REVISI: 'PERLU_PERBAIKAN',
  DITOLAK: 'DITOLAK',
});

export const SUBMITTED_BIMBINGAN_STATUS = Object.freeze({
  ALL: '',
  MENUNGGU: 'MENUNGGU_VALIDASI',
  ...DECISION_STATUS,
});

export const BIMBINGAN_STATUS = Object.freeze({
  ...SUBMITTED_BIMBINGAN_STATUS,
  DRAFT: 'DRAFT',
});

export const BIMBINGAN_JENIS = Object.freeze({
  ALL: '',
  OFFLINE: 'OFFLINE',
  ONLINE: 'ONLINE',
});

export const BIMBINGAN_STATUS_LABEL = Object.freeze({
  [BIMBINGAN_STATUS.DRAFT]: 'Draft',
  [BIMBINGAN_STATUS.MENUNGGU]: 'Menunggu validasi',
  [BIMBINGAN_STATUS.REVISI]: 'Perlu perbaikan',
  [BIMBINGAN_STATUS.VALID]: 'Tervalidasi',
  [BIMBINGAN_STATUS.DITOLAK]: 'Ditolak',
});
