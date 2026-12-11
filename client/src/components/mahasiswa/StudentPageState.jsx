import illustration from '../../assets/image.png';

export default function StudentPageState({ title, description, error = false, children }) {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-8 text-center sm:py-12">
      <img src={illustration} alt="" width={872} height={512} className="mb-4 h-auto w-36 sm:w-44" />
      <div role={error ? 'alert' : undefined}>
        <h2 className="text-lg font-extrabold text-ink sm:text-xl">{title}</h2>
        {description && <p className="mt-2 text-sm leading-relaxed text-secondary">{description}</p>}
      </div>
      {children}
    </section>
  );
}
