import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Animasi "server mati" ikut di dalam bundel agar tetap tampil saat jaringan putus.
    assetsInlineLimit: (file) => (file.endsWith('.mp4') ? true : undefined),
  },
});
