/**
 * نظام مصطفى الشرنوبي — وحدة الطباعة والباركود
 * Supports: 80mm Thermal Receipts, Serial-Only Barcode Labels (no prices), Device Labels, and A4 Reports
 */

function resolveStoreName(settings) {
  const raw = String(settings?.storeName || "").trim();
  if (!raw || raw.includes("الشربنوبي")) return "مصطفى الشرنوبي";
  return raw;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Generates a crisp deterministic SVG barcode graphic for any alphanumeric code.
 */
export function generateBarcodeSVG(code, { height = 42, width = 220 } = {}) {
  const text = String(code || "0000000000").trim();
  const bars = [];
  // Start guard
  bars.push(2, 1, 1, 2, 1, 1);

  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    // Deterministic 6-bar pattern per character
    const p1 = (ch % 3) + 1;
    const p2 = ((ch >> 1) % 2) + 1;
    const p3 = ((ch >> 2) % 3) + 1;
    const p4 = ((ch >> 3) % 2) + 1;
    const p5 = ((ch >> 4) % 2) + 1;
    const p6 = 1;
    bars.push(p1, p2, p3, p4, p5, p6);
  }

  // Stop guard
  bars.push(2, 1, 1, 1, 2, 2);

  const totalUnits = bars.reduce((a, b) => a + b, 0);
  let x = 0;
  const rects = [];
  bars.forEach((u, idx) => {
    const w = (u / totalUnits) * width;
    if (idx % 2 === 0) {
      rects.push(`<rect x="${x.toFixed(2)}" y="0" width="${Math.max(0.8, w).toFixed(2)}" height="${height}" fill="#111C44"/>`);
    }
    x += w;
  });

  return `<svg viewBox="0 0 ${width} ${height}" class="w-full h-auto" style="max-width:${width}px;height:${height}px;display:block;margin:0 auto;" role="img" aria-label="باركود ${escapeHtml(text)}">${rects.join("")}</svg>`;
}

/**
 * Builds HTML for an 80mm thermal receipt (used both for live preview & printing)
 */
