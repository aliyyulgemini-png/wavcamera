"use client";

import { useState } from "react";
import { FiDownload } from "react-icons/fi";

import {
  BTN_OUTLINE,
  Spinner,
  WEEKDAYS,
  categoryLabel,
  describeError,
  formatMonth,
  formatTimeRange,
} from "./schedule-shared.jsx";
import notify from "../../lib/notify.js";

/* -------------------------------- Constants ------------------------------- */

/* Palet sama dengan PDF invoice: ungu tua #7b0a67 dan ungu terang #de23e8. */
const COLORS = {
  dark: "#7B0A67",
  accent: "#DE23E8",
  onDark: "#F8DEFA",
  white: "#FFFFFF",
  black: "#000000",
  muted: "#666666",
  faint: "#999999",
  line: "#E8E1E7",
  border: "#D9D9D9",
  tint: "#FAF1FB",
  zebra: "#FAF6FB",
  green: "#15803D",
  sunday: "#B91C1C",
  sundayTint: "#FDECEC",
};

const MARGIN = 14; // mm, sama dengan invoice
const NO_WIDTH = 7;
const NAME_WIDTH = 34;
const SUMMARY_WIDTH = 8;
const LOGO_BOX = 16; // mm, kotak logo di header (sama dengan invoice)
const MIN_BAND_HEIGHT = 36; // sama dengan invoice
const BOTTOM_SPACE = 17; // ruang untuk footer
const LOGO_MAX_SIDE = 400; // px, ukuran maksimal logo sebelum dimasukkan ke PDF

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

/* -------------------------------- Helpers --------------------------------- */

const toColor = (hex, fallback) =>
  /^#[0-9A-Fa-f]{6}$/.test(hex ?? "") ? hex : fallback;

