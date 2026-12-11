import { useEffect, useState } from 'react';
import CustomSelect from '../../common/CustomSelect.jsx';
import RefreshButton from '../../common/RefreshButton.jsx';
import BimbinganSearchField from './BimbinganSearchField.jsx';
import { guidanceButtonClass } from './BimbinganNavigation.jsx';

export default function BimbinganRosterToolbar({
  keyword, onSearch, period, periods, onPeriodChange, onRefresh, refreshing,
}) {
  const [search, setSearch] = useState(keyword);

  useEffect(() => {
    setSearch(keyword);
  }, [keyword]);

  function submitSearch(event) {
    event.preventDefault();
    const trimmed = search.trim();
    setSearch(trimmed);
    onSearch(trimmed);
  }

  function clearSearch() {
    setSearch('');
    if (keyword) onSearch('');
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-[18px] border border-line bg-white p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
      <form role="search" className="flex min-w-0 items-center gap-2 lg:w-full lg:max-w-md" onSubmit={submitSearch}>
        <BimbinganSearchField value={search} onChange={setSearch} onClear={clearSearch} placeholder="Cari nama atau NIM…" />
        <button type="submit" className={guidanceButtonClass}>Cari</button>
      </form>
      <div className="flex min-w-0 items-center gap-2">
        <div className="min-w-0 flex-1 lg:w-52 lg:flex-none">
          <label htmlFor="bimbingan-roster-period" className="sr-only">Periode akademik</label>
          <CustomSelect id="bimbingan-roster-period" value={period} options={periods}
            onChange={onPeriodChange} placeholder="Semua periode" />
        </div>
        <RefreshButton title="Segarkan daftar mahasiswa" onRefresh={onRefresh} refreshing={refreshing} />
      </div>
    </div>
  );
}
