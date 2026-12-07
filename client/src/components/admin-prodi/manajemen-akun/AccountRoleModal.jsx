import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { useFocusTrap } from '../../../hooks/useFocusTrap.js';
import { changeAccountRole, fetchAccount, fetchManageableRoles } from '../../../services/accountManagement.js';
import { apiErrorMessage } from '../../../services/apiError.js';
import ModalHeader from '../../common/ModalHeader.jsx';
import CustomSelect from '../../common/CustomSelect.jsx';
import { IconTrash } from '../../common/Icons.jsx';
import { QueryState } from '../../common/QueryState.jsx';
import DosenStatusBadge from '../master-dosen/DosenStatusBadge.jsx';
import { accountRoleOptions, roleLabel } from './accountPresentation.js';

function RoleActions({ account, options, canManage, mutation, portalContainerRef }) {
  const [selectedRole, setSelectedRole] = useState('');
  const manageable = new Set(options.map(({ kode_peran }) => kode_peran));
  const grantAllowed = canManage && account.status_akun === 'AKTIF' && account.status_data === 'AKTIF';
  const available = accountRoleOptions(account.roles, manageable, grantAllowed);
  const validSelection = available.some(({ value, disabled }) => value === selectedRole && !disabled);

  return <div className="space-y-4">
    <section className="space-y-2">
      <h3 className="text-sm font-bold text-ink">Role saat ini</h3>
      {!account.roles.length && <p className="text-sm text-muted">Belum memiliki role.</p>}
      {account.roles.length > 0 && <ul className="divide-y divide-line">
        {account.roles.map((code) => {
          const activeCount = code === 'REVIEWER' ? account.active_reviewer_assignments :
            code === 'PEMBIMBING' ? account.active_supervisor_assignments : 0;
          const activity = code === 'REVIEWER' ? 'penugasan review aktif' : 'bimbingan aktif';
          return <li key={code} className="flex items-center justify-between gap-3 py-2.5">
            <div><p className="text-sm font-semibold text-ink">{roleLabel(code)}</p>
              {activeCount > 0 && <p className="text-xs text-muted">Masih ada {activeCount} {activity}.</p>}
            </div>
            {manageable.has(code) && <button type="button"
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 text-xs font-semibold text-red-700 hover:text-red-900 focus-visible:outline-2 focus-visible:outline-red-700 disabled:text-muted"
              disabled={!canManage || activeCount > 0 || mutation.isPending} aria-label={`Cabut role ${roleLabel(code)}`}
              onClick={() => mutation.mutate({ code, revoke: true })}>
              <IconTrash className="size-4" aria-hidden="true" />
              {mutation.isPending && mutation.variables?.revoke && mutation.variables.code === code ? 'Mencabut…' : 'Cabut role'}
            </button>}
          </li>;
        })}
      </ul>}
      {mutation.isError && mutation.variables?.revoke && <p role="alert" className="text-sm text-red-700">
        {apiErrorMessage(mutation.error, { fallback: 'Role gagal dicabut.' })}</p>}
    </section>
    <div className="space-y-2 border-t border-line pt-4">
      <label htmlFor="account-role-choice" className="block text-sm font-bold text-ink">Tambah role</label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <CustomSelect id="account-role-choice" className="min-w-0 flex-1" value={validSelection ? selectedRole : ''} options={available}
          placeholder="Pilih role" onChange={setSelectedRole} disabled={mutation.isPending} portalContainerRef={portalContainerRef} />
        <button type="button" className="rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50"
          disabled={!validSelection || mutation.isPending}
          onClick={() => mutation.mutate({ code: selectedRole }, { onSuccess: () => setSelectedRole('') })}>
          {mutation.isPending && !mutation.variables?.revoke ? 'Menambahkan…' : 'Tambah role'}</button>
      </div>
      {!grantAllowed && <p className="text-sm text-muted">Role hanya dapat ditambahkan ke akun dosen aktif selain akun Anda sendiri.</p>}
      {mutation.isError && !mutation.variables?.revoke && <p role="alert" className="text-sm text-red-700">
        {apiErrorMessage(mutation.error, { fallback: 'Role gagal ditambahkan.' })}</p>}
    </div>
  </div>;
}

export default function AccountRoleModal({ account, onClose }) {
  const userId = account.user_id;
  const container = useRef(null);
  const { session } = useAuth();
  const toast = useToast();
  const client = useQueryClient();
  const detail = useQuery({ queryKey: ['account-management', 'detail', userId],
    queryFn: ({ signal }) => fetchAccount(userId, signal), staleTime: 0 });
  const options = useQuery({ queryKey: ['account-management', 'roles'], queryFn: ({ signal }) => fetchManageableRoles(signal) });
  const refresh = (...key) => client.invalidateQueries({ queryKey: ['account-management', ...key] });
  const mutation = useMutation({ mutationFn: (input) => changeAccountRole(userId, input), retry: false,
    async onSuccess(result) {
      toast.success(result.action === 'REVOKED' ? 'Role berhasil dicabut.' : 'Role berhasil ditambahkan.');
      await Promise.all([refresh('list'), refresh('detail', userId)]);
    },
    onError(error) {
      if (error.response?.status === 409) void refresh('detail', userId);
    },
  });
  const close = () => { if (!mutation.isPending) onClose(); };
  useEffect(() => {
    const trigger = document.activeElement;
    return () => trigger?.focus();
  }, []);
  useFocusTrap(container, true, close);

  return createPortal(<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 sm:p-4"
    onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="account-role-title" ref={container}
      className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
      <ModalHeader titleId="account-role-title" title="Kelola Role" subtitle={account.nama_lengkap} onClose={close} disabled={mutation.isPending} />
      <div className="space-y-5 overflow-y-auto p-4 sm:p-6">
        <QueryState query={detail}>{(current) => <>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
            <div><p className="font-semibold text-ink">{current.nama_lengkap}</p>
              <p className="text-xs text-muted">ID login {current.login_id}</p></div>
            <DosenStatusBadge status={current.status_akun} />
          </div>
          <QueryState query={options}>{(roles) => <RoleActions account={current} options={roles}
            canManage={session?.user?.id !== userId} portalContainerRef={container} mutation={mutation} />}</QueryState>
        </>}</QueryState>
      </div>
    </section>
  </div>, document.body);
}
