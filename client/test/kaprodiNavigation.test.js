import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { build } from 'esbuild';

const bundled = await build({
  entryPoints: [path.resolve('client/src/config/navigation.js')],
  bundle: true,
  format: 'esm',
  write: false,
  plugins: [
    {
      name: 'stub-icons',
      setup(pluginBuild) {
        pluginBuild.onResolve({ filter: /Icons(?:\.jsx)?$/ }, () => ({
          path: 'stub-icons',
          namespace: 'stub',
        }));
        pluginBuild.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents: `
            export const IconAcademicCap = () => null;
            export const IconBriefcase = () => null;
            export const IconCalendar = () => null;
            export const IconCalendarClock = () => null;
            export const IconChartBar = () => null;
            export const IconClipboardCheck = () => null;
            export const IconCube = () => null;
            export const IconDashboard = () => null;
            export const IconDatabase = () => null;
            export const IconDocumentSearch = () => null;
            export const IconDocumentText = () => null;
            export const IconDocumentUpload = () => null;
            export const IconEdit = () => null;
            export const IconUser = () => null;
            export const IconUserCircle = () => null;
            export const IconUsers = () => null;
          `,
          loader: 'js',
        }));
      },
    },
  ],
});

const code = bundled.outputFiles[0].text;
const encoded = 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
const { ADMIN_PRODI_NAVIGATION, KAPRODI_NAVIGATION, MAHASISWA_NAVIGATION, PEMBIMBING_NAVIGATION, getBreadcrumb } = await import(encoded);

test('KAPRODI_NAVIGATION menyediakan akses langsung ke penugasan dosen', () => {
  const groupNames = KAPRODI_NAVIGATION.map((g) => g.group);
  assert.deepEqual(groupNames, [
    'Menu Utama',
    'Penugasan Dosen',
    'Monitoring & Akademik',
  ]);

  assert.equal(KAPRODI_NAVIGATION.some((group) => group.group === 'Pengajuan Akademik'), false);

  const penugasanGroup = KAPRODI_NAVIGATION.find((g) => g.group === 'Penugasan Dosen');
  assert.ok(penugasanGroup, 'Grup Penugasan Dosen harus ada');
  assert.deepEqual(
    penugasanGroup.items.map((i) => ({ label: i.label, to: i.to })),
    [
      { label: 'Penugasan Reviewer', to: '/kaprodi/penugasan-reviewer' },
      { label: 'Manajemen Pembimbing', to: '/kaprodi/manajemen-pembimbing' },
      { label: 'Perpanjangan', to: '/kaprodi/perpanjangan' },
    ]
  );
  assert.deepEqual(getBreadcrumb('/kaprodi/perpanjangan'), [
    { label: 'Penugasan Dosen' },
    { label: 'Perpanjangan' },
  ]);
});

test('getBreadcrumb menghasilkan label hierarki yang benar untuk rute Kaprodi', () => {
  assert.deepEqual(getBreadcrumb('/kaprodi/penugasan-reviewer'), [
    { label: 'Penugasan Dosen' },
    { label: 'Penugasan Reviewer' },
  ]);
  assert.deepEqual(getBreadcrumb('/kaprodi/manajemen-pembimbing'), [
    { label: 'Penugasan Dosen' },
    { label: 'Manajemen Pembimbing' },
  ]);
  assert.deepEqual(getBreadcrumb('/kaprodi/kp/penugasan-reviewer'), [
    { label: 'Penugasan Dosen' },
    { label: 'Penugasan Reviewer' },
  ]);
  assert.deepEqual(getBreadcrumb('/kaprodi/kp/finalisasi'), [
    { label: 'Penugasan Dosen' },
    { label: 'Manajemen Pembimbing' },
  ]);
});

