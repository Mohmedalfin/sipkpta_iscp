/** Tombol aksi utama formulir autentikasi dengan indikator proses. */
export default function AuthSubmitButton({ pending, pendingLabel, disabled = false, children }) {
  return (
    <button type="submit" className="primary-button" disabled={pending || disabled} aria-busy={pending}>
      {pending && <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" aria-hidden="true" />}
      {pending ? pendingLabel : children}
    </button>
  );
}
