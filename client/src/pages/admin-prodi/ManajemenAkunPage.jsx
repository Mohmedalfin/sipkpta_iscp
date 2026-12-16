import PageTitle from '../../components/common/PageTitle.jsx';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import AccountRoleModal from '../../components/admin-prodi/manajemen-akun/AccountRoleModal.jsx';
import AccountTable from '../../components/admin-prodi/manajemen-akun/AccountTable.jsx';
import CustomSelect from '../../components/common/CustomSelect.jsx';
import { IconClose, IconSearch, IconSpinner } from '../../components/common/Icons.jsx';
import RefreshButton from '../../components/common/RefreshButton.jsx';
import { fetchAccounts } from '../../services/accountManagement.js';
import { apiErrorMessage } from '../../services/apiError.js';

const statusOptions = [
  { value: '', label: 'Semua status' },
  { value: 'AKTIF', label: 'Aktif' },
  { value: 'NONAKTIF', label: 'Nonaktif' },
];
const initialFilters = { page: 1, search: '', status: '' };
const SEARCH_DELAY_MS = 300;

export default function ManajemenAkunPage() {
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState(initialFilters);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const searchTimer = useRef(null);
  const searchField = useRef(null);
  const accounts = useQuery({ queryKey: ['account-management', 'list', filters],
    queryFn: ({ signal }) => fetchAccounts({ type: 'DOSEN', page: filters.page, limit: 20,
      search: filters.search, status: filters.status || undefined }, signal) });
  const refresh = () => accounts.refetch({ cancelRefetch: false });
  const searching = searchInput.trim() !== filters.search || (accounts.isFetching && Boolean(filters.search));

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  function updateSearch(value) {
    clearTimeout(searchTimer.current);
    setSearchInput(value);
    const search = value.trim();
    if (search === filters.search) return;
    const applySearch = () => setFilters((current) => ({ ...current, search, page: 1 }));
    if (search) searchTimer.current = setTimeout(applySearch, SEARCH_DELAY_MS);
    else applySearch();
  }

  function resetFilters() {
    clearTimeout(searchTimer.current);
    setSearchInput('');
    setFilters(initialFilters);
  }

  return <div className="mx-auto w-full max-w-7xl 2xl:max-w-screen-2xl space-y-6">
    <header className="border-b border-slate-900/[0.06] pb-5">
      <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Portal Administrasi</span>
      <PageTitle className="mt-1">Manajemen Akun</PageTitle>
      <p className="mt-1 text-xs text-secondary sm:text-sm">Kelola role Reviewer, Pembimbing, dan Kaprodi pada akun dosen.</p>
    </header>
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
      <div role="search" className="relative min-w-0 flex-1 sm:max-w-md">
        <label htmlFor="account-search" className="sr-only">Cari akun dosen</label>
        {searching ? <IconSpinner className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-brand motion-safe:animate-spin" /> :
          <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />}
        <input ref={searchField} id="account-search" type="text" value={searchInput} maxLength={150} onChange={(event) => updateSearch(event.target.value)}
          placeholder="Cari nama, kode dosen, NIDN, atau ID login" className="w-full rounded-xl border border-slate-900/[0.12] bg-white/80 py-2 pl-10 pr-9 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20" />
        {searchInput && <button type="button" aria-label="Hapus pencarian" title="Hapus pencarian" onClick={() => {
          updateSearch('');
          searchField.current?.focus();
        }}
          className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-brand">
          <IconClose className="size-3" />
        </button>}
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="account-status" className="sr-only">Status akun</label>
        <CustomSelect id="account-status" className="min-w-36 flex-1" value={filters.status} placeholder="Semua status" options={statusOptions}
          onChange={(status) => setFilters((current) => ({ ...current, status, page: 1 }))} />
        <RefreshButton refreshing={accounts.isFetching} onRefresh={refresh} />
      </div>
    </div>
    <AccountTable data={accounts.data} loading={accounts.isPending} refreshing={accounts.isFetching}
      error={accounts.isError ? apiErrorMessage(accounts.error, { fallback: 'Daftar akun gagal dimuat.' }) : ''}
      onRetry={refresh} filtered={Boolean(filters.search || filters.status)} onReset={resetFilters}
      onOpen={setSelectedAccount} onPageChange={(page) => setFilters((current) => ({ ...current, page }))} />
    {selectedAccount && <AccountRoleModal key={selectedAccount.user_id} account={selectedAccount} onClose={() => setSelectedAccount(null)} />}
  </div>;
}