test('breadcrumb detail bimbingan memulihkan filter kuota tanpa filter mahasiswa', () => {
  const base = '/kaprodi/manajemen-pembimbing';
  const search = '?tahap=ISCP&periode=10&cakupan=GABUNGAN&q=dosen&page=2&mahasiswa_q=nim&mahasiswa_page=3';
  assert.deepEqual(getBreadcrumb(base + '/kuota/8', search), [
    { label: 'Penugasan Dosen' },
    { label: 'Manajemen Pembimbing', to: base + '?tahap=ISCP&periode=10' },
    { label: 'Kuota bimbingan', to: base + '/kuota?tahap=ISCP&periode=10&cakupan=GABUNGAN&q=dosen&page=2' },
    { label: 'Detail bimbingan' },
  ]);
});

test('breadcrumb Beban Review mengembalikan tahap dan periode ke ruang kerja penugasan', () => {
  const workspace = '/kaprodi/penugasan-reviewer';
  assert.deepEqual(getBreadcrumb(workspace + '/beban', '?tahap=ISCP&periode=10&cakupan=GABUNGAN&q=dosen'), [
    { label: 'Penugasan Dosen' },
    { label: 'Penugasan Reviewer', to: workspace + '?tahap=ISCP&periode=10' },
    { label: 'Beban Review' },
  ]);
});

test('breadcrumb detail Reviewer kembali ke filter dosen pada halaman Beban Review', () => {
  const workspace = '/kaprodi/penugasan-reviewer';
  assert.deepEqual(getBreadcrumb(workspace + '/beban/4',
    '?tahap=ISCP&periode=10&cakupan=GABUNGAN&q=dosen&page=2&mahasiswa_q=NIM&mahasiswa_page=3'), [
    { label: 'Penugasan Dosen' },
    { label: 'Penugasan Reviewer', to: workspace + '?tahap=ISCP&periode=10' },
    { label: 'Beban Review', to: workspace + '/beban?tahap=ISCP&periode=10&cakupan=GABUNGAN&q=dosen&page=2' },
    { label: 'Detail penugasan' },
  ]);
});

test('Persyaratan dan Fitur memiliki sembilan submenu dan menandai satu tab berdasarkan URL', () => {
  const menu = ADMIN_PRODI_NAVIGATION.flatMap((group) => group.items)
    .find(({ key }) => key === 'academicSettings');
  assert.equal(menu.type, 'accordion');
  assert.equal(menu.expandWhenCollapsed, true);
  const [pathname] = menu.activePrefixes;
  const tabKeys = ['periode', 'jadwal', 'kurikulum', 'tahap', 'dokumen', 'persyaratan', 'iscp', 'ta', 'perpanjangan'];
  assert.deepEqual(menu.children.map(({ to }) => to), tabKeys.map((key) => pathname + '?tab=' + key));
  const active = (search, path = pathname) => menu.children.filter((item) => item.isActive({ pathname: path, search }));
  for (const key of tabKeys) {
    assert.deepEqual(active('?tab=' + key + '&tahapPerpanjangan=TA').map(({ to }) => to), [pathname + '?tab=' + key]);
  }
  assert.equal(active('')[0].label, 'Periode Akademik');
  assert.equal(active('?tab=invalid')[0].label, 'Periode Akademik');
  assert.deepEqual(active('?tab=periode', '/admin-prodi/dashboard'), []);
});

const links = (navigation) => navigation.flatMap((group) => group.items).map((item) => item.to).filter(Boolean);

test('menu mahasiswa tidak lagi memuat Status Pengajuan dan Hasil Review Proposal', () => {
  const paths = links(MAHASISWA_NAVIGATION);
  assert.equal(paths.includes('/mahasiswa/status-pengajuan'), false);
  assert.equal(paths.includes('/mahasiswa/review-proposal'), false);
  assert.ok(paths.includes('/mahasiswa/riwayat'));
});

test('menu Pembimbing memuat Jadwal Seminar dengan breadcrumb', () => {
  assert.ok(links(PEMBIMBING_NAVIGATION).includes('/pembimbing/seminar'));
  assert.deepEqual(getBreadcrumb('/pembimbing/seminar'), [{ label: 'Penyelesaian Tahap' }, { label: 'Jadwal Seminar' }]);
});
