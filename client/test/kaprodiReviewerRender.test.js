import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { buildSync } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
const { outputFiles: [bundle] } = buildSync({
  stdin: {
    contents: `
      export { default as ReviewerSummaryCards } from './ReviewerSummaryCards.jsx';
      export { default as ReviewerTable } from './ReviewerTable.jsx';
      export { AssignmentPublicationFooter } from '../AssignmentPublicationControls.jsx';
      export { reviewerDraftNeedsReason } from '../../../services/kaprodiReviewerKp.js';
    `,
    resolveDir: 'client/src/components/kaprodi/penugasan-reviewer',
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  packages: 'external',
  jsx: 'automatic',
  define: { 'import.meta.env': '{}' },
  write: false,
});
const module = { exports: {} };
new Function('module', 'exports', 'require', bundle.text)(module, module.exports, require);
const { ReviewerSummaryCards, ReviewerTable, AssignmentPublicationFooter, reviewerDraftNeedsReason } = module.exports;

for (const stage of ['KP', 'ISCP', 'TA']) {
  test(`Kaprodi Reviewer renders summary and empty queue for ${stage}`, () => {
    const summary = renderToStaticMarkup(createElement(ReviewerSummaryCards, { stage }));
    const empty = renderToStaticMarkup(createElement(ReviewerTable, { stage }));
    assert.match(summary, new RegExp(`Total Pengajuan ${stage}`));
    assert.match(empty, new RegExp(`Belum ada antrean pengajuan ${stage}`));
  });
}

for (const label of ['Reviewer', 'Pembimbing']) {
  test(`tombol penetapan ${label} hanya aktif untuk draf yang siap, serta terkunci saat publikasi`, () => {
    const render = (canAssign, publication) => renderToStaticMarkup(createElement(AssignmentPublicationFooter, {
      label, canAssign, publication: { busy: false, publishing: false, ...publication },
    }));
    const action = (markup) => markup.match(/<button[^>]*aria-busy[^>]*>/)?.[0];
    assert.doesNotMatch(render(false), new RegExp(`Tetapkan ${label}`));
    assert.match(action(render(true, { canPublish: false })), / disabled=""/);
    assert.doesNotMatch(action(render(true, { canPublish: true })), / disabled=""/);
    const pending = render(true, { canPublish: true, busy: true, publishing: true });
    assert.match(action(pending), /aria-busy="true"/);
    assert.match(action(pending), / disabled=""/);
  });
}

test('draf Reviewer hanya memerlukan alasan ketika mengakhiri penugasan aktif', () => {
  const active = [{ dosen_id: 1 }];
  const draft = (ids) => ({ draf_reviewer: { aktif: active, pilihan: ids.map((dosen_id) => ({ dosen_id })) } });
  assert.equal(reviewerDraftNeedsReason(draft([])), false);
  assert.equal(reviewerDraftNeedsReason(draft([1, 2])), false);
  assert.equal(reviewerDraftNeedsReason(draft([2])), true);
});

