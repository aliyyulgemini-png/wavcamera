import { jsPDF } from "jspdf";

import {
  CLASS_LABEL,
  ORIGIN_LABEL,
  SECTIONS,
  STATUS_LABEL,
  TYPE_LABEL,
  formatDate,
  formatRupiah,
} from "./qc-shared.jsx";

/* Gaya identik dengan PDF invoice. Warna mengikuti palet aplikasi (global.css):
   gradient #7b0a67 → #de23e8, hitam, merah #dc2626, biru #2563eb, ungu #7c3aed.
   Abu-abu adalah hitam dengan opasitas, sama seperti text-second/60 di web. */
const PDF_COLORS = {
  gradDark: [123, 10, 103], // #7b0a67
  gradLight: [222, 35, 232], // #de23e8
  text: [0, 0, 0], // --second
  muted: [102, 102, 102], // second/60
  faint: [153, 153, 153], // second/40
  line: [230, 230, 230], // second/10
  border: [217, 217, 217], // second/15
  panel: [245, 245, 245], // second/4
  white: [255, 255, 255],
  blue: [37, 99, 235], // #2563eb
  blueTint: [235, 240, 253],
  violet: [124, 58, 237], // #7c3aed
  violetTint: [242, 238, 254],
  red: [220, 38, 38], // #dc2626
  redTint: [253, 236, 236],
};

const SECTION_FIELD = {
  PHYSICAL: "physical",
  FUNCTION: "functions",
  ACCESSORY: "accessories",
  COMPLETENESS: "completeness",
};

const VALUE_HEADER = {
  PHYSICAL: "KERUSAKAN",
  FUNCTION: "KONDISI",
  ACCESSORY: "KONDISI",
  COMPLETENESS: "KELENGKAPAN",
};

const LOGO_MAX_SIDE = 400;

/**
 * Memuat gambar (URL atau data URL) lalu mengubahnya ke PNG lewat canvas,
 * supaya format apa pun (webp, svg, dll) bisa dipakai jsPDF.
 * Mengembalikan null kalau gagal, jadi PDF tetap jadi tanpa logo.
 */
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

function hasValue(value) {
  return value !== null && value !== undefined && String(value).trim() !== "";
}

function displayValue(value) {
  return hasValue(value) ? String(value) : "-";
}

/* Ambil nilai pertama yang terisi dari beberapa kemungkinan nama field. */
function pickStoreValue(store, keys) {
  for (const key of keys) {
    const value = store?.[key];
    if (hasValue(value)) return String(value).trim();
  }
  return "";
}

/* Terima "wav.camera", "@wav.camera", atau URL instagram.com/wav.camera -> "@wav.camera" */
function formatInstagram(value) {
  const handle = String(value ?? "")
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "");
  return handle ? `@${handle}` : "";
}

function formatPrintDate() {
  return `${new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date())} WIB`;
}

function buildFileName(qc) {
  const name = String(qc.product_name || "produk")
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  const date = String(qc.date ?? "").slice(0, 10) || "tanpa-tanggal";
  return `QC-${name || "produk"}-${date}.pdf`;
}

/**
 * @param {{ qc: object, store?: object }} params
 */
