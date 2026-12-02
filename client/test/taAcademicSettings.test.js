import assert from 'node:assert/strict';
import test from 'node:test';
import { isConfiguredProposal, prepareContinuationRequirement } from '../src/components/admin-prodi/academic-settings/continuationRequirement.js';

const proposal = {
  kode_jenis: 'TA_NASKAH',
  is_aktif: true,
  kategori_dokumen: 'PENGAJUAN',
  format_diizinkan: ['pdf'],
  maks_ukuran_mb: 10,
};

test('TA proposal readiness uses the code provided by the server and validates the master', () => {
  assert.equal(isConfiguredProposal(proposal, 'TA_NASKAH'), true);
  assert.equal(isConfiguredProposal(proposal, 'PROPOSAL_TA'), false);
  assert.equal(isConfiguredProposal(proposal, null), false);
  assert.equal(isConfiguredProposal({ ...proposal, is_aktif: false }, 'TA_NASKAH'), false);
  assert.equal(isConfiguredProposal({ ...proposal, maks_ukuran_mb: 11 }, 'TA_NASKAH'), false);
  assert.equal(isConfiguredProposal({ ...proposal, format_diizinkan: ['zip'] }, 'TA_NASKAH'), false);
});

test('TA creates separate proposal rules for BARU and LANJUT and disallows proposal reuse', () => {
  const config = { stageId: 3, proposalCode: 'TA_NASKAH', documentCode: 'TA_NASKAH', isEditing: false };
  const values = {
    periode_akademik_id: '4', jenis_dokumen_id: '9', is_wajib: false,
    boleh_gunakan_dokumen_sebelumnya: true, petunjuk: '  PDF  ', urutan_tampil: '2',
  };
  for (const path of ['BARU', 'LANJUT']) {
    const result = prepareContinuationRequirement({ ...values, pilihan_topik: path }, config);
    assert.deepEqual(result, {
      is_wajib: true, boleh_gunakan_dokumen_sebelumnya: false, is_aktif: true,
      petunjuk: 'PDF', urutan_tampil: 2, periode_akademik_id: 4, tahap_akademik_id: 3,
      jenis_pengajuan: 'REGULER', pilihan_topik: path, jenis_dokumen_id: 9,
    });
  }
  const edit = prepareContinuationRequirement({ ...values, is_aktif: true }, {
    ...config, documentCode: 'TRANSKRIP', isEditing: true,
  });
  assert.deepEqual(edit, {
    is_wajib: false, boleh_gunakan_dokumen_sebelumnya: true, is_aktif: true, petunjuk: 'PDF', urutan_tampil: 2,
  });
});

