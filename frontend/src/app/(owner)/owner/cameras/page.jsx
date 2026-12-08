"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link.js";
import {
  FiCamera,
  FiPackage,
  FiPlus,
  FiChevronLeft,
  FiChevronRight,
  FiLoader,
  FiX,
  FiRefreshCw,
  FiAlertCircle,
  FiUpload,
  FiCheck,
  FiCheckSquare,
  FiPercent,
  FiMoreHorizontal,
  FiTrash2,
} from "react-icons/fi";
import {
  useGetOnlineSetting,
  useUpdateOnlineSetting,
} from "../../../features/settings/hooks.js";
import CameraFilters from "../../../../components/owner/camera-filters.jsx";
import CameraCard from "../../../../components/owner/camera-card.jsx";
import {
  useGetCameras,
  useBulkDeleteCameras,
} from "../../../features/cameras/hooks.js";
import { useGetCategories } from "../../../features/categories/hooks.js";
import notify from "../../../../lib/notify.js";
import { normalizeApiError } from "../../../../lib/api/errors.js";
import RefreshButton from "../../../../components/refresh-button.jsx";
import PrimaryButton from "../../../../components/primary-button.jsx";
import CancelButton from "./../../../../components/cancel-button";
import ExportCamerasButton from "../../../../components/owner/expres-cameras-button.jsx";

/* -------------------------------------------------------------------------- */
/*  Design rules (SAMAKAN DENGAN INVOICE)                                     */
/*  Spacing : only 2, 4, 8, 16                                                */
/*  Color   : primary + second (+ second2 error, second3 sukses, second4 fokus) */
/* -------------------------------------------------------------------------- */

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-second4/40";

const BTN_BASE =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition touch-manipulation";

// Batas backend untuk satu request bulk-delete.
const MAX_BULK_DELETE = 50;

/* Kode error backend -> bahasa Indonesia */
const BULK_ERROR_MESSAGES = {
  CAMERA_NOT_FOUND: "Produk yang dipilih tidak ditemukan atau sudah dihapus.",
  CAMERA_CHANGED:
    "Produk berubah saat diproses. Tidak ada yang terhapus, silakan coba lagi.",
  CAMERA_BUCKET_NOT_CONFIGURED:
    "Konfigurasi penyimpanan server belum lengkap. Tidak ada yang terhapus.",
};

function describeBulkError(error) {
  const code = error?.response?.data?.errors;

  if (typeof code === "string" && BULK_ERROR_MESSAGES[code]) {
    return BULK_ERROR_MESSAGES[code];
  }

  return normalizeApiError(error).message;
}

/* -------------------------------- Helpers --------------------------------- */

function formatNumber(number = 0) {
  return new Intl.NumberFormat("id-ID").format(number);
}

