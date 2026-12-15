export const ACADEMIC_SETTINGS_QUERY = 'academic-settings';
export const ACADEMIC_SETTINGS_UPDATED = 'konfigurasi.akademik.updated';

const requirementFilters = {
  periode: 'periode_akademik_id', tahap: 'tahap_akademik_id', jenis_pengajuan: 'jenis_pengajuan',
  pilihan_topik: 'pilihan_topik', jenis_dokumen: 'jenis_dokumen_id',
};

const dependencies = {
  periods: ['periods', 'schedules', 'availability'],
  schedules: ['schedules', 'periods', 'availability'],
  stages: ['stages'],
  documents: ['documents', 'requirements'],
  requirements: ['requirements'],
  curriculum: ['curriculum'],
};

export function academicSettingsKey(resource, params = {}) {
  const filters = Object.fromEntries(Object.entries(params).filter(([key, value]) =>
    value != null && value !== '' && (key !== 'page' || value !== 1)));
  return [ACADEMIC_SETTINGS_QUERY, resource, filters];
}

export function academicSettingsChange(resource, row) {
  return {
    type: ACADEMIC_SETTINGS_UPDATED, resource_type: resource, resource_id: row.id,
    ...(resource === 'requirements' && {
      periode_akademik_id: row.periode_akademik_id, tahap_akademik_id: row.tahap_akademik_id,
      jenis_pengajuan: row.jenis_pengajuan, pilihan_topik: row.pilihan_topik, jenis_dokumen_id: row.jenis_dokumen_id,
    }),
  };
}

export function academicSettingsQueryAffected(queryKey, event) {
  const [family, resource, params = {}] = queryKey;
  if (family !== ACADEMIC_SETTINGS_QUERY || event.type !== ACADEMIC_SETTINGS_UPDATED ||
      !Object.hasOwn(dependencies, event.resource_type) || !dependencies[event.resource_type].includes(resource)) return false;
  if (resource !== 'requirements') return true;
  if (event.resource_type === 'documents') {
    return !params.jenis_dokumen || Number(params.jenis_dokumen) === event.resource_id;
  }
  // Scope these hints by immutable fields; mutable filters can gain or lose the edited row.
  return Object.entries(requirementFilters).every(([param, field]) =>
    params[param] == null || event[field] == null || String(params[param]) === String(event[field]));
}
