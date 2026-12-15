import assert from 'node:assert/strict';
import test from 'node:test';
import {
  academicRevisionPayload, academicRevisionValues, changedFields, revisionDocuments, submitAdministrativeRevision,
} from '../src/utils/administrativeRevision.js';

test('perbaikan berkas membatasi pilihan pada dokumen terkini yang dapat diedit', () => {
  const proposal = { kode_jenis: 'PROPOSAL_TA', nama_jenis: 'Proposal TA', maks_ukuran_mb: 8 };
  const other = { kode_jenis: 'TRANSKRIP', nama_jenis: 'Transkrip', maks_ukuran_mb: 5 };
  const document = (jenis_dokumen, status_pemeriksaan, is_terkini) => ({
    persyaratan_pengajuan: { jenis_dokumen }, status_pemeriksaan, is_terkini,
  });
  const detail = { status_pengajuan: 'DIAJUKAN', dokumen_pengajuan: [
    document(proposal, 'OK_LENGKAP', false), document(proposal, 'BELUM_OK', true),
    document(other, 'OK_LENGKAP', true),
  ] };
  const requirements = [proposal, other].map((jenis_dokumen) => ({ jenis_dokumen }));
  const rows = revisionDocuments(detail, requirements, 'TA');
  assert.deepEqual(rows.map(({ code, maxMb, needsReplacement }) => [code, maxMb, needsReplacement]),
    [['PROPOSAL_TA', 8, true]]);
});

test('koreksi akademik menerima perubahan nyata dan mengharuskan daftar nilai D atau E', () => {
  const detail = { ipk_saat_pengajuan: 3.65, jumlah_sks_saat_pengajuan: 121, memiliki_nilai_de: false };
  const values = academicRevisionValues(detail);
  assert.deepEqual(changedFields(academicRevisionPayload(values, 'KP'), detail), {});
  assert.equal(academicRevisionPayload({ ...values, memiliki_nilai_de: true, daftar_mk_nilai_de: ' ' }, 'KP'), null);
  assert.deepEqual(changedFields(academicRevisionPayload({ ...values, jumlah_sks_saat_pengajuan: '125' }, 'KP'), detail),
    { jumlah_sks_saat_pengajuan: 125 });
});

test('ulang kirim setelah kegagalan parsial melanjutkan kategori tersisa tanpa unggah ulang', async () => {
  const progress = { uploaded: new Map(), saved: {}, sent: new Set() };
  const calls = [];
  let failAcademic = true;
  const api = {
    async uploadDocument() { calls.push('upload'); },
    async saveFields() { calls.push('academic'); },
    async send(_id, categories, onSent) {
      for (const category of categories) {
        calls.push(category);
        if (category === 'NILAI' && failAcademic) throw new Error('Gagal sementara');
        onSent(category);
      }
    },
  };
  const file = new File(['%PDF-1.4'], 'proposal.pdf', { type: 'application/pdf' });
  const options = {
    id: 12, api, progress, fileEntries: [['PROPOSAL_ISCP', file]], categories: ['BERKAS', 'NILAI'],
    fields: { BERKAS: {}, NILAI: { ipk_saat_pengajuan: 3.7 } },
  };
  await assert.rejects(submitAdministrativeRevision(options), /Gagal sementara/);
  assert.deepEqual([...progress.sent], ['BERKAS']);
  failAcademic = false;
  await submitAdministrativeRevision({ ...options, fields: { BERKAS: {}, NILAI: {} } });
  assert.deepEqual(calls, ['upload', 'academic', 'BERKAS', 'NILAI', 'NILAI']);
});