function SummaryCard({ label, value, icon: Icon }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-grad p-4 text-primary shadow-lg shadow-second4/25 sm:p-8">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary text-second">
        <Icon size={16} aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-primary/80">{label}</p>
        <p className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl">
          {formatNumber(value)}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------ Small pieces ------------------------------ */

function Tag({ children, tone = "outline" }) {
  const tones = {
    outline: "border border-second/20 text-second/60",
    strong: "border border-second4 text-second4",
    soft: "bg-second/10 text-second",
    solid: "bg-second text-primary",
    grad: "bg-grad text-primary",
    success: "bg-second3 text-primary",
    failure: "bg-second2 text-primary",
    pending: "bg-second4 text-primary",
  };
  return (
    <span
      className={`inline-flex h-4 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-2 text-xs font-semibold leading-none ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

function LoadingState() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-screen-xl flex-col gap-8 bg-primary pb-16">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="h-8 w-64 animate-pulse rounded-lg bg-second/10" />
          <div className="h-4 w-80 animate-pulse rounded bg-second/10" />
        </div>
        <div className="h-8 w-40 animate-pulse rounded-xl bg-second/10" />
      </header>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="h-24 animate-pulse rounded-2xl bg-second/10" />
        <div className="h-24 animate-pulse rounded-2xl bg-second/10" />
      </div>
      <div className="h-32 animate-pulse rounded-2xl bg-second/10" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            className="h-64 animate-pulse rounded-2xl bg-second/10"
          />
        ))}
      </div>
    </div>
  );
}

function ErrorState({ onRetry, isFetching }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-screen-xl flex-col gap-8 bg-primary pb-16">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-balance text-2xl font-bold tracking-tight text-second sm:text-3xl">
            Manajemen <span className="text-grad">Produk</span>
          </h1>
          <p className="mt-2 text-pretty text-sm text-second/60">
            Kelola inventaris penjualan Produk Anda.
          </p>
        </div>
      </header>
      <div className="flex flex-col items-center justify-center rounded-2xl border border-second2/30 bg-second2/5 px-4 py-16 text-center">
        <FiAlertCircle size={32} className="text-second2" aria-hidden="true" />
        <h2 className="mt-4 text-lg font-bold text-second">
          Gagal memuat data Produk
        </h2>
        <p className="mt-2 max-w-md text-sm text-second/60">
          Periksa koneksi Anda, lalu coba kembali.
        </p>
        <button
          type="button"
          onClick={onRetry}
          disabled={isFetching}
          className={`${BTN_BASE} mt-4 bg-grad text-primary shadow-lg shadow-second4/25 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING}`}
        >
          <FiRefreshCw
            size={16}
            className={
              isFetching ? "animate-spin motion-reduce:animate-none" : ""
            }
            aria-hidden="true"
          />
          {isFetching ? "Memuat…" : "Coba lagi"}
        </button>
      </div>
    </div>
  );
}

/* --------------------------------- Modals --------------------------------- */

function CategoryRequiredModal({ onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-required-title"
        className="w-full max-w-md rounded-2xl border border-second/30 bg-primary p-4 shadow-2xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-grad text-primary shadow-lg shadow-second4/20">
            <FiPackage size={16} aria-hidden="true" />
          </div>

          <button type="button" onClick={onClose} aria-label="Tutup modal">
            <FiX size={16} aria-hidden="true" />
          </button>
        </div>

        <h2
          id="category-required-title"
          className="mt-4 text-lg font-bold text-second"
        >
          Kategori belum tersedia
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-second/60">
          Anda belum memiliki kategori Produk. Buat kategori terlebih dahulu
          sebelum menambahkan Produk agar produk dapat dikelompokkan dengan
          benar.
        </p>

        <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <CancelButton type="button" onClick={onClose}>
            Nanti saja
          </CancelButton>

          <PrimaryButton href="/owner/categories">
            <FiPlus size={16} aria-hidden="true" />
            Buat kategori
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}

function BulkDeleteModal({ count, isDeleting, onConfirm, onClose }) {
  useEffect(() => {
    function handleKey(event) {
      if (event.key === "Escape" && !isDeleting) onClose();
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isDeleting, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={isDeleting ? undefined : onClose}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="bulk-delete-title"
        aria-describedby="bulk-delete-desc"
        className="w-full max-w-md rounded-2xl border border-second/30 bg-primary p-4 shadow-2xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-second2 text-primary">
            <FiTrash2 size={16} aria-hidden="true" />
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            aria-label="Tutup modal"
            className="disabled:opacity-40"
          >
            <FiX size={16} aria-hidden="true" />
          </button>
        </div>

        <h2
          id="bulk-delete-title"
          className="mt-4 text-lg font-bold text-second"
        >
          Hapus {formatNumber(count)} produk?
        </h2>

        <p
          id="bulk-delete-desc"
          className="mt-2 text-sm leading-relaxed text-second/60"
        >
          Produk akan hilang dari daftar, tetapi riwayat order tetap menyimpan
          nama dan harganya. Semua foto produk dihapus permanen dan tidak bisa
          dikembalikan.
        </p>

        <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <CancelButton type="button" onClick={onClose} disabled={isDeleting}>
            Batal
          </CancelButton>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            aria-busy={isDeleting}
            className={`${BTN_BASE} bg-second2 text-primary hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING}`}
          >
            {isDeleting ? (
              <FiLoader
                className="animate-spin motion-reduce:animate-none"
                size={16}
                aria-hidden="true"
              />
            ) : (
              <FiTrash2 size={16} aria-hidden="true" />
            )}
            {isDeleting ? "Menghapus…" : `Hapus ${formatNumber(count)} produk`}
          </button>
        </div>
      </div>
    </div>
  );
}
const SAMPLE_PRICE = 10000000;

function toPercent(value) {
  return Number(String(value).replace(",", ".")) || 0;
}

function formatRupiah(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

// Hanya angka, satu koma, maksimal 2 desimal. null = input ditolak.
function parsePercentInput(raw) {
  const next = raw.replace(/\./g, ",");

  return /^\d{0,3}(,\d{0,2})?$/.test(next) ? next : null;
}

function PercentageField({
  id,
  label,
  value,
  onChange,
  error,
  disabled,
  autoFocus = false,
  placeholder,
}) {
  const percentage = toPercent(value);
  const samplePrice =
    SAMPLE_PRICE + Math.round((SAMPLE_PRICE * percentage) / 100);

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-second"
      >
        {label}
      </label>

      <div className="flex">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
          value={value}
          onChange={onChange}
          disabled={disabled}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-desc`}
          className={`w-full min-w-0 rounded-l-xl border bg-primary px-4 py-2 text-base tabular-nums text-second outline-none placeholder:text-second/35 focus:ring-4 disabled:cursor-not-allowed disabled:bg-second/5 disabled:text-second/50 ${
            error
              ? "border-second2 focus:border-second2 focus:ring-second2/15"
              : "border-second/30 focus:border-second4 focus:ring-second4/15"
          }`}
        />
        <span
          aria-hidden="true"
          className="inline-flex shrink-0 items-center rounded-r-xl border border-l-0 border-second/30 bg-second/5 px-4 text-sm font-medium text-second/60"
        >
          %
        </span>
      </div>

      {error ? (
        <p
          id={`${id}-desc`}
          role="alert"
          className="mt-2 flex items-start gap-2 text-sm text-second2"
        >
          <FiAlertCircle
            size={16}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          {error}
        </p>
      ) : (
        <p
          id={`${id}-desc`}
          className="mt-2 text-sm tabular-nums text-second/60"
        >
          Contoh: harga jual {formatRupiah(SAMPLE_PRICE)} menjadi{" "}
          <span className="font-semibold text-second">
            {formatRupiah(samplePrice)}
          </span>
          .
        </p>
      )}
    </div>
  );
}

