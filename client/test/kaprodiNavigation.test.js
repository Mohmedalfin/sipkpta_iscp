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
const { KAPRODI_NAVIGATION, getBreadcrumb } = await import(encoded);

test('KAPRODI_NAVIGATION memisahkan grup Pengajuan Akademik dan Penugasan Dosen', () => {
  const groupNames = KAPRODI_NAVIGATION.map((g) => g.group);
  assert.deepEqual(groupNames, [
    'Menu Utama',
    'Pengajuan Akademik',
    'Penugasan Dosen',
    'Monitoring & Akademik',
  ]);

  const pengajuanGroup = KAPRODI_NAVIGATION.find((g) => g.group === 'Pengajuan Akademik');
  assert.ok(pengajuanGroup, 'Grup Pengajuan Akademik harus ada');
  assert.deepEqual(
    pengajuanGroup.items.map((i) => ({ label: i.label, to: i.to })),
    [
      { label: 'Pengajuan KP', to: '/kaprodi/kp' },
      { label: 'Pengajuan ISCP', to: '/kaprodi/iscp' },
      { label: 'Pengajuan Tugas Akhir', to: '/kaprodi/ta' },
    ]
  );

  const penugasanGroup = KAPRODI_NAVIGATION.find((g) => g.group === 'Penugasan Dosen');
  assert.ok(penugasanGroup, 'Grup Penugasan Dosen harus ada');
  assert.deepEqual(
    penugasanGroup.items.map((i) => ({ label: i.label, to: i.to })),
    [
      { label: 'Penugasan Reviewer', to: '/kaprodi/penugasan-reviewer' },
      { label: 'Manajemen Pembimbing', to: '/kaprodi/manajemen-pembimbing' },
    ]
  );
});

test('getBreadcrumb menghasilkan label hierarki yang benar untuk rute Kaprodi', () => {
  assert.deepEqual(getBreadcrumb('/kaprodi/kp'), [
    { label: 'Pengajuan Akademik' },
    { label: 'Pengajuan KP' },
  ]);
  assert.deepEqual(getBreadcrumb('/kaprodi/iscp'), [
    { label: 'Pengajuan Akademik' },
    { label: 'Pengajuan ISCP' },
  ]);
  assert.deepEqual(getBreadcrumb('/kaprodi/ta'), [
    { label: 'Pengajuan Akademik' },
    { label: 'Pengajuan Tugas Akhir' },
  ]);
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
