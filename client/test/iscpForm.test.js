import assert from 'node:assert/strict';
import test from 'node:test';
import { canEditApplicationDraft } from '../src/utils/iscpForm.js';
import {
  buildIscpDraftPayload,
  buildIscpUpdatePayload,
  canRefreshIscpTracking,
  selectIscpApplication,
  selectIscpPeriod,
  validateIscpDraftNumbers,
} from '../src/utils/iscpForm.js';

test('jadwal ISCP tetap terbuka sesudah draf dibuat dan periode draf dipertahankan', () => {
  const nextPeriod = { is_open: true, can_create: true, periode: { id: 2 } };
  const draftPeriod = { is_open: true, can_create: false, pengajuan_id: 3, periode: { id: 1 } };
  assert.equal(selectIscpPeriod([nextPeriod, draftPeriod]), draftPeriod);
  assert.equal(selectIscpPeriod([nextPeriod, { ...draftPeriod, is_open: false }]), nextPeriod);
  assert.equal(selectIscpPeriod(), null);
});
import { pengajuanIscpErrorMessage } from '../src/services/pengajuanIscp.js';
import { adminPengajuanIscpErrorMessage } from '../src/services/adminPengajuanIscp.js';

test('buildIscpDraftPayload membentuk payload yang valid untuk jalur LANJUT dan BARU', () => {
  const lanjutPayload = buildIscpDraftPayload(
    {
      judul_penelitian: '  Pengembangan Sistem Informasi Capstone  ',
      objek_penelitian: '  PT Telkom  ',
      lokasi_penelitian: 'Semarang',
      tema_penelitian_id: '3',
      ipk_saat_pengajuan: '3.75',
      jumlah_sks_saat_pengajuan: '115',
      memiliki_nilai_de: false,
      daftar_mk_nilai_de: '',
    },
    {
      pilihanTopik: 'LANJUT',
      periodeAkademikId: 2,
      pengajuanPrasyaratId: 10,
    }
  );

  assert.equal(lanjutPayload.pilihan_topik, 'LANJUT');
  assert.equal(lanjutPayload.periode_akademik_id, 2);
  assert.equal(lanjutPayload.pengajuan_prasyarat_id, 10);
  assert.equal(lanjutPayload.judul_penelitian, 'Pengembangan Sistem Informasi Capstone');
  assert.equal(lanjutPayload.objek_penelitian, 'PT Telkom');
  assert.equal(lanjutPayload.lokasi_penelitian, 'Semarang');
  assert.equal(lanjutPayload.ipk_saat_pengajuan, 3.75);
  assert.equal(lanjutPayload.jumlah_sks_saat_pengajuan, 115);
  assert.equal(lanjutPayload.memiliki_nilai_de, false);
  assert.equal(lanjutPayload.daftar_mk_nilai_de, null);

  const baruPayload = buildIscpDraftPayload(
    {
      judul_penelitian: 'Topik Baru',
      tema_penelitian_id: '5',
      memiliki_nilai_de: true,
      daftar_mk_nilai_de: 'Statistika (D)',
    },
    {
      pilihanTopik: 'BARU',
      periodeAkademikId: 2,
    }
  );

  assert.equal(baruPayload.pilihan_topik, 'BARU');
  assert.equal(baruPayload.tema_penelitian_id, 5);
  assert.equal(baruPayload.memiliki_nilai_de, true);
  assert.equal(baruPayload.daftar_mk_nilai_de, 'Statistika (D)');
});

test('buildIscpUpdatePayload mengupdate draf tanpa merusak tipe data', () => {
  const updated = buildIscpUpdatePayload(
    {
      judul_penelitian: 'Revisi Judul ISCP',
      objek_penelitian: '',
      lokasi_penelitian: '',
      ipk_saat_pengajuan: '',
      jumlah_sks_saat_pengajuan: '',
      memiliki_nilai_de: null,
      daftar_mk_nilai_de: '',
    },
    'LANJUT'
  );

  assert.equal(updated.judul_penelitian, 'Revisi Judul ISCP');
  assert.equal(updated.objek_penelitian, null);
  assert.equal(updated.lokasi_penelitian, null);
  assert.equal(updated.ipk_saat_pengajuan, null);
  assert.equal(updated.jumlah_sks_saat_pengajuan, null);
  assert.equal(updated.memiliki_nilai_de, null);
  assert.equal(updated.daftar_mk_nilai_de, null);
});

test('validateIscpDraftNumbers memvalidasi rentang IPK dan kebulatan SKS', () => {
  const validErrors = validateIscpDraftNumbers({
    ipk_saat_pengajuan: '3.50',
    jumlah_sks_saat_pengajuan: '120',
  });
  assert.deepEqual(validErrors, {});

  const invalidIpk = validateIscpDraftNumbers({
    ipk_saat_pengajuan: '4.5',
    jumlah_sks_saat_pengajuan: '120',
  });
  assert.ok(invalidIpk.ipk_saat_pengajuan);

  const invalidSks = validateIscpDraftNumbers({
    ipk_saat_pengajuan: '3.50',
    jumlah_sks_saat_pengajuan: '120.5',
  });
  assert.ok(invalidSks.jumlah_sks_saat_pengajuan);
});

