import { useState } from 'react';
// ?inline: video ikut di dalam modul (dev dan build), sebab saat layar ini muncul server bisa saja tidak terjangkau.
import animation from '../../assets/server-down.mp4?inline';
import { IconRefresh } from './Icons.jsx';

const MINIMUM_BUSY_MS = 600;
const prefersReducedMotion = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** Pengganti isi halaman saat server tidak dapat dihubungi; sama untuk semua role. */
export default function ServerDownState({ onRetry }) {
  const [busy, setBusy] = useState(false);
  async function retry() {
    setBusy(true);
    // Jeda singkat agar tombol terlihat bekerja walau server langsung menolak sambungan.
    await Promise.all([onRetry(), new Promise((resolve) => setTimeout(resolve, MINIMUM_BUSY_MS))]);
    setBusy(false);
  }
  return (
    <section role="alert" className="flex min-h-full flex-col items-center justify-center text-center">
      <video src={animation} aria-hidden="true" muted loop playsInline preload="auto"
        autoPlay={!prefersReducedMotion()} className="size-36 mix-blend-multiply brightness-[1.03] sm:size-44" />
      <h2 className="mt-6 text-lg font-bold text-ink">Server tidak dapat dihubungi</h2>
      <p className="mt-1.5 text-sm text-secondary">
        {busy ? 'Menyambungkan ulang…' : 'Periksa koneksi Anda, lalu segarkan halaman.'}
      </p>
      <button type="button" onClick={retry} disabled={busy} aria-label="Segarkan" title="Segarkan"
        className="mt-5 grid size-12 place-items-center rounded-full border border-line bg-white text-brand shadow-xs hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60">
        <IconRefresh className={`size-5${busy ? ' motion-safe:animate-spin' : ''}`} />
      </button>
    </section>
  );
}
