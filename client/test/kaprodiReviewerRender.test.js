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
const { ReviewerSummaryCards, ReviewerTable } = module.exports;

for (const stage of ['KP', 'ISCP', 'TA']) {
  test(`Kaprodi Reviewer renders summary and empty queue for ${stage}`, () => {
    const summary = renderToStaticMarkup(createElement(ReviewerSummaryCards, { stage }));
    const empty = renderToStaticMarkup(createElement(ReviewerTable, { stage }));
    assert.match(summary, new RegExp(`Total Pengajuan ${stage}`));
    assert.match(empty, new RegExp(`Belum ada antrean pengajuan ${stage}`));
  });
}

