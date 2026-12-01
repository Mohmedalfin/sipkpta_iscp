import { useState } from 'react';
import { IconClose, IconSearch } from '../common/Icons.jsx';

export default function AssignmentListSearch({ id, value, label, placeholder, onSearch }) {
  const [input, setInput] = useState(value);

  return (
    <form className="relative min-w-0" role="search" onSubmit={(event) => {
      event.preventDefault();
      onSearch(input.trim());
    }}>
      <button type="submit" aria-label={label} className="absolute inset-y-0 left-0 grid w-10 place-items-center rounded-l-xl text-muted hover:text-brand focus-visible:outline-2 focus-visible:outline-brand">
        <IconSearch className="size-4" aria-hidden="true" />
      </button>
      <input id={id} type="text" aria-label={label} maxLength={100} value={input} placeholder={placeholder}
        onChange={(event) => setInput(event.target.value)}
        className="min-h-9 w-full rounded-xl border border-slate-900/[0.12] bg-white/80 py-2 pl-10 pr-9 text-xs text-ink placeholder:text-muted transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20" />
      {input && (
        <button type="button" aria-label="Hapus pencarian" title="Hapus pencarian"
          onClick={() => { setInput(''); onSearch(''); }}
          className="absolute right-2.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-brand">
          <IconClose className="size-3" aria-hidden="true" />
        </button>
      )}
    </form>
  );
}
