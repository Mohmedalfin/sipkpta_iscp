import { useEffect, useId, useRef, useState } from 'react';
import { IconChevronDown, IconClose } from './Icons.jsx';

export default function AnchoredPopover({ label, tone = 'warning', children }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef(null);
  const trigger = useRef(null);
  const closeButton = useRef(null);

  function closeAndFocus() {
    setOpen(false);
    trigger.current?.focus();
  }

  useEffect(() => {
    if (!open) return undefined;
    closeButton.current?.focus();
    function handleOutside(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    function handleEscape(event) {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      closeAndFocus();
    }
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div ref={root} className="relative shrink-0">
      <button ref={trigger} type="button" aria-haspopup="dialog" aria-controls={id} aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={
          'inline-flex min-h-6 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold leading-4 ' +
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ' +
          (tone === 'info' ? 'border-brand/25 bg-brand-soft text-brand-pressed hover:bg-brand/10'
            : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100')
        }>
        {label}
        <span aria-hidden="true" className={`motion-safe:transition-transform motion-safe:duration-[180ms] ${open ? 'rotate-180' : ''}`}>
          <IconChevronDown className="size-3 shrink-0" />
        </span>
      </button>
      <div id={id} role="dialog" aria-label={label} aria-hidden={!open} inert={open ? undefined : ''}
        className={`absolute right-0 top-full z-30 mt-2 w-[min(20rem,calc(100vw_-_3.5rem))] rounded-xl border border-line bg-white p-4 shadow-md motion-safe:transition-[opacity,translate] motion-safe:duration-[180ms] ${open ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-1 opacity-0'}`}>
        <button ref={closeButton} type="button" onClick={closeAndFocus} aria-label="Tutup notifikasi"
          className="absolute right-2 top-2 grid size-7 place-items-center rounded-md text-secondary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-brand">
          <IconClose className="size-4" />
        </button>
        {children}
      </div>
    </div>
  );
}
