import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import React, { createElement } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

function evaluateComponent(filePath, exportsExtractor, mockImports = {}) {
  const source = readFileSync(filePath, 'utf8');
  const transformed = transformSync(source, { loader: 'jsx', jsx: 'automatic' }).code;
  const stripped = transformed
    .replace(/import\s+[^;]+;/g, '')
    .replace(/export\s+default\s+/g, '')
    .replace(/export\s+/g, '');

  const argNames = ['React', 'jsx', 'jsxs', 'Fragment', ...Object.keys(mockImports)];
  const argValues = [React, jsxRuntime.jsx, jsxRuntime.jsxs, jsxRuntime.Fragment, ...Object.values(mockImports)];

  const fn = new Function(...argNames, `
    ${stripped}
    return (${exportsExtractor});
  `);
  return fn(...argValues);
}

test('StudentPageSkeleton renders accessible skeleton for student stages', () => {
  const ListSkeleton = ({ bare }) => createElement('div', { 'data-bare': bare });
  const { default: StudentPageSkeleton, StudentGuidanceSkeleton } = evaluateComponent(
    'client/src/components/mahasiswa/StudentPageSkeleton.jsx',
    '{ default: StudentPageSkeleton, StudentGuidanceSkeleton }',
    { ListSkeleton }
  );

  for (const page of ['pengajuan', 'profil', 'dokumen', 'bimbingan']) {
    const markup = renderToStaticMarkup(
      createElement(StudentPageSkeleton, {
        page,
        label: `Memuat ${page}`,
        header: createElement('header', null, `Header ${page}`),
      })
    );
    assert.match(markup, new RegExp(`Header ${page}`));
    assert.match(markup, /role="status"/);
    assert.match(markup, new RegExp(`aria-label="Memuat ${page}"`));
    assert.match(markup, /motion-safe:animate-pulse/);
  }

  const guidanceMarkup = renderToStaticMarkup(createElement(StudentGuidanceSkeleton));
  assert.match(guidanceMarkup, /role="status"/);
  assert.match(guidanceMarkup, /aria-label="Memuat informasi bimbingan"/);
  assert.match(guidanceMarkup, /data-bare="true"/);

});

const StudentPageState = evaluateComponent('client/src/components/mahasiswa/StudentPageState.jsx',
  'StudentPageState', { illustration: '/assets/image.png' });
const dummyIcon = () => createElement('svg');

test('StudentPageLoadError shows a borderless illustration, alert and retry button', () => {
  const StudentPageLoadError = evaluateComponent(
    'client/src/components/mahasiswa/StudentPageLoadError.jsx',
    'StudentPageLoadError',
    { StudentPageState, IconRefresh: dummyIcon }
  );

  const markup = renderToStaticMarkup(
    createElement(StudentPageLoadError, {
      header: createElement('div', null, 'Page Header'),
      title: 'Gagal Memuat Formulir',
      description: 'Koneksi database bermasalah.',
      onRetry: () => {},
      retrying: true,
    })
  );

  assert.match(markup, /Page Header/);
  assert.match(markup, /role="alert"/);
  assert.match(markup, /Gagal Memuat Formulir/);
  assert.match(markup, /Koneksi database bermasalah\./);
  assert.match(markup, /Coba Lagi/);
  assert.match(markup, /src="\/assets\/image\.png"/);
  assert.match(markup, /disabled="" aria-busy="true"/);
  assert.doesNotMatch(markup, /border-line|bg-white|shadow/);
});

test('inactive guidance uses the illustration and keeps the student navigation shortcuts', () => {
  const StudentStateActions = evaluateComponent('client/src/components/mahasiswa/StudentStateActions.jsx',
    'StudentStateActions', { Link: ({ to, children }) => createElement('a', { href: to }, children),
      IconArrowRight: dummyIcon, IconBriefcase: dummyIcon });
  const BimbinganLockedState = evaluateComponent('client/src/components/mahasiswa/bimbingan/BimbinganLockedState.jsx',
    'BimbinganLockedState', { useAcademicStage: () => 'KP', StudentPageState, StudentStateActions });
  const markup = renderToStaticMarkup(createElement(BimbinganLockedState));
  assert.match(markup, /Modul Bimbingan Belum Aktif/);
  assert.match(markup, /src="\/assets\/image\.png"/);
  assert.match(markup, /href="\/mahasiswa\/pengajuan\/kp"/);
  assert.match(markup, /href="\/mahasiswa\/dashboard"/);
});