function OnlinePercentageModal({ onClose }) {
  const settingQuery = useGetOnlineSetting();
  const updateSetting = useUpdateOnlineSetting();

  const [online, setOnline] = useState("");
  const [credit, setCredit] = useState("");
  const [errors, setErrors] = useState({});
  const [initialized, setInitialized] = useState(false);

  const isSaving = updateSetting.isPending;

  // Isi input sekali saat data tersimpan sudah dimuat.
  useEffect(() => {
    if (initialized || !settingQuery.data) return;

    const { online_percentage, credit_percentage } = settingQuery.data;
    const show = (value) =>
      value == null ? "" : String(value).replace(".", ",");

    setOnline(show(online_percentage));
    setCredit(show(credit_percentage));
    setInitialized(true);
  }, [initialized, settingQuery.data]);

  useEffect(() => {
    function handleKey(event) {
      if (event.key === "Escape" && !isSaving) onClose();
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isSaving, onClose]);

  function handleChange(setter, key) {
    return (event) => {
      const next = parsePercentInput(event.target.value);
      if (next === null) return;

      setter(next);
      setErrors((previous) => ({ ...previous, [key]: undefined }));
    };
  }

  function validateField(value) {
    if (value === "") return "Wajib diisi. Isi 0 jika tidak ada tambahan.";
    if (toPercent(value) > 100) return "Persentase maksimal 100%.";
    return undefined;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSaving) return;

    const found = {
      online: validateField(online),
      credit: validateField(credit),
    };

    setErrors(found);

    if (found.online || found.credit) return;

    try {
      await updateSetting.mutateAsync({
        online_percentage: toPercent(online),
        credit_percentage: toPercent(credit),
      });
      notify.success("Up harga berhasil disimpan.");
      onClose();
    } catch (saveError) {
      notify.error(normalizeApiError(saveError).message);
    }
  }

  const isLoading = settingQuery.isPending;
  const isLoadError = settingQuery.isError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm"
      onClick={isSaving ? undefined : onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="online-percentage-title"
        onSubmit={handleSubmit}
        noValidate
        className="w-full max-w-md rounded-2xl border border-second/30 bg-primary p-4 shadow-2xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-grad text-primary shadow-lg shadow-second4/20">
            <FiPercent size={16} aria-hidden="true" />
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Tutup modal"
            className="disabled:opacity-40"
          >
            <FiX size={16} aria-hidden="true" />
          </button>
        </div>

        <h2
          id="online-percentage-title"
          className="mt-4 text-lg font-bold text-second"
        >
          Up harga
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-second/60">
          Berlaku untuk semua produk, termasuk yang sudah ada. Harga akhir =
          harga jual + (harga jual × persentase).
        </p>

        {isLoadError ? (
          <div
            role="alert"
            className="mt-4 flex flex-col items-start gap-4 rounded-xl border border-second2/30 bg-second2/5 p-4"
          >
            <p className="text-sm font-medium text-second2">
              Gagal memuat persentase saat ini.
            </p>
            <button
              type="button"
              onClick={() => settingQuery.refetch()}
              className={`${BTN_BASE} bg-grad text-primary shadow-lg shadow-second4/25 hover:opacity-90 ${FOCUS_RING}`}
            >
              Coba lagi
            </button>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            <PercentageField
              id="online-percentage"
              label="Harga online"
              value={online}
              onChange={handleChange(setOnline, "online")}
              error={errors.online}
              disabled={isLoading || isSaving}
              autoFocus
              placeholder={isLoading ? "Memuat…" : "10"}
            />

            <PercentageField
              id="credit-percentage"
              label="Harga kredit"
              value={credit}
              onChange={handleChange(setCredit, "credit")}
              error={errors.credit}
              disabled={isLoading || isSaving}
              placeholder={isLoading ? "Memuat…" : "15"}
            />
          </div>
        )}

        <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <CancelButton type="button" onClick={onClose} disabled={isSaving}>
            Batal
          </CancelButton>

          <button
            type="submit"
            disabled={isLoading || isLoadError || isSaving}
            aria-busy={isSaving}
            className={`${BTN_BASE} bg-grad text-primary shadow-lg shadow-second4/25 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING}`}
          >
            {isSaving && (
              <FiLoader
                className="animate-spin motion-reduce:animate-none"
                size={16}
                aria-hidden="true"
              />
            )}
            {isSaving ? "Menyimpan…" : "Simpan"}
          </button>
        </div>
      </form>
    </div>
  );
}
/* ------------------------------- Selection -------------------------------- */

