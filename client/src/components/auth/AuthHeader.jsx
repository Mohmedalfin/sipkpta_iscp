import PageTitle from '../common/PageTitle.jsx';
const ICON_TONES = Object.freeze({
  brand: 'bg-brand-soft text-brand',
  warning: 'bg-amber-100 text-amber-800',
  success: 'bg-green-100 text-green-800',
});

/** Header halaman autentikasi dengan animasi masuk bertahap; `icon` opsional untuk halaman status. */
export default function AuthHeader({ eyebrow, title, description, icon: Icon, tone = 'brand' }) {
  return (
    <header className="mb-6 3xl:mb-5">
      {Icon && (
        <span className={`page-entrance-item mb-5 grid size-12 place-items-center rounded-2xl ${ICON_TONES[tone]}`} aria-hidden="true">
          <Icon className="size-6" />
        </span>
      )}
      <p className="page-entrance-item text-xs font-semibold uppercase tracking-wider text-brand">{eyebrow}</p>
      <PageTitle size="compact" className="page-entrance-item [--entrance-delay:60ms] mt-1.5">
        {title}
      </PageTitle>
      {description && (
        <p className="page-entrance-item [--entrance-delay:120ms] mt-1.5 text-sm text-secondary">{description}</p>
      )}
    </header>
  );
}