export function buildThermalReceiptHtml(invoice, settings) {
  const storeName = escapeHtml(resolveStoreName(settings));
  const subtitle = escapeHtml(settings?.storeSubtitle || "للموبايلات والإكسسوارات");
  const phone = escapeHtml(settings?.phone || "");
  const address = escapeHtml(settings?.address || "");
  const footer = escapeHtml(settings?.receiptFooter || "");
  const logoHtml = settings?.logoDataUrl
    ? `<img src="${settings.logoDataUrl}" alt="${storeName}" style="width:46px;height:46px;object-fit:contain;margin:0 auto 6px;display:block;border-radius:8px;">`
    : "";

  const paymentLabels = {
    cash: "نقدي (Cash)",
    transfer: "تحويل بنكي / إنستاباي",
    wallet: "محفظة إلكترونية"
  };

  const itemsRows = (invoice.items || [])
    .map(
      (it) => `
      <tr>
        <td style="padding:5px 0;border-bottom:1px dashed #CBD5E1;vertical-align:top;">
          <div style="font-weight:700;font-size:12px;color:#0F172A;">${escapeHtml(it.name)}</div>
          ${it.imei ? `<div style="font-family:'Red Hat Mono',monospace;font-size:10px;direction:ltr;text-align:right;color:#334155;">IMEI: ${escapeHtml(it.imei)}</div>` : ""}
          ${it.serial ? `<div style="font-family:'Red Hat Mono',monospace;font-size:10px;direction:ltr;text-align:right;color:#334155;">SN: ${escapeHtml(it.serial)}</div>` : ""}
          ${it.batteryHealth ? `<div style="font-size:10px;color:#475569;">صحة البطارية: ${escapeHtml(it.batteryHealth)}%</div>` : ""}
        </td>
        <td style="padding:5px 4px;border-bottom:1px dashed #CBD5E1;text-align:center;font-family:'Red Hat Mono',monospace;font-size:11px;">${Number(it.qty || 1)}</td>
        <td style="padding:5px 0;border-bottom:1px dashed #CBD5E1;text-align:left;font-family:'Red Hat Mono',monospace;font-size:11px;font-weight:700;">${Number(it.total || it.unitPrice || 0).toLocaleString()}</td>
      </tr>
    `
    )
    .join("");

  const isPurchase = invoice.type === "purchase";
  const docTitle = isPurchase ? "إيصال شراء جهاز" : "فاتورة بيع ضريبية مبسطة";

  return `
    <div dir="rtl" style="width:76mm;max-width:100%;margin:0 auto;font-family:'Cairo',sans-serif;background:#FFFFFF;color:#0F172A;padding:10px 8px;border:1px solid #E2E8F0;border-radius:8px;">
      <div style="text-align:center;border-bottom:2px solid #111C44;padding-bottom:8px;margin-bottom:8px;">
        ${logoHtml}
        <div style="font-size:18px;font-weight:800;color:#111C44;">${storeName}</div>
        <div style="font-size:11px;color:#475569;">${subtitle}</div>
        ${phone ? `<div style="font-size:11px;font-family:'Red Hat Mono',monospace;margin-top:2px;">${phone}</div>` : ""}
        ${address ? `<div style="font-size:10px;color:#475569;margin-top:2px;">${address}</div>` : ""}
      </div>

      <div style="text-align:center;background:#F8FAFC;padding:4px;border-radius:4px;margin-bottom:8px;font-size:12px;font-weight:700;color:#111C44;">
        ${docTitle}
      </div>

      <div style="font-size:11px;line-height:1.7;margin-bottom:8px;border-bottom:1px dashed #94A3B8;padding-bottom:6px;">
        <div style="display:flex;justify-content:space-between;">
          <span>رقم الفاتورة:</span>
          <strong style="font-family:'Red Hat Mono',monospace;direction:ltr;">${escapeHtml(invoice.invoiceNumber || "INV-2026")}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;">
          <span>التاريخ:</span>
          <span style="font-family:'Red Hat Mono',monospace;">${escapeHtml(invoice.date || new Date().toISOString().slice(0, 10))}</span>
        </div>
        <div style="display:flex;justify-content:space-between;">
          <span>${isPurchase ? "البائع / المورد:" : "العميل:"}</span>
          <strong>${escapeHtml(invoice.customerName || "عميل نقدي")}</strong>
        </div>
        ${invoice.customerPhone ? `<div style="display:flex;justify-content:space-between;"><span>الهاتف:</span><span style="font-family:'Red Hat Mono',monospace;">${escapeHtml(invoice.customerPhone)}</span></div>` : ""}
      </div>

      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;">
        <thead>
          <tr style="border-bottom:1.5px solid #111C44;font-size:11px;color:#334155;">
            <th style="text-align:right;padding-bottom:4px;">الصنف</th>
            <th style="text-align:center;padding-bottom:4px;">ك</th>
            <th style="text-align:left;padding-bottom:4px;">الإجمالي</th>
          </tr>
        </thead>
        <tbody>${itemsRows}</tbody>
      </table>

      <div style="font-size:12px;line-height:1.8;border-top:1.5px solid #111C44;padding-top:6px;">
        <div style="display:flex;justify-content:space-between;">
          <span>الإجمالي الفرعي:</span>
          <span style="font-family:'Red Hat Mono',monospace;">${Number(invoice.subtotal || invoice.total || 0).toLocaleString()} ج.م</span>
        </div>
        ${Number(invoice.discount || 0) > 0 ? `<div style="display:flex;justify-content:space-between;color:#B45309;"><span>الخصم:</span><span style="font-family:'Red Hat Mono',monospace;">-${Number(invoice.discount).toLocaleString()} ج.م</span></div>` : ""}
        <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:800;color:#111C44;background:#FFEFCC;padding:4px 6px;border-radius:4px;margin:4px 0;">
          <span>الإجمالي النهائي:</span>
          <span style="font-family:'Red Hat Mono',monospace;">${Number(invoice.total || 0).toLocaleString()} ج.م</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11px;">
          <span>طريقة الدفع:</span>
          <span>${paymentLabels[invoice.paymentMethod] || "نقدي"}</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11px;">
          <span>المدفوع:</span>
          <span style="font-family:'Red Hat Mono',monospace;">${Number(invoice.paidAmount ?? invoice.total ?? 0).toLocaleString()} ج.م</span>
        </div>
        ${Number(invoice.remainingAmount || 0) > 0 ? `<div style="display:flex;justify-content:space-between;font-size:11px;color:#047857;"><span>المتبقي للعميل:</span><span style="font-family:'Red Hat Mono',monospace;">${Number(invoice.remainingAmount).toLocaleString()} ج.م</span></div>` : ""}
        ${Number(invoice.dueAmount || 0) > 0 ? `<div style="display:flex;justify-content:space-between;font-size:11px;color:#DC2626;font-weight:700;"><span>المتبقي آجل:</span><span style="font-family:'Red Hat Mono',monospace;">${Number(invoice.dueAmount).toLocaleString()} ج.م</span></div>` : ""}
      </div>

      <div style="margin-top:10px;text-align:center;">
        ${generateBarcodeSVG(invoice.invoiceNumber || "INV2026", { height: 28, width: 180 })}
      </div>

      ${footer ? `<div style="margin-top:8px;padding-top:6px;border-top:1px dashed #CBD5E1;font-size:10px;text-align:center;color:#475569;line-height:1.5;">${footer}</div>` : ""}
      <div style="margin-top:6px;font-size:10px;text-align:center;color:#64748B;">شكراً لتعاملكم مع ${storeName}</div>
    </div>
  `;
}