test('ApplicationDocumentUploader disables upload button and renders prompt when pengajuanId is not saved', () => {
  const useToast = () => ({ info: () => {}, error: () => {}, success: () => {} });
  const PdfPreview = () => createElement('div');

  const dummyIcon = (props) => createElement('svg', props);

  const DocumentRow = evaluateComponent(
    'client/src/components/mahasiswa/pengajuan-bersama/DocumentRow.jsx',
    'DocumentRow',
    {
      IconArrowDownTray: dummyIcon,
      IconArrowUpTray: dummyIcon,
      IconCheckCircle: dummyIcon,
      IconDocumentText: dummyIcon,
      IconEye: dummyIcon,
      IconSpinner: dummyIcon,
    }
  );

  const ApplicationDocumentUploader = evaluateComponent(
    'client/src/components/mahasiswa/pengajuan-bersama/ApplicationDocumentUploader.jsx',
    'ApplicationDocumentUploader',
    {
      useToast,
      lazy: (fn) => () => createElement('div'),
      Suspense: ({ children }) => children,
      useEffect: React.useEffect,
      useRef: React.useRef,
      useState: React.useState,
      DocumentRow,
      SectionHeader: ({ title }) => createElement('h3', null, title),
    }
  );

  const mockReqs = [
    {
      id: 1,
      is_wajib: true,
      petunjuk: 'Wajib mengunggah proposal ISCP.',
      jenis_dokumen: { kode_jenis: 'PROPOSAL_ISCP', nama_jenis: 'Proposal ISCP', maks_ukuran_mb: 10 },
    },
  ];

  // Skenario 1: Draft belum tersimpan (pengajuanId = null)
  const markupNoDraft = renderToStaticMarkup(
    createElement(ApplicationDocumentUploader, {
      pengajuanId: null,
      requirements: mockReqs,
      dokumenList: [],
      onUpload: () => {},
      onDownload: () => {},
      editable: true,
    })
  );
  assert.match(markupNoDraft, /Simpan formulir sebagai draf terlebih dahulu untuk mulai mengunggah berkas persyaratan\./);
  assert.match(markupNoDraft, /Wajib/);
  assert.match(markupNoDraft, /Belum Diunggah/);
  assert.match(markupNoDraft, /disabled=""/);
  assert.match(markupNoDraft, /<button[^>]*disabled=""[^>]*>[\s\S]*?Unggah<\/button>/);

  // Skenario 2: Draft sudah tersimpan (pengajuanId = 123)
  const markupWithDraft = renderToStaticMarkup(
    createElement(ApplicationDocumentUploader, {
      pengajuanId: 123,
      requirements: mockReqs,
      dokumenList: [],
      onUpload: () => {},
      onDownload: () => {},
      editable: true,
    })
  );
  assert.doesNotMatch(markupWithDraft, /Simpan formulir sebagai draf terlebih dahulu/);
  assert.doesNotMatch(markupWithDraft, /disabled=""/);

  // Skenario 3: Dokumen sudah terunggah
  const markupUploaded = renderToStaticMarkup(
    createElement(ApplicationDocumentUploader, {
      pengajuanId: 123,
      requirements: mockReqs,
      dokumenList: [
        {
          id: 99,
          kode_jenis: 'PROPOSAL_ISCP',
          nomor_versi: 1,
          is_terkini: true,
          dokumen: { nama_file_asli: 'proposal-capstone.pdf', ukuran_bytes: 2048576 },
        },
      ],
      onUpload: () => {},
      onDownload: () => {},
      editable: true,
    })
  );
  assert.match(markupUploaded, /Terunggah \(v1\)/);
  assert.match(markupUploaded, /proposal-capstone\.pdf/);
  assert.match(markupUploaded, /Pratinjau/);
  assert.match(markupUploaded, /Unduh/);
  assert.match(markupUploaded, /Ganti Berkas/);
});