test('selectIscpApplication memilih pengajuan periode aktif atau riwayat', () => {
  const appPeriod1 = { id: 101, periode_akademik_id: 1 };
  const appPeriod2 = { id: 102, periode_akademik_id: 2 };
  const list = [appPeriod2, appPeriod1];

  const resultCurrent = selectIscpApplication(list, 2);
  assert.equal(resultCurrent.current?.id, 102);
  assert.equal(resultCurrent.selected?.id, 102);
  assert.equal(resultCurrent.history.length, 1);
  assert.equal(resultCurrent.history[0].id, 101);

  const resultHistory = selectIscpApplication(list, 2, 101);
  assert.equal(resultHistory.selected?.id, 101);
});

test('canRefreshIscpTracking mencegah refresh saat draf atau perbaikan revisi aktif', () => {
  assert.equal(canRefreshIscpTracking(null), false);
  assert.equal(canRefreshIscpTracking({ status_pengajuan: 'DRAFT' }), false);
  assert.equal(
    canRefreshIscpTracking({
      status_pengajuan: 'DIAJUKAN',
      status_pemeriksaan_berkas: 'BELUM_OK',
    }),
    false
  );
  assert.equal(
    canRefreshIscpTracking({
      status_pengajuan: 'DIAJUKAN',
      status_pemeriksaan_akademik: 'BELUM_OK',
    }),
    false
  );
  assert.equal(
    canRefreshIscpTracking({
      status_pengajuan: 'DIAJUKAN',
      status_pemeriksaan_berkas: 'OK_LENGKAP',
      status_pemeriksaan_akademik: 'OK_LENGKAP',
    }),
    true
  );
  assert.equal(
    canRefreshIscpTracking({
      status_pengajuan: 'ACC',
      status_pemeriksaan_berkas: 'OK_LENGKAP',
      status_pemeriksaan_akademik: 'OK_LENGKAP',
    }),
    true
  );
});

test('pengajuanIscpErrorMessage memetakan kode error dengan benar', () => {
  assert.match(
    pengajuanIscpErrorMessage({ response: { data: { error: { code: 'KP_BELUM_SELESAI' } } } }),
    /belum menyelesaikan Kerja Praktik/i
  );
  assert.match(
    pengajuanIscpErrorMessage({ response: { data: { error: { code: 'APPLICATION_ALREADY_EXISTS' } } } }),
    /sudah memiliki pengajuan ISCP/i
  );
});

test('adminPengajuanIscpErrorMessage memetakan kode error admin dengan benar', () => {
  assert.match(
    adminPengajuanIscpErrorMessage({ response: { data: { error: { code: 'STALE_SNAPSHOT' } } } }),
    /telah diperbarui oleh mahasiswa atau pengguna lain/i
  );
  assert.match(
    adminPengajuanIscpErrorMessage({ response: { data: { error: { code: 'CATEGORIES_NOT_APPROVED' } } } }),
    /harus berstatus OK Lengkap sebelum ACC/i
  );
});

test('periodeOptions dapat dinormalisasi dengan aman dari berbagai bentuk payload API', () => {
  const normalize = (options) =>
    Array.isArray(options)
      ? options
      : Array.isArray(options?.data)
      ? options.data
      : Array.isArray(options?.items)
      ? options.items
      : [];

  assert.deepEqual(normalize(null), []);
  assert.deepEqual(normalize(undefined), []);
  assert.deepEqual(normalize({}), []);
  assert.deepEqual(normalize({ data: [{ id: 1, tahun_ajaran: '2026/2027', semester: 'Gasal' }] }), [
    { id: 1, tahun_ajaran: '2026/2027', semester: 'Gasal' },
  ]);
  assert.deepEqual(normalize([{ id: 2, tahun_ajaran: '2026/2027', semester: 'Genap' }]), [
    { id: 2, tahun_ajaran: '2026/2027', semester: 'Genap' },
  ]);
});

test('ISCP locks new and saved drafts until the prerequisite is met', () => {
  const period = { is_open: true, can_create_jalur: { BARU: true, LANJUT: false } };
  const options = { period, hasPrerequisite: false, path: 'BARU' };
  const draft = { status_pengajuan: 'DRAFT' };
  assert.equal(canEditApplicationDraft(options), false);
  assert.equal(canEditApplicationDraft({ ...options, application: draft }), false);
  assert.equal(canEditApplicationDraft({ ...options, hasPrerequisite: true }), true);
  assert.equal(canEditApplicationDraft({ ...options, hasPrerequisite: true, path: 'LANJUT' }), false);
  assert.equal(canEditApplicationDraft({
    ...options, hasPrerequisite: true, application: draft, period: { is_open: false },
  }), false);
  assert.equal(canEditApplicationDraft({
    ...options, hasPrerequisite: true, application: draft,
    period: { is_open: true, can_create_jalur: { BARU: false } },
  }), true);
});