/**
 * Builds HTML for a Serial-Only Thermal Sticker (Strictly NO prices!)
 */
export function buildSerialOnlyStickerHtml(item, settings) {
  const storeName = escapeHtml(resolveStoreName(settings));
  const size = settings?.labelSize || "50x25";
  const widthMap = { "40x20": "40mm", "50x25": "50mm", "58x30": "58mm" };
  const w = widthMap[size] || "50mm";

  return `
    <div dir="rtl" style="width:${w};padding:6px 8px;border:1px dashed #CBD5E1;border-radius:6px;background:#FFFFFF;color:#111C44;text-align:center;font-family:'Cairo',sans-serif;page-break-inside:avoid;margin:6px auto;">
      <div style="font-size:11px;font-weight:800;letter-spacing:0.2px;margin-bottom:3px;color:#111C44;">${storeName}</div>
      ${generateBarcodeSVG(item.code, { height: 34, width: 170 })}
      <div style="font-family:'Red Hat Mono',monospace;font-size:11px;font-weight:700;margin-top:3px;direction:ltr;letter-spacing:0.5px;color:#0F172A;">${escapeHtml(item.code)}</div>
      ${item.codeType ? `<div style="font-size:9px;color:#64748B;">${escapeHtml(item.codeType)}</div>` : ""}
    </div>
  `;
}

function triggerPrintHtml(innerHtml) {
  let area = document.getElementById("printArea");
  if (!area) {
    area = document.createElement("div");
    area.id = "printArea";
    document.body.appendChild(area);
  }
  area.innerHTML = innerHtml;
  setTimeout(() => {
    window.print();
  }, 120);
}

export function printThermalReceipt(invoice, settings) {
  const html = buildThermalReceiptHtml(invoice, settings);
  triggerPrintHtml(html);
}

export function printSerialStickers(items, settings) {
  const stickers = [];
  for (const item of items) {
    const copies = Math.max(1, Number(item.copies) || 1);
    for (let i = 0; i < copies; i++) {
      stickers.push(buildSerialOnlyStickerHtml(item, settings));
    }
  }
  triggerPrintHtml(`<div style="display:flex;flex-direction:column;align-items:center;gap:8px;">${stickers.join("")}</div>`);
}

