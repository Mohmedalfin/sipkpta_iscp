import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';
import { guidanceStageProgress, guidanceStudentStatus, priorityGuidanceStage, studentInitials, sumGuidanceStages,
  toGuidanceStage } from '../src/utils/pembimbingDashboard.js';

const {
  MemoryRouter, PembimbingDashboardRoster, PembimbingDashboardStages, PembimbingDashboardSummary, PembimbingDashboardFocus,
} = loadBundled('client/test/entries/pembimbingDashboardEntry.jsx');

const row = (id, nama, status, tervalidasi, minimal) => ({
  pengajuan_id: id, status, mahasiswa: { id, nim: '5999' + id, nama_lengkap: nama }, requirements: { bimbingan: { tervalidasi, minimal } },
});
const kp = toGuidanceStage('KP', {
  guidance: { menunggu: 5, perbaikan: 2 },
  completion: { summary: { SIAP_ACC: 1, SUDAH_ACC: 1, BELUM_MEMENUHI: 2 }, pagination: { total: 4 }, items: [
    row(1, 'Rizky Pratama', 'BELUM_MEMENUHI', 3, 6), row(2, 'Fajar Nugroho', 'SIAP_ACC', 6, 6),
    row(3, 'Aulia Rahma', 'SUDAH_ACC', 6, 6), row(4, 'Nadia Putri', 'BELUM_MEMENUHI', 1, 6),
  ] },
  roster: { items: [{ id: 1, menunggu_validasi: 2 }, { id: 2, menunggu_validasi: 0 }] },
});
const iscp = toGuidanceStage('ISCP', {});
const render = (element) => renderToStaticMarkup(createElement(MemoryRouter, null, element));

test('status mahasiswa: sesi menunggu mengalahkan siap ACC, tahap yang sudah di-ACC tetap selesai', () => {
  assert.equal(guidanceStudentStatus('SIAP_ACC', 2), 'MENUNGGU_VALIDASI');
  assert.equal(guidanceStudentStatus('SIAP_ACC', 0), 'SIAP_ACC');
  assert.equal(guidanceStudentStatus('SUDAH_ACC', 3), 'SUDAH_ACC');
  assert.equal(guidanceStudentStatus('KONFIGURASI_BELUM_SIAP', 0), 'KONFIGURASI');
  assert.equal(guidanceStudentStatus('BELUM_MEMENUHI', 0), 'BELUM_MEMENUHI');
});

test('data tahap digabung dari penyelesaian dan roster, diurutkan menurut tindakan', () => {
  assert.deepEqual(kp.students.map(({ nama }) => nama), ['Rizky Pratama', 'Fajar Nugroho', 'Nadia Putri', 'Aulia Rahma']);
  assert.equal(kp.students[0].menunggu, 2);
  assert.equal(kp.students.filter((student) => student.siapAcc).length, kp.siapAcc);
  assert.equal(kp.students[0].to, '/pembimbing/bimbingan-kp/mahasiswa/1');
  assert.equal(kp.memenuhi, 2);
  assert.equal(kp.queuePath, '/pembimbing/bimbingan-kp/antrean');
  assert.equal(iscp.ready, false);
});

test('total lintas tahap null bila ada tahap yang belum tersedia; fokus memilih tahap terbanyak', () => {
  assert.equal(sumGuidanceStages([kp, iscp], 'menunggu'), null);
  assert.equal(sumGuidanceStages([kp], 'menunggu'), 5);
  assert.equal(priorityGuidanceStage([kp, iscp]).code, 'KP');
  assert.equal(priorityGuidanceStage([iscp]), null);
  assert.equal(guidanceStageProgress(kp), 0.5);
  assert.equal(guidanceStageProgress({ memenuhi: 0, total: 0 }), null);
  assert.equal(studentInitials('Rizky Pratama Putra'), 'RP');
  assert.equal(studentInitials(''), '?');
});

test('ringkasan: empat kartu, angka "—" bila tahap belum termuat', () => {
  const html = render(createElement(PembimbingDashboardSummary, { stages: [kp, iscp] }));
  assert.equal((html.match(/<article/g) ?? []).length, 4);
  assert.match(html, /Menunggu validasi/);
  assert.match(html, /—/);
  assert.match(html, /Data belum tersedia/);
  const loaded = render(createElement(PembimbingDashboardSummary, { stages: [kp] }));
  assert.match(loaded, /KP 4/);
});

test('fokus hari ini menautkan antrean tahap prioritas', () => {
  const html = render(createElement(PembimbingDashboardFocus, { stages: [kp] }));
  assert.match(html, /KP memiliki 6 pekerjaan yang bisa ditangani/);
  assert.match(html, /href="\/pembimbing\/bimbingan-kp\/antrean"/);
});

test('roster menampilkan progres, status, sesi menunggu, dan tautan detail', () => {
  const html = render(createElement(PembimbingDashboardRoster, { stages: [kp] }));
  assert.match(html, /Rizky Pratama/);
  assert.match(html, /3\/6/);
  assert.match(html, /aria-valuenow="3"/);
  assert.match(html, /Menunggu validasi/);
  assert.match(html, /2 sesi menunggu/);
  assert.match(html, /Siap di-ACC/);
  assert.match(html, /href="\/pembimbing\/bimbingan-kp\/mahasiswa\/1"/);
  assert.doesNotMatch(html, /uppercase/);
});

test('roster dan ringkasan tahap menangani data yang belum tersedia', () => {
  const roster = render(createElement(PembimbingDashboardRoster, { stages: [iscp] }));
  assert.match(roster, /belum dapat ditampilkan/);
  const stages = render(createElement(PembimbingDashboardStages, { stages: [kp, iscp] }));
  assert.match(stages, /2 dari 4 mahasiswa memenuhi syarat/);
  assert.match(stages, /Data belum tersedia/);
});
