import { IconClose } from './Icons.jsx';
import ContentState from './ContentState.jsx';

/**
 * Komponen Standar Empty State untuk Seluruh Tabel SIPKITA
 * Menangani 2 kondisi:
 * 1. Filter aktif menghasilkan 0 data -> Ikon pencarian, teks filter tidak cocok, dan tombol reset filter.
 * 2. Data kosong alami dari server -> Ikon domain kontekstual, teks data kosong, tanpa tombol reset.
 *
 * @param {object} props
 * @param {number} props.colSpan - Jumlah kolom tabel
 * @param {boolean} [props.hasActiveFilter=false] - True jika ada filter/pencarian aktif
 * @param {Function} [props.onResetFilter] - Callback saat tombol Reset diklik
 * @param {React.ReactNode} [props.icon] - Ikon kustom saat data kosong alami
 * @param {string} [props.title='Belum ada data'] - Judul saat data kosong alami
 * @param {string} [props.filteredTitle='Tidak ada data yang sesuai'] - Judul saat filter aktif
 * @param {string} [props.description='Saat ini belum ada data yang tersedia.'] - Deskripsi data kosong alami
 * @param {string} [props.filteredDescription='Coba sesuaikan kata kunci pencarian atau ubah filter yang diterapkan.'] - Deskripsi saat filter aktif
 * @param {string} [props.resetLabel='Reset Filter Pencarian'] - Label tombol reset
 */
export default function TableEmptyState({
  colSpan,
  hasActiveFilter = false,
  onResetFilter,
  icon,
  title = 'Belum ada data',
  filteredTitle = 'Tidak ada data yang sesuai',
  description = 'Saat ini belum ada data yang tersedia.',
  filteredDescription = 'Coba sesuaikan kata kunci pencarian atau ubah filter yang diterapkan.',
  resetLabel = 'Reset Filter Pencarian',
}) {
  const displayTitle = hasActiveFilter ? filteredTitle : title;
  const displayDescription = hasActiveFilter ? filteredDescription : description;

  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-14 text-center">
        <ContentState
          title={displayTitle}
          description={displayDescription}
          icon={hasActiveFilter ? undefined : icon}
          onAction={hasActiveFilter ? onResetFilter : undefined}
          actionLabel={resetLabel}
          actionIcon={<IconClose className="size-3" aria-hidden="true" />}
        />
      </td>
    </tr>
  );
}

/**
 * Komponen Standar Error State di Dalam Baris Tabel
 * Ditampilkan saat data tabel gagal dimuat dari server
 *
 * @param {object} props
 * @param {number} props.colSpan - Jumlah kolom tabel
 * @param {string} [props.title='Gagal Memuat Data'] - Judul error
 * @param {string} [props.error='Terjadi kesalahan saat memuat data dari server.'] - Pesan error
 * @param {Function} [props.onRetry] - Handler tombol coba lagi
 */
export function TableErrorState({
  colSpan,
  title = 'Gagal Memuat Data',
  error = 'Terjadi kesalahan saat memuat data dari server.',
  onRetry,
  retrying,
}) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-14 text-center">
        <ContentState error title={title} description={error} onAction={onRetry} busy={retrying} />
      </td>
    </tr>
  );
}
