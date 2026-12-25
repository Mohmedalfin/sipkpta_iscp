import * as iscpApplication from '../src/controllers/pengajuan-iscp.controller.js';
import * as taApplication from '../src/controllers/pengajuan-ta.controller.js';
import * as iscpGuidance from '../src/controllers/bimbingan-iscp.controller.js';
import * as taGuidance from '../src/controllers/bimbingan-ta.controller.js';
﻿import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { openapiSpecification } from '../src/config/swagger.js';
import { continuationPolicy, continuationScope } from '../src/services/continuation-policy.service.js';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const baseline = JSON.parse(readFileSync(new URL('./fixtures/backend-modularization-contract.json', import.meta.url)));
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function routeInventory(stack, scope = [], routes = []) {
  for (const layer of stack) {
    if (layer.route) {
      routes.push({ scope, path: layer.route.path, methods: layer.route.methods });
    } else if (layer.handle?.stack) {
      routeInventory(layer.handle.stack, [...scope, layer.regexp.source], routes);
    }
  }
  return routes;
}

test('modularisasi mempertahankan semua method/path dan alias baseline R0', () => {
  const routes = routeInventory(createApp({ prisma: {} })._router.stack);
  const additions = [
    ['/api/auth', '/profile', 'get'],
    ['/api/admin-prodi', '/accounts', 'get'],
    ['/api/admin-prodi', '/accounts/:userId', 'get'],
    ['/api/admin-prodi', '/manageable-roles', 'get'],
    ['/api/admin-prodi', '/accounts/:userId/roles', 'post'],
    ['/api/admin-prodi', '/accounts/:userId/roles/:roleCode/revoke', 'post'],
    ['/api/admin-prodi', '/accounts/:userId/role-history', 'get'],
    ['/api/konfigurasi/akademik', '/periode-berjalan', 'get'],
    ['/api/mahasiswa/riwayat', '/', 'get'],
    ['/api/kaprodi', '/manajemen-pembimbing/kuota/:periodeId/dosen/:dosenId/bimbingan', 'get'],
    ['/api/kaprodi', '/akademik/penugasan-reviewer/beban/:periodeId/dosen/:dosenId/penugasan', 'get'],
    ['/api/admin-prodi/verifikasi-data-diri', '/verifikasi-terpilih', 'post'],
    ...['pengajuan', 'pengajuan-iscp', 'pengajuan-ta'].map((path) => ['/api/admin-prodi/' + path, '/acc-terpilih', 'post']),
    ['/api/mahasiswa/pengajuan-ta', '/bimbingan/konteks', 'get'],
    ...['pengajuan-iscp', 'pengajuan-ta'].map((path) => ['/api/mahasiswa/' + path, '/:id/review', 'get']),
  ['/api/mahasiswa/perpanjangan', '/:id/review', 'get'],
    ['/api/admin-prodi/konfigurasi', '/tahap-akademik/:id', 'patch'],
    ['/api/mahasiswa/perpanjangan', '/eligibility', 'get'],
    ['/api/mahasiswa/perpanjangan', '/requirements', 'get'],
    ['/api/mahasiswa/perpanjangan', '/', 'get'],
    ['/api/mahasiswa/perpanjangan', '/', 'post'],
    ['/api/mahasiswa/perpanjangan', '/:id', 'get'],
    ['/api/mahasiswa/perpanjangan', '/:id', 'patch'],
    ['/api/mahasiswa/perpanjangan', '/:id/documents', 'post'],
    ['/api/mahasiswa/perpanjangan', '/:id/documents/:documentId/file', 'get'],
    ['/api/mahasiswa/perpanjangan', '/:id/submit', 'post'],
    ['/api/mahasiswa/perpanjangan', '/:id/review-sheets/:documentId/file', 'get'],
    ['/api/mahasiswa/perpanjangan', '/:id/proposal/revision', 'post'],
    ['/api/kaprodi/perpanjangan', '/', 'get'],
    ['/api/kaprodi/perpanjangan', '/decision/bulk', 'post'],
    ['/api/kaprodi/perpanjangan', '/:id', 'get'],
    ['/api/kaprodi/perpanjangan', '/:id/documents/:documentId/file', 'get'],
    ['/api/kaprodi/perpanjangan', '/:id/review-sheets/:documentId/file', 'get'],
    ['/api/kaprodi/perpanjangan', '/:id/documents/:documentId', 'patch'],
    ['/api/kaprodi/perpanjangan', '/:id/reviewers', 'post'],
    ['/api/kaprodi/perpanjangan', '/:id/decision', 'post'],
    ['/api/reviewer', '/pengajuan/:id/review-sheets/:sheetId/file', 'get'],
    ...['', '/:id', '/:id/proposal/:proposalId/file', '/:id/review-sheets/:sheetId/file'].map((path) =>
      ['/api/reviewer', '/riwayat' + path, 'get']),
    ...['bimbingan', 'bimbingan-iscp', 'bimbingan-ta'].flatMap((path) => [
      ['/api/pembimbing', '/' + path + '/mahasiswa', 'get'],
      ['/api/pembimbing', '/' + path + '/mahasiswa/:mahasiswaId', 'get'],
    ]),
  ];
  const addedRoutes = new Set();
  for (const [mount, path, method] of additions) {
    const matches = routes.filter((route) => route.path === path && route.methods[method] && route.scope.length === 1
      && new RegExp(route.scope[0]).test(mount));
    assert.equal(matches.length, 1);
    assert.deepEqual({ ...matches[0].methods }, { [method]: true });
    addedRoutes.add(matches[0]);
  }
  const reviewerRoot = '/akademik/penugasan-reviewer';
  const addedWorkload = routes.find((route) => route.path === reviewerRoot + '/beban/:periodeId' && route.methods.get);
  assert.ok(addedWorkload);
  assert.equal(routes.some(({ path }) => typeof path === 'string' && path.startsWith(reviewerRoot + '/kuota/')), false);
  addedRoutes.add(addedWorkload);
  // Model the two retired baseline routes so the hash still guards every unrelated route.
  const existing = routes.filter((route) => !addedRoutes.has(route)).concat([
    { scope: addedWorkload.scope, path: reviewerRoot + '/kuota/:periodeId', methods: { get: true } },
    { scope: addedWorkload.scope, path: reviewerRoot + '/kuota/:periodeId/:dosenId', methods: { put: true } },
  ]);
  assert.equal(existing.length, baseline.routeCount);
  assert.equal(hash(existing.map(row => JSON.stringify(row)).sort()), baseline.routeHash);
});

