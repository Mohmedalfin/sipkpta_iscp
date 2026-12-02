import { useState } from 'react';
import { useToast } from '../../../context/ToastContext.jsx';
import { useAcademicSettingsEditor } from '../../../hooks/useAcademicSettingsEditor.js';
import { useAcademicSettingsList } from '../../../hooks/useAcademicSettingsList.js';
import AcademicStatusBadge from './AcademicStatusBadge.jsx';
import { Field, FormDialog, ListState, Pager, SectionHeader, secondaryButton } from './SettingsUi.jsx';
import { IconEdit } from '../../common/Icons.jsx';

const MIN_GUIDANCE_SESSIONS = 1;
const MAX_GUIDANCE_SESSIONS = 32767;

export default function TaCompletionRulesPanel({ stage, periods }) {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const rules = useAcademicSettingsList('rules', { tahap: stage.id, page, limit: 20 });
  const form = useAcademicSettingsEditor('rules', rules.refresh, toast);
  const periodOptions = periods.data;
  const canAdd = stage.is_aktif && !periods.error && periodOptions.length > 0;

  function openCreate() {
    const period = periodOptions.find((item) => item.status_periode === 'AKTIF') ?? periodOptions[0];
    form.openCreate({ periode_akademik_id: String(period.id), minimal_bimbingan: '', is_aktif: true });
  }

  function openEdit(row) {
    form.openEdit(row.id, {
      periode_akademik_id: String(row.periode_akademik_id),
      minimal_bimbingan: String(row.minimal_bimbingan),
      is_aktif: row.is_aktif,
    });
  }

  function handleSave(event) {
    event.preventDefault();
    if (!form.editor || !stage.is_aktif) return;
    const minimum = Number(form.editor.values.minimal_bimbingan);
    if (!Number.isInteger(minimum) || minimum < MIN_GUIDANCE_SESSIONS || minimum > MAX_GUIDANCE_SESSIONS) {
      toast.error(`Isi jumlah minimal bimbingan dengan bilangan bulat antara ${MIN_GUIDANCE_SESSIONS} dan ${MAX_GUIDANCE_SESSIONS}.`);
      return;
    }
    void form.save(event, (values) => ({
      minimal_bimbingan: minimum,
      is_aktif: values.is_aktif,
      ...(form.editor.id === null && {
        tahap_akademik_id: stage.id,
        periode_akademik_id: Number(values.periode_akademik_id),
      }),
    }));
  }

  return (
    <section className="space-y-4">
      <SectionHeader
        kicker="PENYELESAIAN TA"
        title="Aturan Penyelesaian TA"
        description="Atur jumlah minimal sesi bimbingan tervalidasi untuk ACC penyelesaian TA per periode."
        addLabel="Tambah Aturan TA"
        onAdd={canAdd ? openCreate : undefined}
        onRefresh={rules.refresh}
        refreshing={rules.refreshing}
        badgeCount={rules.pagination?.total}
      />
      <ListState loading={rules.loading} error={rules.error} empty={!rules.data.length}
        emptyTitle="Belum ada aturan penyelesaian TA" onRetry={rules.refresh} />
      {!rules.loading && !rules.error && rules.data.length > 0 && (
        <div className="overflow-hidden rounded-[18px] border border-line bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="border-b border-line bg-subtle/60 text-[11px] font-bold uppercase text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Periode</th>
                  <th scope="col" className="px-4 py-3">Minimal Bimbingan</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {rules.data.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-3 font-medium text-ink">
                      {row.periode_akademik?.tahun_ajaran} {row.periode_akademik?.semester}
                    </td>
                    <td className="px-4 py-3 text-secondary">{row.minimal_bimbingan} sesi</td>
                    <td className="px-4 py-3"><AcademicStatusBadge status={row.is_aktif} size="sm" /></td>
                    <td className="px-4 py-3 text-right">
                      {row.dipakai_oleh_penyelesaian ? <span className="text-muted">Sudah dipakai</span> : (
                        <button type="button" disabled={!stage.is_aktif} onClick={() => openEdit(row)} className={secondaryButton}>
                          <IconEdit className="size-3.5" /> Ubah
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-line px-4">
            <Pager pagination={rules.pagination} onPage={setPage} unit="aturan" />
          </div>
        </div>
      )}
      <FormDialog open={Boolean(form.editor)} title={form.editor?.id ? 'Ubah Aturan Penyelesaian TA' : 'Tambah Aturan Penyelesaian TA'}
        onClose={form.close} onSubmit={handleSave} busy={form.busy} error={form.error}>
        {form.editor && (
          <div className="space-y-4">
            <Field label="Periode Akademik" name="periode_akademik_id" value={form.editor.values.periode_akademik_id}
              onChange={form.change} disabled={Boolean(form.editor.id)} required>
              {periodOptions.map((row) => (
                <option key={row.id} value={row.id}>{row.tahun_ajaran} {row.semester}</option>
              ))}
            </Field>
            <Field label="Minimal Bimbingan Tervalidasi" name="minimal_bimbingan" type="number"
              value={form.editor.values.minimal_bimbingan} onChange={form.change}
              min={MIN_GUIDANCE_SESSIONS} max={MAX_GUIDANCE_SESSIONS} required />
            <label className="flex items-center gap-2 text-xs font-semibold text-secondary">
              <input type="checkbox" name="is_aktif" checked={form.editor.values.is_aktif} onChange={form.change}
                className="size-4 rounded text-brand focus:ring-brand" />
              Aturan aktif
            </label>
          </div>
        )}
      </FormDialog>
    </section>
  );
}