/* Campur warna dengan putih; amount 0..1 = porsi warna asli. */
function tintColor(hex, amount) {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `#${channels
    .map((v) => Math.round(255 - (255 - v) * amount))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;
}

/* Teks hitam atau putih, tergantung terang gelapnya latar. */
function contrastColor(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 160 ? "#000000" : "#FFFFFF";
}

const specialColor = (special) => toColor(special?.color, "#E53935");

function formatShortDate(value) {
  const [, month, day] = value.split("-").map(Number);
  return `${day} ${SHORT_MONTHS[month - 1]}`;
}

function timestamp() {
  return `${new Date().toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })} WIB`;
}

/* Memuat gambar (URL atau data URL) lalu mengubahnya ke PNG lewat canvas.
   Mengembalikan null kalau gagal, jadi PDF tetap jadi tanpa logo. */
async function loadPdfImage(src) {
  if (!src) return null;

  let objectUrl = null;

  try {
    let url = src;

    if (!src.startsWith("data:")) {
      const response = await fetch(src);
      if (!response.ok) return null;

      objectUrl = URL.createObjectURL(await response.blob());
      url = objectUrl;
    }

    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });

    const ratio = Math.min(
      1,
      LOGO_MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight),
    );

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);

    return { data: canvas.toDataURL("image/png"), format: "PNG" };
  } catch {
    return null;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

/* --------------------------------- Export --------------------------------- */

async function exportSchedulePdf(schedule, cells, logoUrl = "", store) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const dates = schedule.dates ?? [];
  const rows = schedule.rows ?? [];
  const items = schedule.items ?? [];
  const specialDates = schedule.special_dates ?? [];
  const summaryColumns = schedule.summary_columns ?? [];
  const itemById = Object.fromEntries(items.map((item) => [item.id, item]));

  if (rows.length === 0) {
    throw new Error("Belum ada karyawan di jadwal ini.");
  }

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const width = pageWidth - MARGIN * 2;

  /* ---------- Helper gambar (sama gayanya dengan invoice) ---------- */

  function put(
    text,
    x,
    y,
    {
      size = 9,
      bold = false,
      color = COLORS.black,
      align = "left",
      maxWidth,
    } = {},
  ) {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color);

    // Teks dipotong ke baris pertama supaya tidak menabrak bagian lain.
    const value = maxWidth
      ? doc.splitTextToSize(String(text), maxWidth)[0]
      : String(text);
    doc.text(value, x, y, { align });
  }

  function fill(color, x, y, w, h) {
    doc.setFillColor(color);
    doc.rect(x, y, w, h, "F");
  }

  function gradientRect(x, y, w, h) {
    const rgb = (hex) =>
      [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const from = rgb(COLORS.dark);
    const to = rgb(COLORS.accent);
    const steps = Math.ceil(w / 0.8);
    const stepW = w / steps;

    for (let i = 0; i < steps; i += 1) {
      const t = i / (steps - 1);
      doc.setFillColor(...from.map((v, c) => Math.round(v + (to[c] - v) * t)));
      doc.rect(x + i * stepW, y, stepW + 0.25, h, "F");
    }
  }

  const contentRight = pageWidth - MARGIN;
  const info = store ?? {};
  // Sama dengan versi marun: terima dua kemungkinan nama field
  const storeName = String(info.store_name || info.name || "Jadwal Karyawan");
  const address = info.store_address || info.address;
  const whatsapp = info.whatsapp_store || info.whatsapp;
  const instagram = info.instagram_store || info.instagram;
  const contacts = [
    whatsapp && `WA ${whatsapp}`,
    instagram,
  ].filter(Boolean);

  /* ---------- Header band ungu tua ---------- */

  const logo = await loadPdfImage(logoUrl);
  const logoY = 9;
  const storeX = MARGIN + LOGO_BOX + 5;

  // Tinggi band mengikuti nama dan alamat toko, seperti di invoice
  function wrap(text, size, bold, maxWidth) {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    return doc.splitTextToSize(String(text), maxWidth);
  }

  const nameLines = wrap(storeName.toUpperCase(), 12, true, 120);
  const addressLines = address ? wrap(address, 7, false, 120) : [];

  const nameY = 15;
  const addressY = nameY + (nameLines.length - 1) * 5 + 4.4;
  const contactY = addressLines.length
    ? addressY + (addressLines.length - 1) * 3.3 + 3.4
    : addressY;
  const bandHeight = Math.max(
    MIN_BAND_HEIGHT,
    (contacts.length ? contactY : addressY) + 6,
  );

  fill(COLORS.dark, 0, 0, pageWidth, bandHeight);
  gradientRect(0, bandHeight, pageWidth, 1.6);

  doc.setFillColor(COLORS.white);
  doc.roundedRect(MARGIN, logoY, LOGO_BOX, LOGO_BOX, 2.5, 2.5, "F");

  if (logo) {
    const inner = LOGO_BOX - 3;
    const props = doc.getImageProperties(logo.data);
    const ratio = Math.min(inner / props.width, inner / props.height);
    const w = props.width * ratio;
    const h = props.height * ratio;

    doc.addImage(
      logo.data,
      logo.format,
      MARGIN + (LOGO_BOX - w) / 2,
      logoY + (LOGO_BOX - h) / 2,
      w,
      h,
    );
  } else {
    put(storeName.charAt(0).toUpperCase(), MARGIN + LOGO_BOX / 2, logoY + 11, {
      size: 16,
      bold: true,
      color: COLORS.dark,
      align: "center",
    });
  }

  put(nameLines.join("\n"), storeX, nameY, {
    size: 12,
    bold: true,
    color: COLORS.white,
  });
  if (addressLines.length > 0) {
    put(addressLines.join("\n"), storeX, addressY, {
      size: 7,
      color: COLORS.onDark,
    });
  }
  if (contacts.length > 0) {
    put(contacts.join("   |   "), storeX, contactY, {
      size: 7,
      color: COLORS.onDark,
    });
  }

  const published = schedule.status === "PUBLISHED";

  put("JADWAL", contentRight, 19, {
    size: 24,
    bold: true,
    color: COLORS.white,
    align: "right",
  });
  put(formatMonth(schedule.month), contentRight, 25, {
    size: 8,
    color: COLORS.onDark,
    align: "right",
  });

  if (schedule.status) {
    const label = published ? "DIPUBLIKASIKAN" : "DRAF";
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    const w = doc.getTextWidth(label) + 8;

    doc.setFillColor(COLORS.white);
    doc.roundedRect(contentRight - w, 28, w, 5.4, 2.7, 2.7, "F");
    put(label, contentRight - w / 2, 31.8, {
      size: 7,
      bold: true,
      color: published ? COLORS.green : COLORS.accent,
      align: "center",
    });
  }

  /* ---------- Judul (kiri) + detail (kanan) ---------- */

  const infoY = bandHeight + 1.6 + 8;
  const panelX = contentRight - 90;
  const leftWidth = panelX - MARGIN - 8;

  fill(COLORS.accent, MARGIN, infoY, 10, 0.9);
  put("JUDUL JADWAL", MARGIN, infoY + 5.5, {
    size: 7,
    bold: true,
    color: COLORS.accent,
  });
  put(schedule.title ?? "-", MARGIN, infoY + 11, {
    size: 10,
    bold: true,
    maxWidth: leftWidth,
  });

  let infoHeight = 19;

  if (schedule.notes) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(COLORS.muted);
    const lines = doc.splitTextToSize(String(schedule.notes), leftWidth);
    doc.text(lines, MARGIN, infoY + 15.5);
    infoHeight = Math.max(infoHeight, 15.5 + lines.length * 3.2);
  }

  fill(COLORS.tint, panelX, infoY, 90, infoHeight);
  fill(COLORS.dark, panelX, infoY, 1.4, infoHeight);

  [
    ["Periode", formatMonth(schedule.month)],
    ["Jumlah karyawan", `${rows.length} orang`],
    ["Diekspor", timestamp()],
  ].forEach(([label, value], index) => {
    const y = infoY + 5.5 + index * 5.2;

    put(label, panelX + 6, y, { size: 7.5, color: COLORS.muted });
    put(value, contentRight - 4, y, { size: 7.5, bold: true, align: "right" });

    if (index < 2) {
      doc.setDrawColor(COLORS.line);
      doc.setLineWidth(0.2);
      doc.line(panelX + 6, y + 1.8, contentRight - 4, y + 1.8);
    }
  });

  const top = infoY + infoHeight + 5;

  /* ------------------------------ Tabel ---------------------------------- */

  const dayWidth =
    (width - NO_WIDTH - NAME_WIDTH - summaryColumns.length * SUMMARY_WIDTH) /
    Math.max(dates.length, 1);

  // Hari spesial mengalahkan warna Minggu di header
  const headStyle = (day) => {
    const special = day.special_dates?.[0];
    if (!special) {
      return { fillColor: day.is_sunday ? COLORS.sunday : COLORS.dark };
    }
    const color = specialColor(special);
    return { fillColor: color, textColor: contrastColor(color) };
  };

  const head = [
    [
      { content: "No", rowSpan: 2 },
      { content: "Nama", rowSpan: 2, styles: { halign: "left" } },
      ...dates.map((day) => ({
        content: WEEKDAYS[day.weekday],
        styles: { ...headStyle(day), fontStyle: "normal", fontSize: 5 },
      })),
      ...summaryColumns.map((code) => ({ content: code, rowSpan: 2 })),
    ],
    dates.map((day) => ({
      content: String(day.day),
      styles: { ...headStyle(day), valign: "top", minCellHeight: 6 },
      specialDates: day.special_dates ?? [],
    })),
  ];

  const body = rows.map((row, index) => {
    const zebra = index % 2 === 1 ? { fillColor: COLORS.zebra } : {};
    const counts = Object.fromEntries(summaryColumns.map((code) => [code, 0]));

    const dayCells = dates.map((day) => {
      const item = itemById[cells[`${row.employee.id}|${day.date}`]];

      if (!item) {
        const special = day.special_dates?.[0];
        let styles = day.is_sunday ? { fillColor: COLORS.sundayTint } : zebra;
        if (special) {
          styles = { fillColor: tintColor(specialColor(special), 0.18) };
        }
        return { content: "", styles };
      }

      if (item.code in counts) counts[item.code] += 1;

      return {
        content: item.code,
        styles: {
          fillColor: toColor(item.color, COLORS.white),
          textColor: toColor(item.text_color, COLORS.black),
          fontStyle: "bold",
        },
      };
    });

    return [
      { content: String(index + 1), styles: zebra },
      // Digambar manual di didDrawCell supaya ID tipis seperti SKU di invoice
      {
        content: "",
        employee: row.employee,
        styles: { ...zebra, minCellHeight: 7.5 },
      },
      ...dayCells,
      ...summaryColumns.map((code) => ({
        content: String(counts[code]),
        styles: {
          fillColor: COLORS.tint,
          textColor: COLORS.dark,
          fontStyle: "bold",
        },
      })),
    ];
  });

  const columnStyles = {
    0: { cellWidth: NO_WIDTH },
    1: { cellWidth: NAME_WIDTH },
  };
  dates.forEach((_, index) => {
    columnStyles[2 + index] = { cellWidth: dayWidth };
  });
  summaryColumns.forEach((_, index) => {
    columnStyles[2 + dates.length + index] = { cellWidth: SUMMARY_WIDTH };
  });

  // Posisi kolom hari spesial di halaman yang sedang digambar
  const frames = new Map();

  autoTable(doc, {
    startY: top,
    head,
    body,
    theme: "grid",
    margin: { left: MARGIN, right: MARGIN, top: 10, bottom: BOTTOM_SPACE },
    rowPageBreak: "avoid",
    styles: {
      fontSize: 6,
      cellPadding: 0.4,
      halign: "center",
      valign: "middle",
      textColor: COLORS.black,
      lineColor: COLORS.line,
      lineWidth: 0.15,
      minCellHeight: 6,
      overflow: "hidden",
    },
    headStyles: {
      fillColor: COLORS.dark,
      textColor: COLORS.white,
      minCellHeight: 4,
    },
    columnStyles,
    // Bar aksen, nama + ID karyawan, dan penanda hari spesial.
    didDrawCell: ({ section, column, row, cell }) => {
      const day = dates[column.index - 2];
      const special = day?.special_dates?.[0];

      if (special) {
        const frame = frames.get(column.index) ?? {
          x: cell.x,
          w: cell.width,
          top: cell.y,
          bottom: cell.y,
          color: specialColor(special),
        };
        frame.top = Math.min(frame.top, cell.y);
        frame.bottom = Math.max(frame.bottom, cell.y + cell.height);
        frames.set(column.index, frame);
      }

      // Bar aksen di kiri header, sama seperti tabel invoice.
      if (section === "head" && column.index === 0 && row.index === 0) {
        fill(COLORS.accent, cell.x, cell.y, 1.4, cell.height);
      }

      const employee = cell.raw?.employee;
      if (section === "body" && employee) {
        const x = cell.x + 1.2;
        const maxWidth = cell.width - 2.4;
        const middle = cell.y + cell.height / 2;
        const code = employee.display_id;

        // Potong dengan "..." kalau tidak muat
        const fit = (text, size, bold) => {
          doc.setFont("helvetica", bold ? "bold" : "normal");
          doc.setFontSize(size);
          let value = String(text);
          if (doc.getTextWidth(value) <= maxWidth) return value;
          while (value && doc.getTextWidth(`${value}...`) > maxWidth) {
            value = value.slice(0, -1);
          }
          return `${value.trimEnd()}...`;
        };

        put(
          fit(employee.name ?? "-", 6.5, true),
          x,
          code ? middle - 0.5 : middle + 0.8,
          { size: 6.5, bold: true },
        );
        if (code) {
          put(fit(code, 5.5, false), x, middle + 2.2, {
            size: 5.5,
            color: COLORS.muted,
          });
        }
        return;
      }

      // Lebih dari satu hari spesial di tanggal yang sama: garis warna tambahan
      const marks = cell.raw?.specialDates;
      if (section !== "head" || !marks || marks.length < 2) return;

      const stripe = cell.width / marks.length;
      marks.forEach((mark, index) => {
        fill(
          specialColor(mark),
          cell.x + index * stripe,
          cell.y + cell.height - 1.4,
          stripe,
          1.4,
        );
      });
    },
    // Bingkai digambar setelah semua sel, supaya tidak tertimpa sel sebelahnya
    didDrawPage: () => {
      frames.forEach(({ x, w, top: y1, bottom, color }) => {
        doc.setDrawColor(color);
        doc.setLineWidth(0.7);
        doc.rect(x, y1, w, bottom - y1, "S");
      });
      frames.clear();
    },
  });

  /* ---------- Hari spesial & keterangan (grid) ---------- */

  let y = doc.lastAutoTable.finalY + 6;

  function section(title, list, columns, drawEntry) {
    if (list.length === 0) return;

    const columnWidth = width / columns;
    const lineCount = Math.ceil(list.length / columns);

    // Label tidak ditinggal sendirian di bawah halaman.
    if (y + 15 > pageHeight - BOTTOM_SPACE) {
      doc.addPage();
      y = 10;
    }

    fill(COLORS.accent, MARGIN, y, 10, 0.9);
    put(title, MARGIN, y + 5, { size: 8.5, bold: true, color: COLORS.dark });
    y += 8;

    for (let line = 0; line < lineCount; line += 1) {
      if (y + 6 > pageHeight - BOTTOM_SPACE) {
        doc.addPage();
        y = 10;
      }

      list
        .slice(line * columns, (line + 1) * columns)
        .forEach((entry, index) => {
          drawEntry(entry, MARGIN + index * columnWidth, y, columnWidth);
        });

      y += 6;
    }

    y += 3;
  }

  // Label tanggal berwarna sama dengan kolomnya di tabel
  section("HARI SPESIAL", specialDates, 4, (special, x, yy, w) => {
    const color = specialColor(special);

    doc.setFillColor(color);
    doc.roundedRect(x, yy, 14, 4.6, 1, 1, "F");
    put(formatShortDate(special.date), x + 7, yy + 3.2, {
      size: 6.5,
      bold: true,
      color: contrastColor(color),
      align: "center",
    });
    put(special.name, x + 16, yy + 3.2, {
      size: 7,
      bold: true,
      maxWidth: w - 18,
    });
  });

  section("KETERANGAN", items, 4, (item, x, yy, w) => {
    doc.setFillColor(toColor(item.color, COLORS.white));
    doc.setDrawColor(COLORS.border);
    doc.setLineWidth(0.2);
    doc.roundedRect(x, yy, 10, 4.6, 1, 1, "FD");
    put(item.code, x + 5, yy + 3.2, {
      size: 6.5,
      bold: true,
      color: toColor(item.text_color, COLORS.black),
      align: "center",
    });

    const time = formatTimeRange(item);
    const text = [
      item.name,
      time !== "—" ? time : null,
      categoryLabel(item.category),
      item.is_active ? null : "nonaktif",
    ]
      .filter(Boolean)
      .join(" · ")
      .replace(/[–—]/g, "-"); // font bawaan PDF

    put(text, x + 12, yy + 3.2, {
      size: 7,
      color: COLORS.muted,
      maxWidth: w - 14,
    });
  });

  /* ---------- Footer di setiap halaman ---------- */

  const footer = [storeName, ...contacts].join("   |   ");
  const pages = doc.getNumberOfPages();

  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);

    if (page > 1) gradientRect(0, 0, pageWidth, 2.5);

    doc.setDrawColor(COLORS.border);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, pageHeight - 13, contentRight, pageHeight - 13);

    put(footer, MARGIN, pageHeight - 8.5, {
      size: 7,
      color: COLORS.faint,
      maxWidth: 200,
    });
    put(`Halaman ${page} dari ${pages}`, contentRight, pageHeight - 8.5, {
      size: 7,
      color: COLORS.faint,
      align: "right",
    });

    fill(COLORS.dark, 0, pageHeight - 2.5, pageWidth, 2.5);
  }

  doc.save(`jadwal_${schedule.month}.pdf`);
}

/* -------------------------------- Component ------------------------------- */

/**
 * schedule: detail jadwal dari GET /owner/schedules/:id
 * getCells: () => peta { "employeeId|YYYY-MM-DD": itemId } sesuai isi layar
 * beforeExport: dipanggil dulu, misalnya untuk mengirim perubahan yang tertunda
 * logoUrl: URL atau data URL logo toko (sama dengan yang dipakai invoice)
 * store: data toko (store_name/name, store_address/address, dst.)
 */
export default function ExportScheduleButton({
  schedule,
  getCells,
  beforeExport,
  logoUrl = "",
  store,
  disabled = false,
}) {
  const [exporting, setExporting] = useState(false);

  async function handleExport() {
    if (exporting) return;
    setExporting(true);

    try {
      await beforeExport?.();
      await exportSchedulePdf(schedule, getCells(), logoUrl, store);
      notify.success("File jadwal berhasil diunduh.");
    } catch (error) {
      notify.error(describeError(error) || "Gagal membuat file PDF.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={exporting || disabled}
      aria-busy={exporting}
      className={BTN_OUTLINE}
    >
      {exporting ? (
        <>
          <Spinner />
          Menyiapkan…
        </>
      ) : (
        <>
          <FiDownload size={16} aria-hidden="true" />
          Export PDF
        </>
      )}
    </button>
  );
}