test('modularisasi mempertahankan spesifikasi OpenAPI publik', () => {
  // Endpoint profil ditambahkan setelah baseline; hash tetap menjaga seluruh spesifikasi lainnya.
  const { '/api/auth/profile': addedProfile, ...paths } = openapiSpecification.paths;
  assert.ok(addedProfile?.get);
  assert.equal(hash({ ...openapiSpecification, paths }), baseline.openapiHash);
});

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(file) : file.endsWith('.js') ? [file] : [];
  });
}

test('adapter ISCP/TA independen dan shared core bebas circular import', () => {
  const files = sourceFiles(root);
  const graph = new Map(files.map(file => {
    const source = readFileSync(file, 'utf8');
    const imports = [...source.matchAll(/\b(?:import|export)\s+(?:[^;]*?\s+from\s*)?['"](\.[^'"]+)['"]/g)];
    return [file, imports.map(match => resolve(dirname(file), match[1]))];
  }));
  const stageAdapter = /-(iscp|ta)(?:-readiness)?\.(?:routes|controller|service)\.js$/;
  const cores = files.filter(file => file.includes(sep + 'services' + sep + 'shared' + sep));
  for (const [file, imports] of graph) {
    const stage = file.match(stageAdapter)?.[1];
    for (const imported of imports) {
      const dependencyStage = imported.match(stageAdapter)?.[1];
      if (stage && dependencyStage) assert.equal(dependencyStage, stage, relative(root, file));
      if (cores.includes(file)) assert.equal(dependencyStage, undefined, relative(root, file));
    }
  }
  for (const start of cores) {
    const visited = new Set();
    function visit(file) {
      for (const imported of graph.get(file) ?? []) {
        assert.notEqual(imported, start, 'Circular core import at ' + relative(root, start));
        if (!visited.has(imported)) {
          visited.add(imported);
          visit(imported);
        }
      }
    }
    visit(start);
  }
});

test('policy internal mengikat target/prasyarat dan menolak nama di luar allowlist', () => {
  assert.equal(continuationPolicy('ISCP').prerequisiteStage, 'KP');
  assert.equal(continuationPolicy('TA').prerequisiteStage, 'ISCP');
  assert.equal(continuationScope('TA').tahap_akademik.kode_tahap, 'TA');
  for (const stage of ['KP', 'constructor', '__proto__', 'OTHER']) {
    assert.throws(() => continuationPolicy(stage), TypeError);
  }
});

test('rate limiter unggahan mempertahankan satu counter lintas ISCP dan TA', () => {
  assert.equal(iscpApplication.iscpUploadLimit, taApplication.taUploadLimit);
  assert.equal(iscpGuidance.bimbinganUploadRateLimit, taGuidance.bimbinganUploadRateLimit);
});
