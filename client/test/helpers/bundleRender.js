import { buildSync } from 'esbuild';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);

/** Membundel satu modul JSX (aset .webp jadi data URL) lalu mengembalikan exports-nya. */
export function loadBundled(entry) {
  const { outputFiles } = buildSync({
    entryPoints: [resolve(entry)], bundle: true, write: false, format: 'cjs', platform: 'node',
    jsx: 'automatic', logLevel: 'error', define: { 'import.meta.env': '{}' }, loader: { '.webp': 'dataurl', '.jsx': 'jsx' }, external: ['react', 'react-dom', 'react/jsx-runtime'],
  });
  const module = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(module, module.exports, require);
  return module.exports;
}

/** Menjalankan `fn` dengan Date.now dibekukan agar teks "N hari lagi" stabil. */
export function withFrozenNow(iso, fn) {
  const original = Date.now;
  Date.now = () => new Date(iso).getTime();
  try { return fn(); } finally { Date.now = original; }
}

/** Mengganti data URL ilustrasi agar golden file tidak membengkak. */
export const normalizeMarkup = (html) => html.replace(/src="data:image\/webp;base64,[^"]*"/g, 'src="[illustration]"');
