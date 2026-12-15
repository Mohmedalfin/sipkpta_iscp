import {
  IconAcademicCap, IconBriefcase, IconCalendar, IconCalendarClock,
  IconClipboardCheck, IconCube, IconDatabase, IconDocumentText,
} from '../components/common/Icons.jsx';

export const ACADEMIC_SETTINGS_PATH = '/admin-prodi/pengaturan-akademik';

const tabs = [
  { key: 'periode', label: 'Periode Akademik', icon: IconCalendar },
  { key: 'jadwal', label: 'Jadwal Proses', icon: IconCalendarClock },
  { key: 'kurikulum', label: 'Master Kurikulum', icon: IconAcademicCap },
  { key: 'tahap', label: 'Tahap Akademik', icon: IconDatabase },
  { key: 'dokumen', label: 'Jenis Dokumen', icon: IconDocumentText },
  { key: 'persyaratan', label: 'Persyaratan KP', icon: IconBriefcase },
  { key: 'iscp', label: 'Persyaratan ISCP', icon: IconCube },
  { key: 'ta', label: 'Persyaratan TA', icon: IconAcademicCap },
  { key: 'perpanjangan', label: 'Perpanjangan', icon: IconClipboardCheck },
];

const tabKeys = new Set(tabs.map(({ key }) => key));

export function readAcademicSettingsTab(search) {
  const selected = new URLSearchParams(search).get('tab');
  return tabKeys.has(selected) ? selected : tabs[0].key;
}

export const ACADEMIC_SETTINGS_ITEMS = tabs.map(({ key, label, icon }) => ({
  label,
  icon,
  to: `${ACADEMIC_SETTINGS_PATH}?tab=${key}`,
  isActive: ({ pathname, search }) => pathname.replace(/\/$/, '') === ACADEMIC_SETTINGS_PATH &&
    readAcademicSettingsTab(search) === key,
}));