export async function downloadQcPdf({ qc, store: rawStore }) {
  const store = rawStore?.data ?? rawStore;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  doc.setProperties({
    title: `QC ${qc.product_name ?? ""}`.trim(),
    subject: `Quality control ${store?.name ?? ""}`.trim(),
  });

  const C = PDF_COLORS;
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentRight = pageWidth - margin;
  const contentWidth = contentRight - margin;
  const rightColX = 106;
  const topStart = 12;
  const bottomLimit = pageHeight - 17;
  let y = 0;

  const logo = await loadPdfImage(store?.logo_url);

  /* ---------- Helper gambar ---------- */

  function put(
    text,
    x,
    yy,
    { size = 9, bold = false, color = C.text, align = "left", maxWidth } = {},
  ) {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);

    if (maxWidth) {
      const lines = doc.splitTextToSize(String(text), maxWidth);
      doc.text(lines, x, yy, { align });
      return lines.length;
    }

    doc.text(String(text), x, yy, { align });
    return 1;
  }

  function wrap(text, size, bold, maxWidth) {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    return doc.splitTextToSize(String(text), maxWidth);
  }

  /* Potong teks satu baris dengan "…" bila melebihi lebar. */
  function fitText(text, size, bold, maxWidth) {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);

    let value = String(text);
    if (doc.getTextWidth(value) <= maxWidth) return value;

    while (value.length > 1 && doc.getTextWidth(`${value}…`) > maxWidth) {
      value = value.slice(0, -1);
    }
    return `${value.trimEnd()}…`;
  }

  /* Gradient horizontal: gelap di kiri, terang di kanan (seperti bg-grad). */
  function gradientRect(x, yy, w, h) {
    const steps = Math.max(2, Math.ceil(w / 0.8));
    const stepW = w / steps;

    for (let i = 0; i < steps; i += 1) {
      const t = i / (steps - 1);
      doc.setFillColor(
        Math.round(C.gradDark[0] + (C.gradLight[0] - C.gradDark[0]) * t),
        Math.round(C.gradDark[1] + (C.gradLight[1] - C.gradDark[1]) * t),
        Math.round(C.gradDark[2] + (C.gradLight[2] - C.gradDark[2]) * t),
      );
      doc.rect(x + i * stepW, yy, stepW + 0.25, h, "F");
    }
  }

  function fitImage(image, x, yy, boxW, boxH) {
    const props = doc.getImageProperties(image.data);
    const ratio = Math.min(boxW / props.width, boxH / props.height);
    const w = props.width * ratio;
    const h = props.height * ratio;
    doc.addImage(
      image.data,
      image.format,
      x + (boxW - w) / 2,
      yy + (boxH - h) / 2,
      w,
      h,
    );
  }

  function hLine(yy, color = C.line, x1 = margin, x2 = contentRight) {
    doc.setDrawColor(...color);
    doc.setLineWidth(0.2);
    doc.line(x1, yy, x2, yy);
  }

  function pill(text, x, yy, { color, tint, align = "left" }) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    const w = doc.getTextWidth(text) + 7;
    const startX = align === "right" ? x - w : x;

    doc.setFillColor(...tint);
    doc.roundedRect(startX, yy, w, 5.2, 2.6, 2.6, "F");
    put(text, startX + w / 2, yy + 3.7, {
      size: 7,
      bold: true,
      color,
      align: "center",
    });

    return w;
  }

  function sectionLabel(text, x, yy) {
    put(text, x, yy, { size: 7, bold: true, color: C.muted });
  }

  function newPage() {
    doc.addPage();
    gradientRect(0, 0, pageWidth, 2.5);
    y = topStart;
  }

  function ensure(height) {
    if (y + height > bottomLimit) newPage();
  }

  /* Warna nilai tabel dari "tone" yang dipakai di UI. */
  function toneColor(tone) {
    return (
      {
        red: C.red,
        failure: C.red,
        blue: C.blue,
        success: C.blue,
        violet: C.violet,
        pending: C.violet,
        strong: C.violet,
      }[tone] ?? C.muted
    );
  }

  /* ---------- Data turunan ---------- */
  const isDeal = qc.status === "DEAL";
  const statusInfo = STATUS_LABEL[qc.status] ?? STATUS_LABEL.CANCEL;
  const statusLabel = String(
    statusInfo?.label ?? qc.status ?? "-",
  ).toUpperCase();
  const statusColor = isDeal ? C.blue : C.red;
  const statusTint = isDeal ? C.blueTint : C.redTint;

  /* ---------- Halaman 1: bar gradient + header ---------- */
  gradientRect(0, 0, pageWidth, 2.5);

  const logoSize = 13;
  const logoY = 8;

  if (logo) {
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.2);
    doc.roundedRect(margin, logoY, logoSize, logoSize, 2, 2, "S");
    fitImage(logo, margin + 1, logoY + 1, logoSize - 2, logoSize - 2);
  } else {
    gradientRect(margin, logoY, logoSize, logoSize);
    put(
      String(store?.name || "S")
        .charAt(0)
        .toUpperCase(),
      margin + logoSize / 2,
      logoY + 9,
      { size: 14, bold: true, color: C.white, align: "center" },
    );
  }

  const storeAddress = pickStoreValue(store, [
    "address",
    "store_address",
    "alamat",
    "full_address",
    "location",
  ]);
  const storePhone = pickStoreValue(store, [
    "phone",
    "phone_number",
    "telephone",
    "telp",
    "whatsapp",
    "mobile",
    "contact",
  ]);
  const storeEmail = pickStoreValue(store, [
    "email",
    "store_email",
    "contact_email",
  ]);
  const storeInstagram = formatInstagram(
    pickStoreValue(store, ["instagram", "instagram_handle", "ig"]),
  );

  const storeContacts = [
    storePhone && `Telp: ${storePhone}`,
    storeEmail,
    storeInstagram,
  ]
    .filter(Boolean)
    .join("   |   ");

  const storeX = margin + logoSize + 4;
  let storeY = logoY + 4;

  storeY +=
    put(String(store?.name || "-").toUpperCase(), storeX, storeY, {
      size: 11.5,
      bold: true,
      maxWidth: 74,
    }) * 4.4;

  if (storeAddress) {
    storeY +=
      put(storeAddress, storeX, storeY, {
        size: 7,
        color: C.muted,
        maxWidth: 74,
      }) * 3.2;
  }

  if (storeContacts) {
    storeY +=
      put(storeContacts, storeX, storeY, {
        size: 7,
        color: C.muted,
        maxWidth: 74,
      }) * 3.2;
  }

  put("QUALITY CONTROL", contentRight, 16, {
    size: 17,
    bold: true,
    align: "right",
  });
  put(`Tanggal ${formatDate(qc.date)}`, contentRight, 21.5, {
    size: 8,
    color: C.muted,
    align: "right",
  });
  pill(statusLabel, contentRight, 24, {
    color: statusColor,
    tint: statusTint,
    align: "right",
  });

  const headerBottom = Math.max(logoY + logoSize, storeY, 30);
  hLine(headerBottom + 2, C.border);

  /* ---------- Produk + info unit ---------- */
  const infoY = headerBottom + 6;
  const colGap = 6;
  const leftW = rightColX - margin - colGap;
  const rightW = contentRight - rightColX;

  const productLines = wrap(
    displayValue(qc.product_name),
    9.5,
    true,
    leftW - 12,
  );
  const metaText = [TYPE_LABEL[qc.type], formatDate(qc.date)]
    .filter(Boolean)
    .join("   ·   ");
  const metaLines = metaText ? wrap(metaText, 7.5, false, leftW - 12) : [];

  const nameBase = infoY + 10.5;
  const metaBase = nameBase + productLines.length * 4.2;
  const tileH = 11;
  const tilesY = metaBase + (Math.max(metaLines.length, 1) - 1) * 3.5 + 3;
  const leftContentH = tilesY + tileH + 4 - infoY;

  const detailRows = [
    ["SKU", displayValue(qc.sku)],
    ["Serial number", displayValue(qc.serial_number)],
    ["Pengirim", displayValue(qc.sender_name)],
    ["Nomor resi", displayValue(qc.tracking_number)],
    ["PIC", displayValue(qc.pic)],
  ];

  const rowStep = 4.6;
  const rightContentH = 11 + detailRows.length * rowStep + 1.5;
  const panelH = Math.max(leftContentH, rightContentH, 22);

  // Panel kiri
  doc.setFillColor(...C.panel);
  doc.roundedRect(margin, infoY, leftW, panelH, 2, 2, "F");
  gradientRect(margin, infoY + 3, 1.2, panelH - 6);

  sectionLabel("PRODUK", margin + 6, infoY + 5.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...C.text);
  doc.text(productLines, margin + 6, nameBase);

  if (metaLines.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...C.muted);
    doc.text(metaLines, margin + 6, metaBase);
  }

  // Dua kotak hitungan di dalam panel kiri
  const tileGap = 3;
  const tileW = (leftW - 12 - tileGap) / 2;

  [
    ["KERUSAKAN FISIK", qc.defect_count, C.red],
    ["MINOR", qc.minor_count, C.violet],
  ].forEach(([label, value, activeColor], index) => {
    const count = Number(value) || 0;
    const tx = margin + 6 + index * (tileW + tileGap);

    doc.setFillColor(...C.white);
    doc.roundedRect(tx, tilesY, tileW, tileH, 1.5, 1.5, "F");
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.2);
    doc.roundedRect(tx, tilesY, tileW, tileH, 1.5, 1.5, "S");

    put(label, tx + 4, tilesY + 4.2, { size: 6.5, bold: true, color: C.muted });
    put(String(count), tx + 4, tilesY + 9, {
      size: 11,
      bold: true,
      color: count > 0 ? activeColor : C.text,
    });
  });

  // Panel kanan
  doc.setDrawColor(...C.border);
  doc.setLineWidth(0.2);
  doc.roundedRect(rightColX, infoY, rightW, panelH, 2, 2, "S");

  sectionLabel("INFO UNIT", rightColX + 6, infoY + 5.5);

  detailRows.forEach(([label, value], index) => {
    const rowY = infoY + 11 + index * rowStep;
    put(label, rightColX + 6, rowY, { size: 7.5, color: C.muted });
    put(fitText(value, 7.5, true, 46), contentRight - 6, rowY, {
      size: 7.5,
      bold: true,
      align: "right",
    });
  });

  y = infoY + panelH + 8;

  /* ---------- Helper bagian + tabel ---------- */
  const tableHeaderH = 7;

  function sectionHeading(label, countLabel) {
    gradientRect(margin, y, 1.2, 4.5);
    put(label.toUpperCase(), margin + 4, y + 3.5, { size: 8.5, bold: true });
    put(countLabel, contentRight, y + 3.5, {
      size: 7.5,
      color: C.muted,
      align: "right",
    });
    y += 8;
  }

  /**
   * rows: [{ name, note?, value?: { text, color } }]
   */
  function renderTable({ numbered = false, nameHeader, valueHeader, rows }) {
    const colName = numbered ? margin + 13 : margin + 4;
    const valueX = contentRight - 4;
    const nameWidth = valueHeader ? 100 : contentWidth - 20;

    function drawHeader(yy) {
      gradientRect(margin, yy, contentWidth, tableHeaderH);

      const opt = { size: 7.5, bold: true, color: C.white };
      if (numbered) put("NO", margin + 4, yy + 4.7, opt);
      put(nameHeader, colName, yy + 4.7, opt);
      if (valueHeader) {
        put(valueHeader, valueX, yy + 4.7, { ...opt, align: "right" });
      }
    }

    ensure(tableHeaderH + 10);
    drawHeader(y);
    y += tableHeaderH;

    rows.forEach((row, index) => {
      const nameLines = wrap(displayValue(row.name), 8.5, true, nameWidth);
      const noteLines = hasValue(row.note)
        ? wrap(row.note, 7, false, nameWidth)
        : [];

      const rowH = Math.max(
        2.6 + nameLines.length * 3.6 + noteLines.length * 3 + 1.6,
        6.5,
      );

      if (y + rowH > bottomLimit) {
        newPage();
        drawHeader(y);
        y += tableHeaderH;
      }

      const baseY = y + 4.4;

      if (numbered) {
        put(String(index + 1), margin + 4, baseY, { size: 8, color: C.muted });
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...C.text);
      doc.text(nameLines, colName, baseY);

      if (noteLines.length > 0) {
        const afterName = baseY + (nameLines.length - 1) * 3.6;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(...C.muted);
        doc.text(noteLines, colName, afterName + 3.2);
      }

      if (row.value) {
        put(fitText(row.value.text, 8, true, 55), valueX, baseY, {
          size: 8,
          bold: true,
          color: row.value.color,
          align: "right",
        });
      }

      y += rowH;
      hLine(y);
    });

    y += 7;
  }

  function entryValue(section, entry) {
    if (section === "PHYSICAL") {
      return entry.checked
        ? { text: "Minor", color: C.red }
        : { text: "Tidak ada", color: C.muted };
    }

    if (section === "COMPLETENESS") {
      return entry.checked
        ? {
            text: `Ada${entry.origin ? ` · ${ORIGIN_LABEL[entry.origin] ?? entry.origin}` : ""}`,
            color: C.blue,
          }
        : { text: "Tidak ada", color: C.muted };
    }

    const info = CLASS_LABEL[entry.classification] ?? CLASS_LABEL.NORMAL;
    return {
      text: info?.label ?? "-",
      color: toneColor(info?.tone),
    };
  }

  /* ---------- Checklist per bagian ---------- */
  SECTIONS.forEach((section) => {
    const entries = qc[SECTION_FIELD[section.value]] ?? [];

    ensure(8 + tableHeaderH + 10);
    sectionHeading(section.label, `${entries.length} item`);

    if (entries.length === 0) {
      put("Tidak ada isian.", margin + 4, y + 1, { size: 8.5, color: C.muted });
      y += 10;
      return;
    }

    renderTable({
      nameHeader: "ITEM",
      valueHeader: VALUE_HEADER[section.value],
      rows: entries.map((entry) => ({
        name: entry.name,
        note: entry.note,
        value: entryValue(section.value, entry),
      })),
    });
  });

  /* ---------- Tambahan ---------- */
  const extras = qc.extras ?? [];

  ensure(8 + tableHeaderH + 10);
  sectionHeading("Tambahan", `${extras.length} barang`);

  if (extras.length === 0) {
    put("Tidak ada tambahan.", margin + 4, y + 1, {
      size: 8.5,
      color: C.muted,
    });
    y += 10;
  } else {
    renderTable({
      numbered: true,
      nameHeader: "NAMA BARANG",
      rows: extras.map((extra) => ({ name: extra.name })),
    });
  }

  /* ---------- Footer & nomor halaman di setiap halaman ---------- */
  const totalPages = doc.getNumberOfPages();
  const footerText = [store?.name, `Dicetak ${formatPrintDate()}`]
    .filter(Boolean)
    .join("   |   ");

  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);

    hLine(pageHeight - 13, C.border);
    put(footerText, margin, pageHeight - 8.5, {
      size: 7,
      color: C.faint,
      maxWidth: 140,
    });
    put(`Halaman ${page} dari ${totalPages}`, contentRight, pageHeight - 8.5, {
      size: 7,
      color: C.faint,
      align: "right",
    });
  }

  doc.save(buildFileName(qc));
}
