import assert from 'node:assert/strict';
import test from 'node:test';
import { hasCurrentProposalRejection } from '../src/utils/iscpForm.js';
import { BIMBINGAN_QUERY, isRealtimeQuery, shouldSyncOnInitialRealtimeConnection,
  STUDENT_DASHBOARD_QUERY } from '../src/services/realtimeQueries.js';
import { applicationRow, awaitingSupervisorAssignment, dashboardGuidanceSessions, dashboardNextSteps, dashboardSchedule, dashboardStep, nextDashboardAction, recentDashboardActivity,
  resolveDashboardStage, selectDashboardDisposition } from '../src/utils/studentDashboard.js';

test('progres KPI mempertahankan nol dan tidak menebak target ketika aturan belum tersedia', () => {
  assert.deepEqual(dashboardGuidanceSessions({ jumlah: { tervalidasi: 0 } }, null), { count: 0, target: null });
  assert.deepEqual(dashboardGuidanceSessions(null, { requirements: { bimbingan: { tervalidasi: 3, minimal: 8 } } }),
    { count: 3, target: 8 });
});

test('checklist hero membedakan sesi, revisi, dan keputusan penyelesaian', () => {
  const steps = dashboardNextSteps({ kind: 'guidance' }, {
    guidance: { id: 12 }, progress: { jumlah: { tervalidasi: 8, perlu_perbaikan: 1 }, minimal_bimbingan: 8 },
    proof: { status: 'SIAP_ACC' },
  });
  assert.deepEqual(steps.map((step) => step.id), ['sessions', 'revision', 'completion']);
  assert.equal(steps[0].done, true);
  assert.equal(steps[2].done, false);
  assert.equal(steps[2].label, 'Menunggu ACC Pembimbing');
  assert.deepEqual(dashboardNextSteps({ kind: 'identity', title: 'Lengkapi dokumen' }),
    [{ id: 'action', label: 'Lengkapi dokumen' }]);
});

test('dokumen KP yang belum lengkap mendapat tindakan utama; yang sudah dikirim mendapat status verifikasi', () => {
  const base = { stage: 'KP', schedule: { status: 'upcoming' } };
  const missing = nextDashboardAction({ ...base, identity: { kelengkapan: { lengkap: false } } });
  const waiting = nextDashboardAction({ ...base,
    identity: { kelengkapan: { lengkap: true, sudah_diverifikasi: false } } });
  assert.equal(missing.label, 'Lengkapi dokumen');
  assert.equal(missing.to, '/mahasiswa/dokumen');
  assert.equal(waiting.title, 'Dokumen data diri menunggu verifikasi');
  assert.equal(waiting.secondary, true);
});

test('pengajuan menunggu pemeriksaan sampai ada perbaikan yang dapat dilakukan', () => {
  const application = { status_pengajuan: 'DIAJUKAN' };
  const base = { stage: 'ISCP', application, schedule: { status: 'closed' } };
  assert.equal(nextDashboardAction(base).label, 'Lihat pengajuan');
  const revision = nextDashboardAction({ ...base, proposalRevision: true });
  assert.equal(revision.title, 'Perbaiki proposal ISCP');
  assert.equal(revision.to, '/mahasiswa/pengajuan/iscp');
  const multiple = nextDashboardAction({ ...base, proposalRevision: true,
    application: { ...application, status_pemeriksaan_akademik: 'BELUM_OK' } });
  assert.equal(multiple.label, 'Lihat perbaikan pengajuan');
});

test('review terdahulu dan penugasan nonaktif tidak membuat tugas revisi baru', () => {
  const application = { status_pengajuan: 'DIAJUKAN',
    finalisasi: { proposal_terkini: { id: 7, versi_topik_id: 3 } } };
  const rejection = { dokumen_pengajuan_id: 7, versi_topik_id: 3, hasil_review: 'TIDAK_LAYAK' };
  const approval = { ...rejection, hasil_review: 'LAYAK' };
  const history = (review, status_penugasan = 'AKTIF') => ({ penugasan_dosen: [{
    jenis_penugasan: 'REVIEWER', status_penugasan, review_proposal: { riwayat_review: review },
  }] });
  assert.equal(hasCurrentProposalRejection(application, history([rejection])), true);
  assert.equal(hasCurrentProposalRejection(application, history([approval, rejection])), false);
  assert.equal(hasCurrentProposalRejection(application, history([rejection], 'NONAKTIF')), false);
  assert.equal(hasCurrentProposalRejection(application, history([{ ...rejection, dokumen_pengajuan_id: 6 }])), false);
});

