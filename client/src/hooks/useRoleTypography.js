import { useEffect } from 'react';

/**
 * Menandai `<html>` dengan tipografi khusus role selama komponen terpasang.
 *
 * Atribut dipasang di root (bukan pembungkus) agar modal, dialog, dan toast yang dirender lewat
 * portal di luar pohon halaman ikut memakai font yang sama. Dilepas saat unmount sehingga halaman
 * login kembali memakai font bawaan setelah keluar.
 *
 * @param {'student'|null} typography - nama tipografi, atau null untuk font bawaan
 */
export default function useRoleTypography(typography) {
  useEffect(() => {
    if (!typography) return undefined;
    const root = document.documentElement;
    root.dataset.typography = typography;
    return () => { delete root.dataset.typography; };
  }, [typography]);
}
