import { useId, useRef } from 'react';
import { IconClose, IconSearch } from '../../common/Icons.jsx';
import { MAX_GUIDANCE_SEARCH_CHARS } from '../../../utils/bimbinganLimits.js';

export default function BimbinganSearchField({ value, onChange, onClear, placeholder }) {
  const inputId = useId();
  const inputRef = useRef(null);

  function clear() {
    if (onClear) onClear();
    else onChange('');
    inputRef.current?.focus();
  }

  return (
    <div className="relative min-w-0 flex-1">
      <label htmlFor={inputId} className="sr-only">{placeholder}</label>
      <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input
        ref={inputRef}
        id={inputId}
        name="q"
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={MAX_GUIDANCE_SEARCH_CHARS}
        placeholder={placeholder}
        className="h-9 w-full rounded-xl border border-slate-900/[0.12] bg-white pl-9.5 pr-9 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-hidden focus:ring-1 focus:ring-brand"
      />
      {value && (
        <button
          type="button"
          onClick={clear}
          title="Hapus pencarian"
          aria-label="Hapus pencarian"
          className="absolute right-1.5 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          <IconClose className="size-3.5" />
        </button>
      )}
    </div>
  );
}
