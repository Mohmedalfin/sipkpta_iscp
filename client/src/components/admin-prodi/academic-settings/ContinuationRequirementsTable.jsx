import AcademicStatusBadge from './AcademicStatusBadge.jsx';
import { IconEdit } from '../../common/Icons.jsx';
import { Pager, SettingsTable } from './SettingsUi.jsx';

export default function ContinuationRequirementsTable({
  items, stageCode, sourceStage, isExtension = false, periodName, ready, onEdit, pagination, onPage,
}) {
  return (
    <div className="overflow-hidden rounded-[20px] border border-slate-900/[0.08] bg-white shadow-2xs">
      <SettingsTable wide>
        <thead>
          <tr className="border-b border-slate-900/[0.06] bg-slate-50/75 text-[11px] font-bold uppercase tracking-wider text-muted">
            <th scope="col">Dokumen & Keharusan</th>
            <th scope="col">Target Pengajuan</th>
            <th scope="col">Urutan</th>
            <th scope="col">Status</th>
            <th scope="col">Petunjuk Pengunggahan</th>
            <th scope="col" className="text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-900/[0.06] text-xs">
          {items.map((row) => (
            <tr
              key={row.id}
              className="hover:bg-slate-50/70 transition-colors duration-150"
            >
              {/* 1. Dokumen & Keharusan */}
              <td className="align-middle">
                <div className="text-xs font-semibold text-ink">
                  {row.jenis_dokumen?.nama_jenis || `Dokumen #${row.jenis_dokumen_id}`}
                </div>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <AcademicStatusBadge regular status={row.is_wajib ? 'WAJIB' : 'OPSIONAL'} size="sm" />
                  {row.boleh_gunakan_dokumen_sebelumnya && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {isExtension ? 'Guna Ulang Berkas Sebelumnya' : `Guna Ulang Dari ${sourceStage}`}
                    </span>
                  )}
                  {row.jenis_dokumen?.kode_jenis && (
                    <span className="font-mono text-[11px] text-muted">
                      ({row.jenis_dokumen.kode_jenis})
                    </span>
                  )}
                </div>
              </td>

              {/* 2. Target Pengajuan */}
              <td className="align-middle whitespace-nowrap text-secondary">
                <div className="text-xs text-slate-800">
                  {periodName(row.periode_akademik_id)}
                </div>
                <div className="text-[11px] text-muted mt-0.5">
                  {stageCode} • {row.jenis_pengajuan} / {row.pilihan_topik === 'BARU' ? 'Jalur Baru' : 'Jalur Lanjut'}
                </div>
              </td>

              {/* 3. Urutan Form */}
              <td className="align-middle whitespace-nowrap">
                <span className="text-xs text-slate-700">
                  #{row.urutan_tampil}
                </span>
              </td>

              {/* 4. Status */}
              <td className="align-middle whitespace-nowrap">
                <AcademicStatusBadge regular status={row.is_aktif} />
              </td>

              {/* 5. Petunjuk Pengunggahan */}
              <td className="align-middle text-secondary max-w-[220px]">
                {row.petunjuk ? (
                  <span className="text-[11px] text-muted truncate block" title={row.petunjuk}>
                    {row.petunjuk}
                  </span>
                ) : (
                  <span className="text-slate-300 text-xs">—</span>
                )}
              </td>

              {/* 6. Aksi */}
              <td className="align-middle text-right whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => onEdit(row)}
                  disabled={!ready}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:text-brand hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Ubah petunjuk, keharusan, atau urutan tampil"
                >
                  <IconEdit className="size-3.5 text-slate-500" />
                  <span>Ubah</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </SettingsTable>
      <div className="border-t border-line px-6">
        <Pager
          pagination={pagination}
          onPage={onPage}
          unit="persyaratan"
        />
      </div>
    </div>
  );
}
