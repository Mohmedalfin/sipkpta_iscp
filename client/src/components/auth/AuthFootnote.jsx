/** Catatan kecil di bawah formulir autentikasi; `className` mengatur jarak atas. */
export default function AuthFootnote({ children, className = 'mt-8' }) {
  return (
    <p className={'page-entrance-item [--entrance-delay:240ms] border-t border-line pt-2.5 sm:pt-6 text-center text-[10px] sm:text-xs leading-4 sm:leading-5 text-muted ' + className}>
      {children}
    </p>
  );
}
