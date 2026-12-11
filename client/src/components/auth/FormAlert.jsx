/** Pesan error tingkat formulir pada halaman autentikasi. */
export default function FormAlert({ children }) {
  if (!children) return null;
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm 3xl:py-2.5 3xl:text-xs text-danger" role="alert">
      {children}
    </div>
  );
}
