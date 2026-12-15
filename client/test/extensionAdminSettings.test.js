import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';
import {
  EXTENSION_APPLICATION,
  extensionLaneReadiness,
  isExtensionDocument,
  isOtherStageProposal,
  parseExtensionLimit,
  prepareContinuationRequirement,
  proposalCodeFor,
} from '../src/components/admin-prodi/academic-settings/continuationRequirement.js';

const { default: ReadinessCards } = loadBundled('client/test/entries/extensionReadinessEntry.jsx');

const type = (code, overrides = {}) => ({
  kode_jenis: code, is_aktif: true, kategori_dokumen: 'PENGAJUAN', format_diizinkan: ['pdf'], maks_ukuran_mb: 10, ...overrides,
});
const rule = (code, choice, overrides = {}) => ({
  pilihan_topik: choice, is_aktif: true, is_wajib: true, jenis_dokumen: type(code), ...overrides,
});
const base = { proposalCode: 'PROPOSAL_ISCP', limit: 2, hasActivePeriod: true };

test('kode proposal per tahap mengikuti aturan server', () => {
  assert.equal(proposalCodeFor('KP'), 'PROPOSAL_KP');
  assert.equal(proposalCodeFor('ISCP'), 'PROPOSAL_ISCP');
  assert.equal(proposalCodeFor('TA', { kode_proposal: 'TA_NASKAH' }), 'TA_NASKAH');
  assert.equal(proposalCodeFor('TA'), undefined);
});

test('dokumen perpanjangan harus menerima PDF dan berbatas minimal 1 MB', () => {
  assert.equal(isExtensionDocument(type('X')), true);
  assert.equal(isExtensionDocument(type('X', { format_diizinkan: ['PDF', 'docx'] })), true);
  assert.equal(isExtensionDocument(type('X', { format_diizinkan: ['docx'] })), false);
  assert.equal(isExtensionDocument(type('X', { maks_ukuran_mb: 0 })), false);
  assert.equal(isExtensionDocument(type('X', { maks_ukuran_mb: null })), false);
});

test('batas perpanjangan: kosong = belum ditetapkan, 0 = nonaktif, selain itu bilangan bulat 0-32767', () => {
  assert.deepEqual(parseExtensionLimit(''), { valid: true, value: null });
  assert.deepEqual(parseExtensionLimit('  '), { valid: true, value: null });
  assert.deepEqual(parseExtensionLimit('0'), { valid: true, value: 0 });
  assert.deepEqual(parseExtensionLimit('2'), { valid: true, value: 2 });
  for (const bad of ['-1', '1.5', 'abc', '32768']) assert.equal(parseExtensionLimit(bad).valid, false, bad);
});

test('payload persyaratan perpanjangan memakai jenis_pengajuan PERPANJANGAN dan menjaga aturan proposal', () => {
  const config = { stageId: 2, proposalCode: 'PROPOSAL_ISCP', documentCode: 'PROPOSAL_ISCP', isEditing: false, jenisPengajuan: EXTENSION_APPLICATION };
  const values = {
    periode_akademik_id: '4', jenis_dokumen_id: '9', pilihan_topik: 'BARU', is_wajib: false,
    boleh_gunakan_dokumen_sebelumnya: true, petunjuk: ' ', urutan_tampil: '1',
  };
  assert.deepEqual(prepareContinuationRequirement(values, config), {
    is_wajib: true, boleh_gunakan_dokumen_sebelumnya: false, is_aktif: true, petunjuk: null, urutan_tampil: 1,
    periode_akademik_id: 4, tahap_akademik_id: 2, jenis_pengajuan: 'PERPANJANGAN', pilihan_topik: 'BARU', jenis_dokumen_id: 9,
  });
  assert.equal(prepareContinuationRequirement(values, { ...config, jenisPengajuan: undefined }).jenis_pengajuan, 'REGULER');
});

test('kesiapan jalur LANJUT tidak membutuhkan proposal, jalur BARU membutuhkannya', () => {
  const rows = [rule('SURAT', 'LANJUT'), rule('SURAT', 'BARU')];
  assert.equal(extensionLaneReadiness({ ...base, rows, choice: 'LANJUT' }).ready, true);
  const baru = extensionLaneReadiness({ ...base, rows, choice: 'BARU' });
  assert.equal(baru.ready, false);
  assert.deepEqual(baru.checks.filter((check) => !check.ok).map((check) => check.label), ['Proposal PROPOSAL_ISCP (PDF, wajib) aktif']);
  const withProposal = [...rows, rule('PROPOSAL_ISCP', 'BARU')];
  assert.equal(extensionLaneReadiness({ ...base, rows: withProposal, choice: 'BARU' }).ready, true);
});

test('kesiapan gagal tanpa periode aktif, batas kosong/0, atau dokumen aktif', () => {
  const rows = [rule('SURAT', 'LANJUT')];
  const ready = (overrides) => extensionLaneReadiness({ ...base, rows, choice: 'LANJUT', ...overrides }).ready;
  assert.equal(ready({}), true);
  assert.equal(ready({ hasActivePeriod: false }), false);
  assert.equal(ready({ limit: null }), false);
  assert.equal(ready({ limit: undefined }), false);
  assert.equal(ready({ limit: 0 }), false);
  assert.equal(ready({ rows: [rule('SURAT', 'LANJUT', { is_aktif: false })] }), false);
  assert.equal(ready({ rows: [{ ...rule('SURAT', 'LANJUT'), jenis_dokumen: type('SURAT', { is_aktif: false }) }] }), false);
  assert.equal(ready({ rows: [rule('SURAT', 'BARU')] }), false);
});

test('kartu kesiapan menampilkan status tiap jalur dan peringatan bila belum siap', () => {
  const rows = [rule('SURAT', 'LANJUT')];
  const lanes = {
    LANJUT: extensionLaneReadiness({ ...base, rows, choice: 'LANJUT' }),
    BARU: extensionLaneReadiness({ ...base, rows, choice: 'BARU' }),
  };
  const html = renderToStaticMarkup(createElement(ReadinessCards, { lanes, stageCode: 'ISCP', loading: false }));
  assert.match(html, /Jalur Lanjut/);
  assert.match(html, /Siap menerima pengajuan/);
  assert.match(html, /Belum siap/);
  assert.match(html, /Mahasiswa belum dapat mengirim perpanjangan ISCP pada jalur ini/);
  const loading = renderToStaticMarkup(createElement(ReadinessCards, { lanes, stageCode: 'ISCP', loading: true }));
  assert.match(loading, /Memeriksa/);
  assert.doesNotMatch(loading, /belum dapat mengirim/);
});

test('proposal tahap lain tidak ditawarkan sebagai persyaratan perpanjangan', () => {
  const stages = [{ kode_tahap: 'KP' }, { kode_tahap: 'ISCP' }, { kode_tahap: 'TA', kode_proposal: 'TA_NASKAH' }];
  const other = (code, own) => isOtherStageProposal(type(code), stages, own);
  assert.equal(other('PROPOSAL_KP', 'PROPOSAL_ISCP'), true);
  assert.equal(other('TA_NASKAH', 'PROPOSAL_ISCP'), true);
  assert.equal(other('PROPOSAL_ISCP', 'PROPOSAL_ISCP'), false);
  assert.equal(other('SURAT', 'PROPOSAL_ISCP'), false);
});