export function printDeviceBarcodeLabel(device, settings) {
  const storeName = escapeHtml(resolveStoreName(settings));
  const html = `
    <div dir="rtl" style="width:58mm;padding:8px 10px;border:1px solid #CBD5E1;border-radius:6px;background:#FFFFFF;color:#111C44;text-align:center;font-family:'Cairo',sans-serif;margin:8px auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;border-bottom:1px solid #E2E8F0;padding-bottom:3px;margin-bottom:4px;">
        <span>${storeName}</span>
        <span style="font-family:'Red Hat Mono',monospace;">${escapeHtml(device.batteryHealth)}%</span>
      </div>
      <div style="font-size:11px;font-weight:700;margin-bottom:4px;">${escapeHtml(device.model)} · ${escapeHtml(device.storage)}</div>
      ${generateBarcodeSVG(device.imei, { height: 34, width: 185 })}
      <div style="font-family:'Red Hat Mono',monospace;font-size:10px;font-weight:700;margin-top:3px;direction:ltr;">IMEI: ${escapeHtml(device.imei)}</div>
      <div style="font-family:'Red Hat Mono',monospace;font-size:9px;color:#475569;direction:ltr;">SN: ${escapeHtml(device.serial)}</div>
    </div>
  `;
  triggerPrintHtml(html);
}

export function printA4Report(title, subtitle, columns, rows, summaryHtml, settings) {
  const storeName = escapeHtml(resolveStoreName(settings));
  const phone = escapeHtml(settings?.phone || "");
  const address = escapeHtml(settings?.address || "");

  const ths = columns.map((c) => `<th style="padding:8px 10px;border:1px solid #CBD5E1;background:#EEF1F8;font-size:12px;text-align:right;">${escapeHtml(c)}</th>`).join("");
  const trs = rows
    .map(
      (r) =>
        `<tr>${r
          .map((cell) => `<td style="padding:7px 10px;border:1px solid #E2E8F0;font-size:12px;">${cell}</td>`)
          .join("")}</tr>`
    )
    .join("");

  const html = `
    <div dir="rtl" style="font-family:'Cairo',sans-serif;color:#111C44;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #111C44;padding-bottom:12px;margin-bottom:16px;">
        <div>
          <div style="font-size:22px;font-weight:800;color:#111C44;">${storeName}</div>
          <div style="font-size:12px;color:#475569;">${escapeHtml(settings?.storeSubtitle || "للموبايلات والإكسسوارات")} ${phone ? `· ${phone}` : ""}</div>
          ${address ? `<div style="font-size:11px;color:#64748B;">${address}</div>` : ""}
        </div>
        <div style="text-align:left;">
          <div style="font-size:16px;font-weight:700;color:#111C44;">${escapeHtml(title)}</div>
          <div style="font-size:11px;color:#475569;">${escapeHtml(subtitle || "")}</div>
          <div style="font-size:11px;font-family:'Red Hat Mono',monospace;color:#64748B;">تاريخ الطباعة: ${new Date().toLocaleDateString("en-GB")}</div>
        </div>
      </div>

      ${summaryHtml ? `<div style="margin-bottom:16px;">${summaryHtml}</div>` : ""}

      <table style="width:100%;border-collapse:collapse;">
        <thead><tr>${ths}</tr></thead>
        <tbody>${trs}</tbody>
      </table>
    </div>
  `;
  triggerPrintHtml(html);
}

/**
 * Exports tabular data to UTF-8 BOM CSV file compatible with Microsoft Excel Arabic
 */
export function exportToExcelCSV(filename, columns, rows) {
  const cleanCell = (val) => {
    const text = String(val ?? "").replace(/<[^>]*>/g, "").replace(/"/g, '""');
    return `"${text}"`;
  };
  const lines = [columns.map(cleanCell).join(",")];
  rows.forEach((r) => lines.push(r.map(cleanCell).join(",")));
  const bom = "\uFEFF";
  const blob = new Blob([bom + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
