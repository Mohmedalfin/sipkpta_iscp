const rejectedDocumentStatuses = ['BELUM_OK', 'DITOLAK'];
const academicKeys = ['ipk_saat_pengajuan', 'jumlah_sks_saat_pengajuan', 'memiliki_nilai_de', 'daftar_mk_nilai_de'];
export const revisionTopicLabels = {
  judul_penelitian: 'Judul KP',
  objek_penelitian: 'Instansi dan objek KP',
  lokasi_penelitian: 'Lokasi pelaksanaan',
};

export function academicRevisionValues(detail) {
  return Object.fromEntries(academicKeys.map((key) => [key,
    key === 'memiliki_nilai_de' ? detail[key] ?? null : String(detail[key] ?? ''),
  ]));
}

export function academicRevisionPayload(values, stage) {
  const { ipk_saat_pengajuan: ipk, jumlah_sks_saat_pengajuan: sks, memiliki_nilai_de: hasLowGrade,
    daftar_mk_nilai_de: subjects } = values;
  if (ipk === '' || !Number.isFinite(Number(ipk)) || Number(ipk) < 0 || Number(ipk) > 4 ||
    sks === '' || !Number.isInteger(Number(sks)) || Number(sks) < 0 || Number(sks) > 32767 ||
    (stage === 'KP' && typeof hasLowGrade !== 'boolean') || (hasLowGrade && !subjects.trim())) return null;
  return {
    ipk_saat_pengajuan: Number(ipk),
    jumlah_sks_saat_pengajuan: Number(sks),
    ...(hasLowGrade !== null && {
      memiliki_nilai_de: hasLowGrade,
      daftar_mk_nilai_de: hasLowGrade ? subjects.trim() : null,
    }),
  };
}

export function changedFields(values, baseline) {
  return Object.fromEntries(Object.entries(values ?? {}).filter(([key, value]) =>
    String(value ?? '') !== String(baseline?.[key] ?? '')));
}

export function revisionTopicValues(data) {
  return Object.fromEntries(Object.keys(revisionTopicLabels).map((key) => [key, data?.[key] ?? '']));
}

function docType(doc) {
  return doc.persyaratan_pengajuan?.jenis_dokumen ?? doc.jenis_dokumen ?? doc;
}

export function revisionDocuments(detail, requirements, stage) {
  const current = new Map((detail.dokumen_pengajuan ?? []).filter((doc) => doc.is_terkini !== false)
    .map((doc) => [docType(doc).kode_jenis, doc]));
  const types = new Map(requirements.map((rule) => [docType(rule).kode_jenis, rule]));
  if (types.size === 0 && stage === 'KP') {
    for (const [code, doc] of current) {
      if (code) types.set(code, docType(doc));
    }
  }
  return [...types.values()].flatMap((rule) => {
    const { kode_jenis: code, nama_jenis: title, maks_ukuran_mb: limit } = docType(rule);
    const doc = current.get(code);
    if (!code || doc?.status_pemeriksaan === 'OK_LENGKAP' || (!doc && detail.status_pengajuan === 'ACC')) return [];
    const needsReplacement = rejectedDocumentStatuses.includes(doc?.status_pemeriksaan) ||
      (!doc && stage !== 'KP' && rule.is_wajib);
    return [{ code, title: title ?? code, maxMb: Number(limit) || (code.startsWith('PROPOSAL_') ? 10 : 5),
      needsReplacement, note: doc?.catatan_pemeriksaan?.trim(), filename: doc?.dokumen?.nama_file_asli }];
  });
}

export function validateRevisionPdf(file, maxMb) {
  if (!file.size || (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf'))) {
    return 'Pilih berkas PDF yang berisi dokumen.';
  }
  return file.size > maxMb * 1024 * 1024 ? `Ukuran berkas maksimal ${maxMb} MB.` : '';
}

/** Catat langkah yang sudah dikonfirmasi agar percobaan ulang tidak menulis versi yang sama. */
export async function submitAdministrativeRevision({ id, fileEntries, fields, categories, api, progress }) {
  for (const [code, file] of fileEntries) {
    if (progress.uploaded.get(code) === file) continue;
    await api.uploadDocument(id, code, file);
    progress.uploaded.set(code, file);
  }
  for (const category of categories) {
    const payload = fields[category];
    if (!Object.keys(payload).length) continue;
    try {
      await api.saveFields(id, category, payload);
    } catch (error) {
      if (error?.response?.data?.error?.code !== 'NO_REVISION') throw error;
      // KIRIM tetap memeriksa audit revisi terbaru jika respons SIMPAN sebelumnya hilang.
    }
    progress.saved[category] = { ...progress.saved[category], ...payload };
  }
  await api.send(id, categories.filter((category) => !progress.sent.has(category)), (category) => {
    progress.sent.add(category);
  });
}
