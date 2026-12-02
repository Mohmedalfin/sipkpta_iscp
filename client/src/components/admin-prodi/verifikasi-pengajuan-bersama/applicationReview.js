const COMPLETE = 'OK_LENGKAP';
const REVISION = 'BELUM_OK';

export function getReviewAvailability(detail, stage) {
  const isTa = stage === 'TA';
  const requirements = detail?.requirements ?? [];
  const currentRequirementIds = new Set(requirements.map((rule) => rule.id));
  const docs = (detail?.dokumen_pengajuan ?? []).filter((doc) =>
    !isTa || currentRequirementIds.has(doc.persyaratan_pengajuan_id),
  );
  const isPending = detail?.status_pengajuan === 'DIAJUKAN' && !detail.is_locked;
  const fileStatus = detail?.status_pemeriksaan_berkas;
  const gradeStatus = detail?.status_pemeriksaan_akademik;
  const dataVerified = detail?.mahasiswa?.verifikasi_data_diri?.status_verifikasi === 'TERVERIFIKASI';
  const recheckFiles = isTa && detail?.status_pengajuan === 'ACC' && !detail.is_locked &&
    (fileStatus !== COMPLETE || docs.some((doc) => doc.status_pemeriksaan !== COMPLETE));

  return {
    docs,
    isPending,
    dataVerified,
    canReviewFiles: (isPending || recheckFiles) && (!isTa || fileStatus !== REVISION),
    canReviewGrades: isPending && (!isTa || gradeStatus !== REVISION),
    canAcc: isPending && fileStatus === COMPLETE && gradeStatus === COMPLETE && (!isTa || dataVerified),
  };
}

export function buildDocumentReview(docs, fileReviews, { explicit = false } = {}) {
  if (!docs.length) return { error: 'Belum ada dokumen untuk diperiksa.' };

  if (explicit && docs.some(({ id }) => ![COMPLETE, REVISION].includes(fileReviews[id]?.status))) {
    return { error: 'Tentukan hasil pemeriksaan untuk setiap berkas terlebih dahulu.' };
  }
  if (explicit && docs.some(({ id }) => fileReviews[id]?.status === REVISION && !fileReviews[id]?.catatan?.trim())) {
    return { error: 'Isi catatan untuk setiap berkas yang perlu direvisi.' };
  }

  const dokumen = docs.map(({ id }) => {
    const review = fileReviews[id];
    return review?.status === REVISION
      ? { id, status: REVISION, catatan: review.catatan?.trim() || 'Perlu perbaikan berkas.' }
      : { id, status: COMPLETE };
  });
  const needsRevision = dokumen.some((item) => item.status === REVISION);
  return {
    payload: {
      status: needsRevision ? REVISION : COMPLETE,
      catatan: needsRevision ? 'Terdapat berkas persyaratan yang perlu diperbaiki.' : null,
      dokumen,
    },
  };
}

