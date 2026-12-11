import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { buildSync } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
const { outputFiles: [bundle] } = buildSync({
  entryPoints: ['client/src/components/common/ModalSkeleton.jsx'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  packages: 'external',
  jsx: 'automatic',
  write: false,
});
const module = { exports: {} };
new Function('module', 'exports', 'require', bundle.text)(module, module.exports, require);
const { SplitModalSkeleton, StackModalSkeleton } = module.exports;

test('split skeleton keeps the 5/7 workspace columns and announces loading', () => {
  const html = renderToStaticMarkup(createElement(SplitModalSkeleton, { label: 'Memuat rincian' }));
  assert.match(html, /role="status"/);
  assert.match(html, /aria-label="Memuat rincian"/);
  assert.match(html, /lg:col-span-5/);
  assert.match(html, /lg:col-span-7/);
  assert.match(html, /motion-safe:animate-pulse/);
  assert.equal(html.match(/rounded-\[18px\]/g).length, 4);
});

test('stack skeleton renders one heading and the requested rows per section', () => {
  const html = renderToStaticMarkup(createElement(StackModalSkeleton, { label: 'Memuat riwayat', sections: [2, 4] }));
  assert.match(html, /aria-label="Memuat riwayat"/);
  assert.equal(html.match(/rounded-xl border/g).length, 6);
});
