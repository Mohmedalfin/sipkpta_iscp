import { Link } from "react-router-dom";
import {
  IconArrowRight,
  IconCalendar,
  IconClock,
  IconCube,
} from "../../common/Icons.jsx";

/**
 * Format tanggal ringkas Indonesia: misal "1 Feb 2027" atau "15 Mar 2027, 23.59 WIB"
 */
function formatShortDate(isoString, includeTime = false) {
  if (!isoString) return "-";
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "-";

    const dateOptions = {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    };

    if (includeTime) {
      return (
        new Intl.DateTimeFormat("id-ID", {
          ...dateOptions,
          hour: "2-digit",
          minute: "2-digit",
        }).format(date) + " WIB"
      );
    }

    return new Intl.DateTimeFormat("id-ID", dateOptions).format(date);
  } catch {
    return "-";
  }
}

/**
 * Menghitung sisa hari hingga tanggal selesai
 */
function calculateRemainingDays(tglSelesai) {
  if (!tglSelesai) return null;
  try {
    const end = new Date(tglSelesai).getTime();
    const now = Date.now();
    const diffMs = end - now;
    if (diffMs <= 0) return 0;
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  } catch {
    return null;
  }
}

/**
 * Komponen Banner Status Jadwal, Periode Akademik & Prasyarat Terintegrasi ISCP (Bento Card)
 * Mengadopsi visual style modern:
 * 1. Baris Atas: Ikon kotak, Judul Periode, Badge ISCP · Capstone Project, Subtitle, & Status Pendaftaran
 * 2. Baris Tengah: Tanggal Mulai, Batas Akhir + Countdown, & Skema/Jalur Topik
 * 3. Baris Bawah: Prasyarat Status Strip (Lulus KP / Berkas Data Diri) + Tombol Aksi Kontras Tinggi
 *
 * @param {object} props
 * @param {object|null} props.jadwal - { tahun_ajaran, semester, tgl_mulai, tgl_selesai, is_open }
 * @param {boolean} [props.isPrasyaratKp] - Status kelulusan KP
 * @param {object|null} [props.dataDiri] - Status berkas data diri
 * @param {object|null} [props.prefillLanjut] - Data topik KP untuk jalur LANJUT
 * @param {boolean} [props.isSubmittedState] - Pengajuan sudah diajukan
 * @param {boolean} [props.loading] - State loading
 */
