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

test('KpApplicationHistory renders null when history is empty and no selectedId', () => {
  const KpApplicationHistory = evaluateComponent(
    'client/src/components/mahasiswa/pengajuan-kp/KpApplicationHistory.jsx',
    'KpApplicationHistory'
  );

  const markupEmpty = renderToStaticMarkup(
    createElement(KpApplicationHistory, { items: [], selectedId: null })
  );
  assert.equal(markupEmpty, '', 'Must render null when items is empty and no selectedId');

  const markupWithItems = renderToStaticMarkup(
    createElement(KpApplicationHistory, {
      items: [
        {
          id: 10,
          status_pengajuan: 'DITOLAK',
          periode_akademik: { semester: 'Ganjil', tahun_ajaran: '2025/2026' },
        },
      ],
      selectedId: null,
      onSelect: () => {},
      onReturn: () => {},
    })
  );
  assert.match(markupWithItems, /Riwayat Pengajuan KP/);
  assert.match(markupWithItems, /Ganjil 2025\/2026/);
  assert.match(markupWithItems, /#10 · DITOLAK/);
  assert.doesNotMatch(markupWithItems, /Kembali ke periode saat ini/);

  const markupSelected = renderToStaticMarkup(
    createElement(KpApplicationHistory, {
      items: [
        {
          id: 10,
          status_pengajuan: 'DITOLAK',
          periode_akademik: { semester: 'Ganjil', tahun_ajaran: '2025/2026' },
        },
      ],
      selectedId: 10,
      onSelect: () => {},
      onReturn: () => {},
    })
  );
  assert.match(markupSelected, /Kembali ke periode saat ini/);
});

test('StudentPageSkeleton renders accessible skeleton for student stages', () => {
  const ListSkeleton = (props) => createElement('div', { 'data-testid': 'list-skeleton' });
  const { default: StudentPageSkeleton, StudentGuidanceProgressSkeleton, StudentGuidanceSkeleton } = evaluateComponent(
    'client/src/components/mahasiswa/StudentPageSkeleton.jsx',
    '{ default: StudentPageSkeleton, StudentGuidanceProgressSkeleton, StudentGuidanceSkeleton }',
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

  const progressMarkup = renderToStaticMarkup(createElement(StudentGuidanceProgressSkeleton));
  assert.match(progressMarkup, /role="status"/);
  assert.match(progressMarkup, /aria-label="Memuat progres bimbingan"/);
});

test('StudentPageLoadError renders alert container with retry handler and title', () => {
  const ContentStatePanel = ({ error, title, description, onAction, busy }) =>
    createElement('div', { role: error ? 'alert' : 'status' }, [
      createElement('h2', { key: 't' }, title),
      createElement('p', { key: 'd' }, description),
      createElement('button', { key: 'b', onClick: onAction, disabled: busy }, 'Coba Lagi'),
    ]);

  const StudentPageLoadError = evaluateComponent(
    'client/src/components/mahasiswa/StudentPageLoadError.jsx',
    'StudentPageLoadError',
    { ContentStatePanel }
  );

  const markup = renderToStaticMarkup(
    createElement(StudentPageLoadError, {
      header: createElement('div', null, 'Page Header'),
      title: 'Gagal Memuat Formulir',
      description: 'Koneksi database bermasalah.',
      onRetry: () => {},
      retrying: false,
    })
  );

  assert.match(markup, /Page Header/);
  assert.match(markup, /role="alert"/);
  assert.match(markup, /Gagal Memuat Formulir/);
  assert.match(markup, /Koneksi database bermasalah\./);
  assert.match(markup, /Coba Lagi/);
});

test('IscpDocumentUploader disables upload button and renders prompt when pengajuanId is not saved', () => {
  const useToast = () => ({ info: () => {}, error: () => {}, success: () => {} });
  const downloadIscpDocument = async () => new Blob();
  const pengajuanIscpErrorMessage = (e, d) => d;
  const PdfPreview = () => createElement('div');

  const dummyIcon = (props) => createElement('svg', props);

  const IscpDocumentUploader = evaluateComponent(
    'client/src/components/mahasiswa/pengajuan-iscp/IscpDocumentUploader.jsx',
    'IscpDocumentUploader',
    {
      useToast,
      downloadIscpDocument,
      pengajuanIscpErrorMessage,
      lazy: (fn) => () => createElement('div'),
      Suspense: ({ children }) => children,
      useEffect: React.useEffect,
      useRef: React.useRef,
      useState: React.useState,
      IconArrowDownTray: dummyIcon,
      IconArrowUpTray: dummyIcon,
      IconCheckCircle: dummyIcon,
      IconDocumentText: dummyIcon,
      IconEye: dummyIcon,
      IconInformationCircle: dummyIcon,
      IconSpinner: dummyIcon,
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
    createElement(IscpDocumentUploader, {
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
  assert.match(markupNoDraft, /Unggah Berkas PDF/);

  // Skenario 2: Draft sudah tersimpan (pengajuanId = 123)
  const markupWithDraft = renderToStaticMarkup(
    createElement(IscpDocumentUploader, {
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
    createElement(IscpDocumentUploader, {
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