test('tahap selesai tetap terlihat ketika tahap berikutnya belum dibuka', () => {
  for (const [stage, prerequisite] of [['ISCP', 'KP'], ['TA', 'ISCP']]) {
    const iscpCompleted = stage === 'TA';
    assert.equal(resolveDashboardStage(true, iscpCompleted), stage);
    const schedule = dashboardSchedule(stage, { is_open: false, reason_code: 'JADWAL_BELUM_DIBUKA',
      tanggal_buka: '2027-01-01T00:00:00.000Z' });
    const action = nextDashboardAction({ stage, schedule });
    const steps = dashboardStep({ stage, kpCompleted: true, iscpCompleted, action, schedule });
    assert.equal(action.title, `${prerequisite} selesai, pengajuan ${stage} belum dibuka`);
    assert.match(action.description, /07\.00 WIB/);
    assert.equal(action.secondary, true);
    assert.equal(steps.find((step) => step.code === prerequisite).label, 'Selesai');
    assert.equal(steps.find((step) => step.code === stage).label, 'Menunggu jadwal');
  }
});

test('jadwal dan persetujuan pengajuan tidak menggantikan keputusan penyelesaian', () => {
  assert.equal(resolveDashboardStage(true, undefined), null);
  assert.equal(dashboardSchedule('TA', null).status, 'unconfigured');
  assert.equal(dashboardSchedule('TA', { reason_code: 'PERIODE_TIDAK_VALID' }).status, 'unavailable');
  assert.equal(dashboardSchedule('TA', { reason_code: 'JADWAL_DITUTUP' }).status, 'closed');
  const stage = 'TA';
  const action = nextDashboardAction({ stage, application: { status_pengajuan: 'ACC' },
    guidance: { id: 12 }, progress: { jumlah: { tervalidasi: 10, perlu_perbaikan: 1 } } });
  assert.equal(action.title, 'Perbaiki catatan bimbingan TA');
  assert.equal(action.to, '/mahasiswa/bimbingan/ta?pengajuan_id=12');
  assert.equal(dashboardStep({ stage, kpCompleted: true, iscpCompleted: true, action,
    schedule: { status: 'open' } })[2].state, 'current');
});

test('SSE menyegarkan eligibilitas tahap berikutnya dan progres bimbingan yang cocok', () => {
  const completion = [{ type: 'bimbingan.updated', tahap: 'ISCP', resource_id: 32 }];
  const queryKey = [STUDENT_DASHBOARD_QUERY, 'TA', 'eligibility'];
  assert.equal(isRealtimeQuery(queryKey, completion), true);
  assert.equal(shouldSyncOnInitialRealtimeConnection({ queryKey, state: { fetchStatus: 'fetching' } }, []), false);
  assert.equal(shouldSyncOnInitialRealtimeConnection({ queryKey, state: { fetchStatus: 'fetching' } }, completion), true);
  assert.equal(isRealtimeQuery([STUDENT_DASHBOARD_QUERY, 'KP', 'options'], completion), false);
  assert.equal(isRealtimeQuery([BIMBINGAN_QUERY.progress, 32, null, 'ISCP'], completion), true);
  assert.equal(isRealtimeQuery([BIMBINGAN_QUERY.progress, 31, null, 'ISCP'], completion), false);
});

test('status siap ACC hanya berasal dari layanan penyelesaian', () => {
  const context = { stage: 'KP', guidance: { id: 4 }, progress: { jumlah: { tervalidasi: 10 } } };
  assert.equal(nextDashboardAction(context).statusLabel, 'Bimbingan aktif');
  assert.equal(nextDashboardAction({ ...context, completionStatus: 'SIAP_ACC' }).statusLabel, 'Menunggu ACC Pembimbing');
  assert.equal(nextDashboardAction({ ...context, completionStatus: 'SIAP_ACC',
    progress: { jumlah: { perlu_perbaikan: 1 } } }).kind, 'revision');
});

test('baris pengajuan memisahkan keputusan dari bimbingan dan tidak membuat record untuk tahap terkunci', () => {
  const row = applicationRow('ISCP', { id: 6, jenis_pengajuan: 'REGULER', status_pengajuan: 'ACC' },
    { state: 'current', label: 'Bimbingan aktif' }, { current: true });
  assert.equal(row.status, 'ACC');
  assert.equal(row.type, 'Reguler');
  const locked = applicationRow('TA', null, { state: 'pending', label: 'Menunggu penyelesaian ISCP' }, {});
  assert.equal(locked.status, 'Menunggu penyelesaian ISCP');
  assert.equal(locked.id, undefined);
  assert.equal(locked.to, null);
});

