import AuthBrandPanel from './AuthBrandPanel.jsx';

/** Kerangka halaman autentikasi: panel identitas + area formulir. */
export default function AuthLayout({ children }) {
  return (
    <main className="min-h-dvh h-dvh lg:h-auto overflow-hidden lg:overflow-visible bg-brand flex flex-col justify-between lg:grid lg:grid-cols-[58%_42%] xl:grid-cols-[60%_40%]">
      <AuthBrandPanel />
      <section className="flex flex-1 flex-col justify-center bg-grid-canvas px-5 py-4 sm:px-10 sm:py-10 lg:min-h-screen lg:px-12 xl:px-14 rounded-t-[28px] sm:rounded-t-none lg:rounded-tl-[48px] xl:rounded-tl-[56px] shadow-lg lg:shadow-sm" aria-label="Form autentikasi">
        <div className="w-full max-w-[420px] mx-auto">
          {children}
        </div>
      </section>
    </main>
  );
}