export default function IscpScheduleBanner({
  jadwal,
  isPrasyaratKp = false,
  dataDiri = null,
  prefillLanjut = null,
  isSubmittedState = false,
  loading = false,
}) {
  if (loading) {
    return (
      <div className="w-full motion-safe:animate-pulse rounded-2xl bg-subtle p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="size-12 rounded-xl bg-slate-200/80" />
            <div className="space-y-2">
              <div className="h-5 w-48 rounded bg-slate-200/80" />
              <div className="h-3.5 w-60 rounded bg-slate-200/80" />
            </div>
          </div>
          <div className="h-7 w-36 rounded-full bg-slate-200/80" />
        </div>
        <div className="border-t border-slate-200/60 pt-3 flex gap-6">
          <div className="h-4 w-32 rounded bg-slate-200/80" />
          <div className="h-4 w-48 rounded bg-slate-200/80" />
          <div className="h-4 w-40 rounded bg-slate-200/80" />
        </div>
        <div className="border-t border-slate-200/60 pt-4 flex items-center justify-between">
          <div className="h-4 w-72 rounded bg-slate-200/80" />
          <div className="h-8 w-28 rounded-xl bg-slate-200/80" />
        </div>
      </div>
    );
  }

  const isOpen = Boolean(jadwal?.is_open);
  const remainingDays = isOpen
    ? calculateRemainingDays(jadwal?.tgl_selesai)
    : null;
  const isDataDiriLengkap = Boolean(dataDiri?.lengkap !== false);
  const isAllPrerequisitesMet = isPrasyaratKp && isDataDiriLengkap;

  const periodeTitle =
    jadwal?.tahun_ajaran && jadwal?.semester
      ? `Periode ${jadwal.tahun_ajaran} ${jadwal.semester}`
      : "Periode Akademik ISCP";

  return (
    <aside
      aria-label="Status Jadwal dan Prasyarat Akademik ISCP"
      className="w-full rounded-2xl border border-line bg-white p-5 sm:p-6 shadow-xs motion-safe:transition-shadow motion-safe:duration-200 hover:shadow-sm"
    >
      {/* ============================================================ */}
      {/* 1. Baris Atas: Identitas Periode & Status Pendaftaran        */}
      {/* ============================================================ */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-ink tracking-tight">
                {periodeTitle}
              </h2>
              <span className="inline-flex items-center rounded-lg border border-line bg-subtle px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                ISCP · Capstone Project
              </span>
            </div>
            <p className="text-xs text-secondary mt-0.5 font-normal">
              Information Systems Capstone Project
            </p>
          </div>
        </div>

        <div>
          {isOpen ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 shadow-2xs shrink-0">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
              Pendaftaran Dibuka
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-subtle px-3 py-1 text-xs font-semibold text-secondary shadow-2xs shrink-0">
              <span className="size-2 rounded-full bg-slate-400" />
              Pendaftaran Ditutup
            </span>
          )}
        </div>
      </div>

      {/* ============================================================ */}
      {/* 2. Baris Tengah: Tanggal Mulai, Batas Akhir & Jalur Topik    */}
      {/* ============================================================ */}
      <div className="mt-4 pt-3.5 border-t border-slate-900/[0.06] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-secondary">
        <div className="flex items-center gap-1.5">
          <IconCalendar className="size-3.5 text-slate-400 shrink-0" />
          <span>
            Mulai:{" "}
            <strong className="font-semibold text-ink">
              {jadwal?.tgl_mulai ? formatShortDate(jadwal.tgl_mulai) : "-"}
            </strong>
          </span>
        </div>

        <span className="hidden sm:inline text-slate-300">|</span>

        <div className="flex items-center gap-1.5">
          <IconClock className="size-3.5 text-slate-400 shrink-0" />
          <span>
            Batas Akhir:{" "}
            <strong className="font-semibold text-ink">
              {jadwal?.tgl_selesai
                ? formatShortDate(jadwal.tgl_selesai, true)
                : "Belum Ditentukan"}
            </strong>
          </span>
          {remainingDays !== null && remainingDays >= 0 && (
            <span className="rounded-md border border-line bg-subtle px-2 py-0.5 text-[11px] font-semibold text-slate-700 ml-1">
              {remainingDays === 0
                ? "Hari Terakhir"
                : `${remainingDays} hari lagi`}
            </span>
          )}
        </div>

        <span className="hidden sm:inline text-slate-300">|</span>

        <div className="flex items-center gap-1.5">
          <IconCube className="size-3.5 text-slate-400 shrink-0" />
          <span>
            Jalur:{" "}
            <strong className="font-semibold text-ink">
              {prefillLanjut ? "Lanjut Topik KP / Baru" : "Lanjut KP atau Baru"}
            </strong>
          </span>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 3. Baris Bawah: Status Prasyarat & Tombol Aksi Utama         */}
      {/* ============================================================ */}
      <div className="mt-4 pt-4 border-t border-slate-900/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {isSubmittedState ? (
          <>
            <div className="flex items-start gap-2.5">
              <span className="size-2.5 rounded-full bg-brand mt-1 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-ink">
                  Pengajuan Telah Dikirimkan
                </h3>
                <p className="mt-0.5 text-xs text-secondary leading-relaxed">
                  Berkas pengajuan ISCP Anda telah tercatat dan sedang dalam
                  tahapan verifikasi administrasi serta penelaahan proposal oleh
                  Program Studi.
                </p>
              </div>
            </div>
            <a
              href="#pelacakan-pengajuan"
              className="inline-flex items-center gap-2 rounded-xl bg-ink hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors shrink-0"
            >
              Lihat Status
              <IconArrowRight className="size-3.5" />
            </a>
          </>
        ) : isAllPrerequisitesMet ? (
          <>
            <div className="flex items-start gap-2.5">
              <span className="size-2.5 rounded-full bg-emerald-500 mt-1 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-ink">
                  Prasyarat Terpenuhi — Siap Mendaftar
                </h3>
                <p className="mt-0.5 text-xs text-secondary leading-relaxed">
                  Status Kerja Praktik (KP) Anda telah dinyatakan lulus. Silakan
                  tentukan jalur topik (LANJUT / BARU) dan unggah proposal awal
                  sebelum batas waktu berakhir.
                </p>
              </div>
            </div>
            <a
              href="#formulir-pengajuan"
              className="inline-flex items-center gap-2 rounded-xl bg-ink hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors shrink-0"
            >
              Daftar ISCP
              <IconArrowRight className="size-3.5" />
            </a>
          </>
        ) : !isPrasyaratKp ? (
          <>
            <div className="flex items-start gap-2.5">
              <span className="size-2.5 rounded-full bg-rose-500 mt-1 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-rose-950">
                  Prasyarat Kerja Praktik (KP) Belum Terpenuhi
                </h3>
              </div>
            </div>
            <Link
              to="/mahasiswa/pengajuan-kp"
              className="inline-flex items-center gap-2 rounded-xl bg-ink hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors shrink-0"
            >
              Lihat Status KP
              <IconArrowRight className="size-3.5" />
            </Link>
          </>
        ) : (
          <>
            <div className="flex items-start gap-2.5">
              <span className="size-2.5 rounded-full bg-amber-500 mt-1 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-amber-950">
                  Berkas Data Diri Belum Lengkap (
                  {dataDiri?.jumlah_terunggah || 0}/
                  {dataDiri?.jumlah_wajib || 6})
                </h3>
              </div>
            </div>
            <Link
              to="/mahasiswa/dokumen"
              className="inline-flex items-center gap-2 rounded-xl bg-ink hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors shrink-0"
            >
              Lengkapi Dokumen
              <IconArrowRight className="size-3.5" />
            </Link>
          </>
        )}
      </div>
    </aside>
  );
}