test('timeline menampilkan kejadian tercatat, unik, terurut stabil dan dibatasi lima item', () => {
  const at = '2026-12-11T10:00:00Z';
  const history = Array.from({ length: 7 }, (_, index) => ({ id: String(index + 8),
    jenis_status: 'BERKAS', status_sesudah: 'OK_LENGKAP', created_at: at }));
  const events = recentDashboardActivity([{ stage: 'ISCP', items: [...history, history[6]] }],
    [{ notifikasi_id: '1', kategori_notifikasi: 'ADMINISTRASI_KP', judul: 'Duplikat', created_at: at }],
    [{ stage: 'TA', id: 5, submittedAt: null }]);
  assert.equal(events.length, 5);
  assert.deepEqual(events.map((item) => item.id), [14, 13, 12, 11, 10].map((id) => 'history:ISCP:' + id));
  assert.equal(events[0].title, 'Berkas ISCP terverifikasi');
});

test('jadwal terbuka dari endpoint konfigurasi tidak sendiri mengizinkan pengajuan', () => {
  const schedule = dashboardSchedule('KP', null, null, undefined, { status_jadwal: 'DIBUKA' });
  assert.equal(schedule.status, 'open');
  assert.equal(nextDashboardAction({ stage: 'KP', schedule, canCreate: false }).kind, 'schedule');
  assert.equal(nextDashboardAction({ stage: 'KP', schedule, canResume: false,
    application: { status_pengajuan: 'DRAFT' } }).kind, 'schedule');
});

test('disposisi tampil setelah pemeriksaan dan review KP lengkap, lalu hilang setelah pembimbing ditetapkan', () => {
  const app = { jenis_pengajuan: 'REGULER', status_pengajuan: 'ACC', diajukan_at: '2026-12-12',
    status_pemeriksaan_berkas: 'OK_LENGKAP', status_pemeriksaan_akademik: 'OK_LENGKAP' };
  const reviews = { dokumen_pengajuan_id: 7, items: [{ status_penugasan: 'AKTIF', hasil_versi_terkini: 'LAYAK' }] };
  const identity = { status_verifikasi: 'TERVERIFIKASI' };
  assert.equal(awaitingSupervisorAssignment('KP', app, reviews, identity), true);
  assert.equal(awaitingSupervisorAssignment('KP', { ...app, pembimbing: { id: 8 } }, reviews, identity), false);
  assert.equal(awaitingSupervisorAssignment('KP', app, { ...reviews, items: [] }, identity), false);
  assert.equal(awaitingSupervisorAssignment('KP', null, reviews, identity), false);
  assert.equal(awaitingSupervisorAssignment('KP', { ...app, status_pengajuan: 'DRAFT' }, reviews, identity), false);
});

test('disposisi lanjutan mengikuti status finalisasi dan hanya memakai jadwal tahap serta periode pengajuan', () => {
  const app = { jenis_pengajuan: 'REGULER', status_pengajuan: 'ACC' };
  for (const stage of ['ISCP', 'TA']) {
    assert.equal(awaitingSupervisorAssignment(stage, { ...app, finalisasi: { status_finalisasi: 'PERLU_PENETAPAN_MANUAL' } }), true);
    assert.equal(awaitingSupervisorAssignment(stage, { ...app, finalisasi: { status_finalisasi: 'SIAP_DIWARISKAN' } }), true);
    assert.equal(awaitingSupervisorAssignment(stage, { ...app, finalisasi: { status_finalisasi: 'BELUM_SIAP' } }), false);
    assert.equal(awaitingSupervisorAssignment(stage, { ...app, finalisasi: { status_finalisasi: 'SUDAH_DITETAPKAN' } }), false);
    assert.equal(nextDashboardAction({ stage, application: app, awaitingSupervisor: true }).title, 'Menunggu penetapan pembimbing');
  }
  const schedule = { tahap: 'TA', periode: { id: 2 } };
  const rows = [{ tahap: 'ISCP', periode: { id: 2 } }, { tahap: 'TA', periode: { id: 3 } }, schedule];
  assert.equal(selectDashboardDisposition(rows, 'TA', 2), schedule);
  assert.equal(selectDashboardDisposition(rows, 'KP', 2), null);
});
