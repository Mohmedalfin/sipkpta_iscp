import { useState } from 'react';
import { useToast } from '../../../context/ToastContext.jsx';
import { useAcademicSettingsList } from '../../../hooks/useAcademicSettingsList.js';
import { useAcademicSettingsEditor } from '../../../hooks/useAcademicSettingsEditor.js';
import ContinuationRequirementsTable from './ContinuationRequirementsTable.jsx';
import SettingsDropdownFilter from './SettingsDropdownFilter.jsx';
import {
  ListState,
  SectionHeader,
} from './SettingsUi.jsx';
import {
  IconCalendar,
  IconClose,
  IconDocumentText,
  IconFunnel,
} from '../../common/Icons.jsx';

import ContinuationRequirementDialog from './ContinuationRequirementDialog.jsx';
import {
  EXTENSION_APPLICATION,
  isConfiguredProposal,
  isExtensionDocument,
  isOtherStageProposal,
  prepareContinuationRequirement,
  proposalCodeFor,
} from './continuationRequirement.js';

const initialFilters = { page: 1, limit: 20, periode: '', pilihan_topik: '', is_wajib: '' };

export default function ContinuationRequirementsPanel({
  stageCode, sourceStage, stages, periods, jenisPengajuan = 'REGULER', onRequirementsRefresh,
}) {
  const toast = useToast();
  const [filters, setFilters] = useState(initialFilters);
  const stage = stages.data.find((row) => row.kode_tahap === stageCode);
  const isTa = stageCode === 'TA';
  const isExtension = jenisPengajuan === EXTENSION_APPLICATION;
  const proposalCode = proposalCodeFor(stageCode, stage);
  const documents = useAcademicSettingsList('documents', { page: 1, limit: 100 });
  const listedProposal = documents.data.find((doc) => doc.kode_jenis === proposalCode);
  const needsProposalSearch = Boolean(isTa && proposalCode && !documents.loading && !documents.error && !listedProposal);
  const proposalSearch = useAcademicSettingsList('documents', { search: proposalCode, limit: 100 },
    { enabled: needsProposalSearch });
  const proposal = listedProposal ?? proposalSearch.data.find((doc) => doc.kode_jenis === proposalCode);
  const proposalConfigured = isConfiguredProposal(proposal, proposalCode);
  const eligibleDocs = documents.data.filter((doc) => doc.is_aktif &&
    doc.kategori_dokumen === 'PENGAJUAN' &&
    (isExtension ? isExtensionDocument(doc) && !isOtherStageProposal(doc, stages.data, proposalCode)
      : doc.kode_jenis !== 'PROPOSAL_KP'));
  if (proposalConfigured && !eligibleDocs.some((doc) => doc.id === proposal.id)) {
    eligibleDocs.push(proposal);
  }
  const query = Object.fromEntries(Object.entries(filters).filter(([key, value]) => value !== '' && key !== 'is_wajib'));
  query.jenis_pengajuan = jenisPengajuan;
  if (filters.is_wajib) query.is_wajib = filters.is_wajib === 'WAJIB';
  if (stage) query.tahap = stage.id;
  const list = useAcademicSettingsList('requirements', query, { enabled: Boolean(stage) });
  const refreshAll = () => {
    list.refresh();
    onRequirementsRefresh?.();
  };
  const form = useAcademicSettingsEditor('requirements', refreshAll, toast);

  const displayItems = list.data;

  const filter = (name, value) =>
    setFilters((current) => ({ ...current, [name]: value, page: 1 }));

  const handleResetFilters = () => setFilters(initialFilters);

  const hasActiveFilters = Boolean(
    filters.periode || filters.pilihan_topik || filters.is_wajib
  );

  const openCreate = () => {
    const defaultPeriod = periods.data.find((p) => p.status_periode === 'AKTIF') || periods.data[0];
    const defaultDoc = eligibleDocs.find((doc) => doc.kode_jenis === proposalCode) || eligibleDocs[0];
    form.openCreate({
      periode_akademik_id: defaultPeriod ? String(defaultPeriod.id) : '',
      tahap_akademik_id: stage?.id ? String(stage.id) : '',
      jenis_pengajuan: jenisPengajuan,
      pilihan_topik: 'BARU',
      jenis_dokumen_id: defaultDoc ? String(defaultDoc.id) : '',
      is_wajib: true,
      boleh_gunakan_dokumen_sebelumnya: false,
      petunjuk: '',
      urutan_tampil: '1',
    });
  };

  const edit = (row) =>
    form.openEdit(row.id, {
      id: row.id,
      periode_akademik_id: String(row.periode_akademik_id),
      tahap_akademik_id: String(row.tahap_akademik_id),
      pilihan_topik: row.pilihan_topik,
      jenis_dokumen_id: String(row.jenis_dokumen_id),
      documentName: row.jenis_dokumen?.nama_jenis,
      documentCode: row.jenis_dokumen?.kode_jenis,
      is_wajib: row.is_wajib,
      boleh_gunakan_dokumen_sebelumnya: row.boleh_gunakan_dokumen_sebelumnya,
      is_aktif: row.is_aktif,
      petunjuk: row.petunjuk || '',
      urutan_tampil: String(row.urutan_tampil),
    });

  const prepare = (values) => prepareContinuationRequirement(values, {
    stageId: stage.id,
    proposalCode,
    documentCode: values.documentCode ?? eligibleDocs.find((doc) => doc.id === Number(values.jenis_dokumen_id))?.kode_jenis,
    isEditing: form.editor.id !== null,
    jenisPengajuan,
  });

  const periodName = (id) => {
    const period = periods.data.find((row) => row.id === id);
    return period ? `Semester ${period.semester} ${period.tahun_ajaran}` : `Periode #${id}`;
  };

  const handleSave = (event) => {
    event.preventDefault();
    if (!ready || !form.editor) return;
    const { urutan_tampil } = form.editor.values;
    const orderNum = Number(urutan_tampil);
    if (!Number.isInteger(orderNum) || orderNum < 1 || orderNum > 32767) {
      toast.error('Urutan tampil harus berupa bilangan bulat antara 1 dan 32767.');
      return;
    }
    form.save(event, prepare);
  };

  const refresh = () => {
    stages.refresh();
    periods.refresh();
    documents.refresh();
    if (needsProposalSearch) proposalSearch.refresh();
    if (stage) refreshAll();
  };
  const referenceError = periods.error || stages.error || documents.error || proposalSearch.error;
  const referenceLoading = periods.loading || stages.loading || documents.loading || proposalSearch.loading;
  const ready = isExtension
    ? Boolean(stage?.is_aktif && eligibleDocs.length && periods.data.length && !referenceError)
    : isTa
    ? Boolean(stage?.is_aktif && proposalConfigured && periods.data.length && !referenceError && !referenceLoading)
    : Boolean(stage && eligibleDocs.length);
  const pendingNotice = isTa && !isExtension && !referenceError && !referenceLoading && (
    !stage ? 'Master Tahap Akademik TA belum tersedia.'
      : !stage.is_aktif ? 'Tahap Akademik TA belum aktif.'
        : !proposalCode ? 'Kode proposal TA belum valid pada konfigurasi server.'
          : !proposalConfigured ? `Siapkan master dokumen ${proposalCode} yang aktif, berformat PDF, dan berukuran 1 sampai 10 MB.`
            : !periods.data.length ? 'Siapkan periode akademik sebelum menambah persyaratan.' : ''
  );

  return (
    <div className="space-y-5">
      {/* ================= 1. SECTION HEADER ================= */}
      <SectionHeader
        title={isExtension ? `Persyaratan Dokumen Perpanjangan ${stageCode}`
          : isTa ? 'Persyaratan Dokumen Tugas Akhir (TA)' : 'Persyaratan Dokumen Capstone Project (ISCP)'}
        description={isExtension
          ? `Kelola berkas wajib dan opsional perpanjangan ${stageCode} per periode dan jalur Baru atau Lanjut.`
          : `Kelola berkas wajib dan opsional pengajuan ${stageCode} per periode dan jalur Baru atau Lanjut.`}
        onAdd={ready ? openCreate : undefined}
        addLabel={`Tambah Persyaratan ${stageCode}`}
        onRefresh={refresh}
        refreshing={list.refreshing || referenceLoading}
        badgeCount={list.pagination?.total_items ?? displayItems.length}
        kicker={isExtension ? `PERPANJANGAN ${stageCode}` : `PERSYARATAN ${stageCode}`}
      />

      {pendingNotice && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">{pendingNotice}</p>}

      {referenceError && (
        <div className="rounded-[16px] border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-800">
          Pilihan master referensi (periode/tahap/dokumen) belum dapat dimuat lengkap. Segarkan halaman jika ingin menambahkan data baru.
        </div>
      )}

      {/* ================= 2. TOOLBAR FILTER (100% Konsisten dengan RequirementsPanel) ================= */}
      <div className="rounded-[18px] border border-slate-900/[0.08] bg-white/75 backdrop-blur-sm p-4 sm:p-5 shadow-none space-y-3.5 relative z-20">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Sisi Kiri: Filter Dropdowns */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 flex-1 flex-wrap">
            {/* Filter Dropdown Periode */}
            <SettingsDropdownFilter
              value={filters.periode}
              onChange={(val) => filter('periode', val)}
              icon={IconCalendar}
              placeholder="Semua Periode"
              minWidth="w-full sm:w-44"
              options={[
                { value: '', label: 'Semua Periode' },
                ...periods.data.map((row) => ({
                  value: row.id,
                  label: `Semester ${row.semester} ${row.tahun_ajaran}`,
                })),
              ]}
            />

            {/* Filter Dropdown Jalur Topik */}
            <SettingsDropdownFilter
              value={filters.pilihan_topik}
              onChange={(val) => filter('pilihan_topik', val)}
              icon={IconFunnel}
              placeholder="Semua Jalur Topik"
              minWidth="w-full sm:w-40"
              options={[
                { value: '', label: 'Semua Jalur Topik' },
                { value: 'BARU', label: 'Jalur Baru' },
                { value: 'LANJUT', label: 'Jalur Lanjut' },
              ]}
            />

            {/* Filter Dropdown Keharusan Dokumen */}
            <SettingsDropdownFilter
              value={filters.is_wajib}
              onChange={(val) => filter('is_wajib', val)}
              icon={IconDocumentText}
              placeholder="Semua Keharusan"
              minWidth="w-full sm:w-40"
              options={[
                { value: '', label: 'Semua Keharusan' },
                { value: 'WAJIB', label: 'Dokumen Wajib' },
                { value: 'OPSIONAL', label: 'Dokumen Opsional' },
              ]}
            />
          </div>

          {/* Sisi Kanan: Reset Filter */}
          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 min-h-[36px]">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50/70 transition-colors cursor-pointer"
                title="Reset semua filter persyaratan"
              >
                <IconClose className="size-3" />
                <span>Reset Filter</span>
              </button>
            )}
          </div>
        </div>

        {/* Baris Informasi Hasil / Active Filter Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-900/[0.04] text-[11px] text-muted">
          <div>
            <span>Menampilkan hasil: </span>
            <strong className="text-ink font-semibold">
              {displayItems.length} persyaratan {stageCode}
            </strong>
            {hasActiveFilters && (
              <span className="text-slate-500 ml-1">
                (difilter)
              </span>
            )}
          </div>

          {hasActiveFilters && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-muted">Filter aktif:</span>
              {filters.periode && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-soft text-brand font-medium">
                  Periode: {periods.data.find((p) => p.id === filters.periode)?.tahun_ajaran || 'Terpilih'}
                </span>
              )}
              {filters.pilihan_topik && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-soft text-brand font-medium">
                  Topik: {filters.pilihan_topik === 'BARU' ? 'Jalur Baru' : 'Jalur Lanjut'}
                </span>
              )}
              {filters.is_wajib && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-soft text-brand font-medium">
                  Keharusan: {filters.is_wajib === 'WAJIB' ? 'Wajib' : 'Opsional'}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ================= 3. FEEDBACK STATES ================= */}
      <ListState
        loading={list.loading || stages.loading}
        error={list.error}
        empty={Boolean(stage) && !displayItems.length}
        emptyTitle={`Tidak Ada Persyaratan ${stageCode}`}
        emptyMessage="Belum ada data persyaratan yang sesuai dengan filter yang dipilih."
        onRetry={list.refresh}
      />

      {!list.loading && !list.error && displayItems.length > 0 && (
        <ContinuationRequirementsTable isExtension={isExtension} items={displayItems} stageCode={stageCode} sourceStage={sourceStage}
          periodName={periodName} ready={ready} onEdit={edit} pagination={list.pagination}
          onPage={(page) => setFilters((current) => ({ ...current, page }))} />
      )}

      <ContinuationRequirementDialog isExtension={isExtension} form={form} stageCode={stageCode} sourceStage={sourceStage}
        periods={periods} eligibleDocs={eligibleDocs} proposalCode={proposalCode} handleSave={handleSave} />
    </div>
  );
}