/* Foto utama dari data list kamera. Sesuaikan jika nama field-nya berbeda. */
function getCameraImage(camera) {
  if (camera.image_url) return camera.image_url;
  if (camera.primary_image?.image_url) return camera.primary_image.image_url;

  const images = camera.images ?? [];
  const primary = images.find((image) => image.is_primary) ?? images[0];

  return primary?.image_url ?? null;
}

/* Mode pilih: kamera tampil sebagai tabel ringkas (foto, nama, tombol pilih). */
function SelectTable({ cameras, selectedSet, onToggle, dimmed }) {
  return (
    <div
      className={`overflow-x-auto rounded-2xl border border-second/30 bg-primary shadow-xl shadow-second/5 transition-opacity duration-200 ${
        dimmed ? "opacity-40" : "opacity-100"
      }`}
    >
      <table className="w-full min-w-80 border-collapse text-left">
        <thead>
          <tr className="border-b border-second/30 bg-second/5 text-xs text-second/60">
            <th scope="col" className="w-24 px-4 py-2 font-semibold">
              Foto
            </th>
            <th scope="col" className="px-4 py-2 font-semibold">
              Nama produk
            </th>
            <th scope="col" className="w-32 px-4 py-2 text-right font-semibold">
              Pilih
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-second/10">
          {cameras.map((camera) => {
            const selected = selectedSet.has(camera.id);
            const src = getCameraImage(camera);

            return (
              <tr
                key={camera.id}
                onClick={() => onToggle(camera.id)}
                className={`cursor-pointer transition-colors ${
                  selected ? "bg-second4/10" : "hover:bg-second/5"
                }`}
              >
                <td className="px-4 py-2">
                  <div className="flex size-16 items-center justify-center overflow-hidden rounded-xl bg-second/5 text-second/40">
                    {src ? (
                      <img
                        src={src}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <FiCamera size={16} aria-hidden="true" />
                    )}
                  </div>
                </td>

                <td className="px-4 py-2">
                  <p className="line-clamp-2 break-words text-sm font-semibold text-second">
                    {camera.name}
                  </p>
                </td>

                <td className="px-4 py-2 text-right">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={selected}
                    aria-label={`Pilih ${camera.name ?? "produk"}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onToggle(camera.id);
                    }}
                    className={`inline-flex h-8 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors touch-manipulation ${FOCUS_RING} ${
                      selected
                        ? "border-second4 bg-second4 text-primary"
                        : "border-second/30 text-second hover:border-second4 hover:text-second4"
                    }`}
                  >
                    {selected && <FiCheck size={16} aria-hidden="true" />}
                    {selected ? "Dipilih" : "Pilih"}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SelectionBar({
  count,
  pageAllSelected,
  disabled,
  onTogglePage,
  onDelete,
  onCancel,
}) {
  return (
    <div
      role="region"
      aria-label="Aksi pilihan produk"
      className="sticky bottom-4 z-30 flex flex-col gap-4 rounded-2xl border border-second/30 bg-primary p-4 shadow-2xl shadow-second/10 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-center gap-4">
        <Tag tone="grad">
          {formatNumber(count)}/{MAX_BULK_DELETE} dipilih
        </Tag>
        <button
          type="button"
          onClick={onTogglePage}
          disabled={disabled}
          className={`inline-flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-second transition-colors hover:text-second4 disabled:opacity-50 ${FOCUS_RING}`}
        >
          <FiCheckSquare size={16} aria-hidden="true" />
          {pageAllSelected
            ? "Batalkan semua di halaman ini"
            : "Pilih semua di halaman ini"}
        </button>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <CancelButton type="button" onClick={onCancel} disabled={disabled}>
          Batal
        </CancelButton>

        <button
          type="button"
          onClick={onDelete}
          disabled={disabled || count === 0}
          className={`${BTN_BASE} bg-second2 text-primary hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
        >
          <FiTrash2 size={16} aria-hidden="true" />
          Hapus{count > 0 ? ` (${formatNumber(count)})` : ""}
        </button>
      </div>
    </div>
  );
}
/* ------------------------------ Menu Lainnya ------------------------------ */

const MENU_ITEM_CLASS = `flex w-full items-center gap-2 rounded-xl px-4 py-2 text-left text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`;

function MenuItem({ icon: Icon, children, onClick, disabled, active = false }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      disabled={disabled}
      className={`${MENU_ITEM_CLASS} ${
        active ? "bg-second4/10 text-second4" : "text-second hover:bg-second/5"
      }`}
    >
      <Icon size={16} aria-hidden="true" />
      {children}
    </button>
  );
}

function MoreActionsMenu({
  selectMode,
  canSelect,
  canExport,
  onToggleSelect,
  onOpenPercentage,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    function handlePointer(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    }

    function handleKey(event) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative w-full sm:w-auto">
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`${BTN_BASE} w-full border ${FOCUS_RING} ${
          open || selectMode
            ? "border-second4 text-second4"
            : "border-second/30 text-second hover:border-second4 hover:text-second4"
        }`}
      >
        <FiMoreHorizontal size={16} aria-hidden="true" />
        Lainnya
      </button>

      {/* Tetap ter-mount (hanya disembunyikan) supaya proses export tidak
          terputus kalau menu tertutup. */}
      <div
        role="menu"
        aria-label="Aksi produk lainnya"
        className={
          open
            ? "absolute right-0 top-full z-40 mt-2 w-full rounded-2xl border border-second/30 bg-primary p-2 shadow-2xl shadow-second/10 sm:w-64"
            : "hidden"
        }
      >
        <MenuItem
          icon={FiCheckSquare}
          active={selectMode}
          disabled={!canSelect}
          onClick={() => {
            onToggleSelect();
            setOpen(false);
          }}
        >
          {selectMode ? "Selesai memilih" : "Pilih produk"}
        </MenuItem>

        <Link
          href="/owner/cameras/import"
          role="menuitem"
          onClick={() => setOpen(false)}
          className={`${MENU_ITEM_CLASS} text-second hover:bg-second/5`}
        >
          <FiUpload size={16} aria-hidden="true" />
          Import Excel
        </Link>

        <MenuItem
          icon={FiPercent}
          onClick={() => {
            onOpenPercentage();
            setOpen(false);
          }}
        >
          Up harga
        </MenuItem>

        <div className="my-2 h-px bg-second/10" aria-hidden="true" />

        <div role="none">
          <ExportCamerasButton disabled={!canExport} />
        </div>
      </div>
    </div>
  );
}
/* ---------------------------------- Page ---------------------------------- */

export default function CamerasPage() {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [condition, setCondition] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sku, setSku] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [minStock, setMinStock] = useState("");
  const [maxStock, setMaxStock] = useState("");
  const [color, setColor] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [showCategoryRequiredModal, setShowCategoryRequiredModal] =
    useState(false);
  const [showOnlineModal, setShowOnlineModal] = useState(false);
  // Mode pilih + hapus massal. Pilihan bertahan saat pindah halaman/filter.
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const query = useGetCameras({
    search: search.trim(),
    min_price: minPrice,
    max_price: maxPrice,
    category_id: category,
    condition,
    sku: sku.trim(),
    serial_number: serialNumber.trim(),
    min_stock: minStock,
    max_stock: maxStock,
    color: color.trim(),
    page: currentPage,
  });
  const { data, isPending, isError, isFetching, error, refetch } = query;

  const categoriesQuery = useGetCategories();
  const categories = categoriesQuery.data ?? [];

  const bulkDelete = useBulkDeleteCameras();

  useEffect(() => {
    if (!isError || !error) return;
    const apiError = normalizeApiError(error);
    notify.error(apiError.message);
  }, [isError, error]);

  const cameras = data?.data ?? [];
  const paging = data?.paging;

  // Setelah hapus massal, halaman terakhir bisa kosong: mundur satu halaman.
  useEffect(() => {
    if (isFetching || !data) return;

    if (cameras.length === 0 && currentPage > 1) {
      setCurrentPage((page) => Math.max(1, page - 1));
    }
  }, [isFetching, data, cameras.length, currentPage]);

  const totalStock = useMemo(
    () => cameras.reduce((total, camera) => total + (camera.stock ?? 0), 0),
    [cameras],
  );

  const totalCameras = paging?.total ?? 0;
  const totalPages = Math.max(1, paging?.total_pages ?? 1);
  const safePage = paging?.page ?? currentPage;
  const perPage = paging?.per_page ?? cameras.length;

  const startItem = totalCameras === 0 ? 0 : (safePage - 1) * perPage + 1;
  const endItem = Math.min(safePage * perPage, totalCameras);

  const hasFilters =
    search !== "" ||
    category !== "" ||
    condition !== "" ||
    minPrice !== "" ||
    maxPrice !== "" ||
    sku !== "" ||
    serialNumber !== "" ||
    minStock !== "" ||
    maxStock !== "" ||
    color !== "";

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const pageAllSelected =
    cameras.length > 0 && cameras.every((camera) => selectedSet.has(camera.id));

  function handleCreateCamera() {
    if (categoriesQuery.isPending) return;

    if (categoriesQuery.isError) {
      const apiError = normalizeApiError(categoriesQuery.error);
      notify.error(apiError.message);
      return;
    }

    if (categories.length === 0) {
      setShowCategoryRequiredModal(true);
      return;
    }

    router.push("/owner/cameras/create");
  }

  function resetFilters() {
    setSearch("");
    setCategory("");
    setCondition("");
    setMinPrice("");
    setMaxPrice("");
    setSku("");
    setSerialNumber("");
    setMinStock("");
    setMaxStock("");
    setColor("");
    setCurrentPage(1);
  }

  function updateFilter(setter, value) {
    setter(value);
    setCurrentPage(1);
  }

  /* ----------------------------- Selection logic ---------------------------- */

  function exitSelectMode() {
    setSelectMode(false);
    setSelectedIds([]);
    setShowDeleteModal(false);
  }

  function toggleSelected(cameraId) {
    setSelectedIds((previous) => {
      if (previous.includes(cameraId)) {
        return previous.filter((item) => item !== cameraId);
      }

      if (previous.length >= MAX_BULK_DELETE) {
        notify.error(`Maksimal ${MAX_BULK_DELETE} produk sekali hapus.`);
        return previous;
      }

      return [...previous, cameraId];
    });
  }

  function togglePageSelection() {
    const pageIds = cameras.map((camera) => camera.id);

    if (pageAllSelected) {
      setSelectedIds((previous) =>
        previous.filter((item) => !pageIds.includes(item)),
      );
      return;
    }

    setSelectedIds((previous) => {
      const next = [...previous];

      for (const pageId of pageIds) {
        if (next.includes(pageId)) continue;

        if (next.length >= MAX_BULK_DELETE) {
          notify.error(
            `Maksimal ${MAX_BULK_DELETE} produk sekali hapus. Sisanya tidak dipilih.`,
          );
          break;
        }

        next.push(pageId);
      }

      return next;
    });
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0 || bulkDelete.isPending) return;

    try {
      const result = await bulkDelete.mutateAsync(selectedIds);
      const payload = result?.data ?? result;

      const deleted = payload?.deleted ?? 0;
      const missing = payload?.not_found_ids?.length ?? 0;

      notify.success(
        missing > 0
          ? `${formatNumber(deleted)} produk dihapus. ${formatNumber(missing)} lainnya sudah tidak ada.`
          : `${formatNumber(deleted)} produk berhasil dihapus.`,
      );

      exitSelectMode();
    } catch (deleteError) {
      const code = deleteError?.response?.data?.errors;

      notify.error(describeBulkError(deleteError));

      // Semua id yang dipilih sudah tidak ada: bersihkan pilihan dan muat ulang.
      if (code === "CAMERA_NOT_FOUND") {
        exitSelectMode();
        refetch();
        return;
      }

      setShowDeleteModal(false);
    }
  }

  if (isPending) {
    return <LoadingState />;
  }

  if (isError && !data) {
    return <ErrorState onRetry={() => refetch()} isFetching={isFetching} />;
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-screen-xl flex-col gap-8 bg-primary pb-16">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-4">
          <div
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-grad text-primary shadow-lg shadow-second4/20"
          >
            <FiCamera size={16} />
          </div>

          <div className="min-w-0">
            <h1 className="text-balance text-2xl font-bold tracking-tight text-second sm:text-3xl">
              Manajemen <span className="text-grad">Produk</span>
            </h1>
            <p className="mt-2 text-pretty text-sm text-second/60">
              Kelola inventaris penjualan Produk Anda.
            </p>
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <RefreshButton
            onClick={() => refetch()}
            isFetching={isFetching}
            ariaLabel="Perbarui data produk"
          ></RefreshButton>

          <MoreActionsMenu
            selectMode={selectMode}
            canSelect={totalCameras > 0}
            canExport={totalCameras > 0}
            onToggleSelect={() =>
              selectMode ? exitSelectMode() : setSelectMode(true)
            }
            onOpenPercentage={() => setShowOnlineModal(true)}
          />

          <PrimaryButton
            type="button"
            onClick={handleCreateCamera}
            disabled={categoriesQuery.isPending}
          >
            {categoriesQuery.isPending ? (
              <FiLoader
                className="animate-spin motion-reduce:animate-none"
                size={16}
                aria-hidden="true"
              />
            ) : (
              <FiPlus size={16} aria-hidden="true" />
            )}
            {categoriesQuery.isPending ? "Memuat kategori…" : "Tambah Produk"}
          </PrimaryButton>
        </div>
      </header>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SummaryCard
          label="Jenis produk ditemukan"
          value={totalCameras}
          icon={FiCamera}
        />
        <SummaryCard
          label="Total stok pada halaman ini"
          value={totalStock}
          icon={FiPackage}
        />
      </div>

      {/* Filters */}
      <CameraFilters
        search={search}
        setSearch={(value) => updateFilter(setSearch, value)}
        category={category}
        setCategory={(value) => updateFilter(setCategory, value)}
        condition={condition}
        setCondition={(value) => updateFilter(setCondition, value)}
        minPrice={minPrice}
        setMinPrice={(value) => updateFilter(setMinPrice, value)}
        maxPrice={maxPrice}
        setMaxPrice={(value) => updateFilter(setMaxPrice, value)}
        sku={sku}
        setSku={(value) => updateFilter(setSku, value)}
        serialNumber={serialNumber}
        setSerialNumber={(value) => updateFilter(setSerialNumber, value)}
        minStock={minStock}
        setMinStock={(value) => updateFilter(setMinStock, value)}
        maxStock={maxStock}
        setMaxStock={(value) => updateFilter(setMaxStock, value)}
        color={color}
        setColor={(value) => updateFilter(setColor, value)}
        categories={categories}
        onReset={resetFilters}
        hasFilters={hasFilters}
      />

      {/* List header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-second">Daftar Produk</h2>
          <p className="mt-2 text-sm text-second/60">
            Menampilkan {formatNumber(startItem)}–{formatNumber(endItem)} dari{" "}
            {formatNumber(totalCameras)} produk
          </p>
        </div>
        <div className="flex items-center gap-2">
          {selectMode && <Tag tone="soft">Mode pilih</Tag>}
          {hasFilters && <Tag tone="strong">Filter aktif</Tag>}
        </div>
      </div>

      {/* Grid */}
      <div className="relative min-h-40">
        {isFetching && (
          <div className="absolute inset-0 z-20 flex items-start justify-center rounded-2xl bg-primary/75 pt-10 backdrop-blur-[2px] transition-opacity duration-200">
            <div className="flex items-center gap-2 rounded-xl border border-second/30 bg-primary px-4 py-2 shadow-xl shadow-second/5">
              <FiLoader
                className="animate-spin motion-reduce:animate-none text-second4"
                size={16}
                aria-hidden="true"
              />
              <span className="text-sm font-medium text-second">
                Memperbarui data…
              </span>
            </div>
          </div>
        )}

        {cameras.length > 0 ? (
          selectMode ? (
            <SelectTable
              cameras={cameras}
              selectedSet={selectedSet}
              onToggle={toggleSelected}
              dimmed={isFetching}
            />
          ) : (
            <div
              className={`grid grid-cols-1 gap-4 transition-opacity duration-200 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 ${
                isFetching ? "opacity-40" : "opacity-100"
              }`}
            >
              {cameras.map((camera) => (
                <CameraCard key={camera.id} camera={camera} role="owner" />
              ))}
            </div>
          )
        ) : (
          <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-second/20 bg-primary px-4 py-16 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-second/10 text-second">
              <FiCamera size={24} aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-second">
              Produk tidak ditemukan
            </h3>
            <p className="mt-2 max-w-sm text-sm text-second/60">
              Tidak ada produk yang sesuai dengan filter yang dipilih.
            </p>
            {hasFilters && (
              <CancelButton
                type="button"
                onClick={resetFilters}
                className={`${BTN_BASE} mt-4 border border-second/30 text-second hover:border-second2 hover:text-second2 ${FOCUS_RING}`}
              >
                Reset filter
              </CancelButton>
            )}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalCameras > 0 && (
        <div className="flex flex-col gap-4 border-t border-second/30 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-second/60">
            Halaman {safePage} dari {totalPages}
          </p>

          <div className="flex items-center gap-2">
            <CancelButton
              type="button"
              disabled={safePage <= 1 || isFetching}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              className={`${BTN_BASE} border border-second/30 text-second hover:border-second4 hover:text-second4 disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
            >
              <FiChevronLeft size={16} aria-hidden="true" />
              Sebelumnya
            </CancelButton>

            <PrimaryButton
              type="button"
              disabled={safePage >= totalPages || isFetching}
              onClick={() =>
                setCurrentPage((page) => Math.min(totalPages, page + 1))
              }
              className={`${BTN_BASE} bg-grad text-primary shadow-lg shadow-second4/25 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
            >
              Berikutnya
              <FiChevronRight size={16} aria-hidden="true" />
            </PrimaryButton>
          </div>
        </div>
      )}

      {/* Bar aksi saat mode pilih */}
      {selectMode && (
        <SelectionBar
          count={selectedIds.length}
          pageAllSelected={pageAllSelected}
          disabled={bulkDelete.isPending}
          onTogglePage={togglePageSelection}
          onDelete={() => setShowDeleteModal(true)}
          onCancel={exitSelectMode}
        />
      )}

      {showDeleteModal && (
        <BulkDeleteModal
          count={selectedIds.length}
          isDeleting={bulkDelete.isPending}
          onConfirm={handleBulkDelete}
          onClose={() => setShowDeleteModal(false)}
        />
      )}

      {showCategoryRequiredModal && (
        <CategoryRequiredModal
          onClose={() => setShowCategoryRequiredModal(false)}
        />
      )}
      {showOnlineModal && (
        <OnlinePercentageModal onClose={() => setShowOnlineModal(false)} />
      )}
    </div>
  );
}
