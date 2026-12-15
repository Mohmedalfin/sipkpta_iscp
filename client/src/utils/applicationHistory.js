const applicationLabels = {
  DRAFT: 'Draf dibuat',
  DIAJUKAN: 'Pengajuan dikirim',
  ACC: 'Pengajuan disetujui',
  TIDAK_ACC: 'Pengajuan ditolak',
};

const categoryLabels = {
  BERKAS: 'berkas',
  NILAI: 'data akademik',
};

function statusTitle(event, examiner) {
  const { jenis_status: category, status_sesudah: status, status_sebelum: previous } = event;
  if (category === 'PENGAJUAN' && applicationLabels[status]) return applicationLabels[status];
  const label = categoryLabels[category];
  if (label) {
    if (status === 'BELUM_OK') return `${examiner} meminta perbaikan ${label}`;
    if (status === 'OK_LENGKAP') return `${examiner} menyetujui ${label}`;
    if (status === 'BELUM_DIPERIKSA' && previous === 'BELUM_OK') return `Perbaikan ${label} dikirim`;
  }
  const readable = (status ?? '').toLowerCase().replaceAll('_', ' ');
  return label && readable ? `Status ${label} · ${readable}` : 'Status pengajuan diperbarui';
}

/** Menyatukan riwayat pemeriksaan dan review dari detail KP atau API riwayat ISCP/TA. */
export function buildApplicationHistory(events = [], assignments = [], examiner = 'Admin Prodi') {
  const statuses = events.map((event) => ({
    key: `status-${event.id}`, id: event.id, title: statusTitle(event, examiner),
    at: event.created_at, note: event.catatan,
  }));
  const reviewEvents = assignments.flatMap((assignment) => {
    const name = assignment.dosen?.nama_lengkap ?? assignment.reviewer?.nama_lengkap ?? 'Dosen Reviewer';
    const reviews = assignment.review_proposal?.riwayat_review ?? assignment.riwayat ?? [];
    return reviews.map((review) => ({
      key: `review-${review.id}`, id: review.id,
      title: review.hasil_review === 'LAYAK' ? 'Reviewer menyatakan proposal layak'
        : review.hasil_review === 'TIDAK_LAYAK' ? 'Reviewer meminta revisi proposal' : 'Hasil review proposal diperbarui',
      at: review.reviewed_at, note: review.catatan_reviewer, actor: name,
    }));
  });
  return [...statuses, ...reviewEvents].sort((a, b) =>
    (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0) ||
    String(b.id).localeCompare(String(a.id), 'id', { numeric: true }));
}
