import { store } from "../firebase.js";
import { initLayout, toast } from "../layout.js";
import { escapeHtml, exportToExcelCSV, printA4Report } from "../print.js";

document.getElementById("fileNotice")?.remove();
initLayout("reports");

const REPORT_TYPES = [
  { id: "sales", title: "المبيعات اليومية والشهرية", icon: "receipt_long" },
  { id: "profits", title: "الأرباح التفصيلي", icon: "trending_up" },
  { id: "sold_iphones", title: "الأجهزة المباعة", icon: "sell" },
  { id: "current_stock", title: "المخزون الحالي", icon: "inventory_2" },
  { id: "accessories", title: "تقرير الإكسسوارات", icon: "headphones" },
  { id: "purchased", title: "الأجهزة المشتراة", icon: "shopping_bag" },
  { id: "lifecycle", title: "تتبع حركة جهاز (IMEI)", icon: "timeline" }
];

let activeReport = "sales";
let trackedImeiQuery = "";

const selectorGrid = document.getElementById("reportSelectorGrid");
const summaryRow = document.getElementById("reportSummaryRow");
const bodyCard = document.getElementById("reportBodyCard");

let currentExportData = { title: "", subtitle: "", columns: [], rows: [], summaryHtml: "" };

function buildReportData(state) {
  const completedSales = state.invoices.filter((i) => i.type === "sale" && i.status === "completed");

  if (activeReport === "sales") {
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayTotal = completedSales.filter((i) => i.date === todayStr).reduce((s, i) => s + Number(i.total || 0), 0);
    const totalAll = completedSales.reduce((s, i) => s + Number(i.total || 0), 0);
    return {
      title: "تقرير المبيعات اليومية والشهرية",
      subtitle: "كافة فواتير البيع المكتملة",
      summaries: [
        { label: "مبيعات اليوم", value: `${todayTotal.toLocaleString()} ج.م` },
        { label: "إجمالي المبيعات المسجلة", value: `${totalAll.toLocaleString()} ج.م` },
        { label: "عدد الفواتير", value: `${completedSales.length} فاتورة` }
      ],
      columns: ["رقم الفاتورة", "التاريخ", "العميل", "طريقة الدفع", "الخصم", "الإجمالي النهائي", "المدفوع"],
      rows: completedSales.map((inv) => [
        `<span class="font-mono">${escapeHtml(inv.invoiceNumber)}</span>`,
        escapeHtml(inv.date),
        escapeHtml(inv.customerName || "عميل نقدي"),
        inv.paymentMethod === "cash" ? "نقدي" : inv.paymentMethod === "transfer" ? "تحويل بنكي" : "محفظة",
        `${Number(inv.discount || 0).toLocaleString()} ج.م`,
        `<strong>${Number(inv.total || 0).toLocaleString()} ج.م</strong>`,
        `${Number(inv.paidAmount || 0).toLocaleString()} ج.م`
      ])
    };
  }

  if (activeReport === "profits") {
    const totalRev = completedSales.reduce((s, i) => s + Number(i.total || 0), 0);
    const totalProfit = completedSales.reduce((s, i) => s + Number(i.profit || 0), 0);
    const totalCost = Math.max(0, totalRev - totalProfit);
    return {
      title: "تقرير الأرباح التفصيلي",
      subtitle: "الإيرادات مقابل التكلفة وصافي الربح لكل فاتورة",
      summaries: [
        { label: "إجمالي الإيرادات", value: `${totalRev.toLocaleString()} ج.م` },
        { label: "التكلفة الفعلية", value: `${totalCost.toLocaleString()} ج.م` },
        { label: "صافي الربح المحقق", value: `${totalProfit.toLocaleString()} ج.م`, accent: true }
      ],
      columns: ["رقم الفاتورة", "التاريخ", "العميل", "الإيراد", "التكلفة", "صافي الربح", "نسبة الهامش"],
      rows: completedSales.map((inv) => {
        const rev = Number(inv.total || 0);
        const prof = Number(inv.profit || 0);
        const cost = Math.max(0, rev - prof);
        const pct = rev > 0 ? ((prof / rev) * 100).toFixed(1) : "0.0";
        return [
          `<span class="font-mono">${escapeHtml(inv.invoiceNumber)}</span>`,
          escapeHtml(inv.date),
          escapeHtml(inv.customerName || "عميل نقدي"),
          `${rev.toLocaleString()} ج.م`,
          `${cost.toLocaleString()} ج.م`,
          `<strong class="text-success">+${prof.toLocaleString()} ج.م</strong>`,
          `${pct}%`
        ];
      })
    };
  }

  if (activeReport === "sold_iphones") {
    const sold = state.iphones.filter((p) => p.status === "sold");
    const profit = sold.reduce((s, p) => s + (Number(p.soldPrice || p.sellPrice || 0) - Number(p.buyPrice || 0)), 0);
    return {
      title: "تقرير الأجهزة المباعة",
      subtitle: "سجل أجهزة الآيفون المباعة بالـ IMEI والربح",
      summaries: [
        { label: "عدد الأجهزة المباعة", value: `${sold.length} جهاز` },
        { label: "إجمالي قيمة المبيعات", value: `${sold.reduce((s, p) => s + Number(p.soldPrice || p.sellPrice || 0), 0).toLocaleString()} ج.م` },
        { label: "صافي ربح الأجهزة", value: `${profit.toLocaleString()} ج.م`, accent: true }
      ],
      columns: ["الموديل", "IMEI", "العميل", "تاريخ البيع", "سعر الشراء", "سعر البيع", "الربح"],
      rows: sold.map((p) => {
        const sp = Number(p.soldPrice || p.sellPrice || 0);
        const prof = sp - Number(p.buyPrice || 0);
        return [
          `${escapeHtml(p.model)} (${escapeHtml(p.storage)})`,
          `<span class="font-mono" dir="ltr">${escapeHtml(p.imei)}</span>`,
          escapeHtml(p.customerName || "—"),
          escapeHtml(p.soldDate || "—"),
          `${Number(p.buyPrice).toLocaleString()} ج.م`,
          `${sp.toLocaleString()} ج.م`,
          `<strong class="text-success">+${prof.toLocaleString()} ج.م</strong>`
        ];
      })
    };
  }

  if (activeReport === "current_stock") {
    const stock = state.iphones.filter((p) => p.status !== "sold");
    const costSum = stock.reduce((s, p) => s + Number(p.buyPrice || 0), 0);
    const sellSum = stock.reduce((s, p) => s + Number(p.sellPrice || 0), 0);
    return {
      title: "تقرير المخزون الحالي (الآيفون)",
      subtitle: "الأجهزة المتوفرة حالياً وقيمتها التقديرية",
      summaries: [
        { label: "الأجهزة المتاحة", value: `${stock.length} جهاز` },
        { label: "رأس المال (بسعر الشراء)", value: `${costSum.toLocaleString()} ج.م` },
        { label: "القيمة البيعية المتوقعة", value: `${sellSum.toLocaleString()} ج.م`, accent: true }
      ],
      columns: ["الموديل", "السعة واللون", "IMEI", "البطارية", "الحالة", "سعر الشراء", "سعر البيع"],
      rows: stock.map((p) => [
        escapeHtml(p.model),
        `${escapeHtml(p.storage)} · ${escapeHtml(p.color)}`,
        `<span class="font-mono" dir="ltr">${escapeHtml(p.imei)}</span>`,
        `${p.batteryHealth}%`,
        escapeHtml(p.condition),
        `${Number(p.buyPrice).toLocaleString()} ج.م`,
        `<strong>${Number(p.sellPrice).toLocaleString()} ج.م</strong>`
      ])
    };
  }

  if (activeReport === "accessories") {
    const acc = state.accessories;
    const totalQty = acc.reduce((s, a) => s + Number(a.quantity || 0), 0);
    const totalVal = acc.reduce((s, a) => s + Number(a.quantity || 0) * Number(a.buyPrice || 0), 0);
    return {
      title: "تقرير مخزون الإكسسوارات",
      subtitle: "كشف كميات وتكلفة وقيمة بيع الإكسسوارات",
      summaries: [
        { label: "عدد الأصناف", value: `${acc.length} صنف` },
        { label: "إجمالي القطع بالمخزن", value: `${totalQty} قطعة` },
        { label: "تكلفة مخزون الإكسسوارات", value: `${totalVal.toLocaleString()} ج.م` }
      ],
      columns: ["الباركود", "اسم المنتج", "القسم", "الكمية", "سعر الشراء", "سعر البيع", "ربح القطعة"],
      rows: acc.map((a) => [
        `<span class="font-mono">${escapeHtml(a.barcode)}</span>`,
        escapeHtml(a.name),
        escapeHtml(a.category),
        `${a.quantity}`,
        `${Number(a.buyPrice).toLocaleString()} ج.م`,
        `${Number(a.sellPrice).toLocaleString()} ج.م`,
        `+${(Number(a.sellPrice) - Number(a.buyPrice)).toLocaleString()} ج.م`
      ])
    };
  }

  // purchased
  const allDevices = state.iphones;
  const totalPur = allDevices.reduce((s, p) => s + Number(p.buyPrice || 0), 0);
  return {
    title: "تقرير الأجهزة المشتراة",
    subtitle: "سجل كافة أجهزة الآيفون المشتراة من الموردين والعملاء",
    summaries: [
      { label: "إجمالي الأجهزة المشتراة", value: `${allDevices.length} جهاز` },
      { label: "إجمالي قيمة المشتريات", value: `${totalPur.toLocaleString()} ج.م` },
      { label: "أجهزة متبقية بالمخزن", value: `${allDevices.filter((p) => p.status !== "sold").length} جهاز` }
    ],
    columns: ["تاريخ الدخول", "الموديل", "IMEI", "المورد / البائع", "الحالة", "سعر الشراء", "الحالة الحالية"],
    rows: allDevices.map((p) => [
      escapeHtml(p.entryDate || "—"),
      `${escapeHtml(p.model)} ${escapeHtml(p.storage)}`,
      `<span class="font-mono" dir="ltr">${escapeHtml(p.imei)}</span>`,
      escapeHtml(p.supplierName || "—"),
      escapeHtml(p.condition),
      `${Number(p.buyPrice).toLocaleString()} ج.م`,
      p.status === "sold" ? "مباع" : "بالمخزن"
    ])
  };
}

function renderLifecycleView(state) {
  summaryRow.innerHTML = "";
  const devices = state.iphones;
  const q = trackedImeiQuery.trim().toLowerCase();
  const matched =
    devices.find((p) => String(p.imei).toLowerCase() === q || String(p.serial).toLowerCase() === q) ||
    devices.find((p) => `${p.imei} ${p.serial} ${p.model}`.toLowerCase().includes(q)) ||
    devices[0];

  currentExportData = {
    title: matched ? `تتبع حركة جهاز: ${matched.model} (${matched.imei})` : "تتبع حركة جهاز",
    subtitle: matched ? `Serial: ${matched.serial}` : "",
    columns: ["التاريخ", "الحدث", "التفاصيل", "السعر", "المسؤول"],
    rows: (matched?.history || []).map((h) => [
      escapeHtml(h.date),
      escapeHtml(h.action),
      escapeHtml(h.details),
      h.price ? `${Number(h.price).toLocaleString()} ج.م` : "—",
      escapeHtml(h.actor || "—")
    ]),
    summaryHtml: ""
  };

  bodyCard.innerHTML = `
    <div class="p-gutter-lg flex flex-col gap-gutter-lg">
      <div class="flex items-center justify-between gap-gutter-md flex-wrap border-b border-outline-variant pb-4">
        <div class="flex-1 min-w-[260px] flex items-center gap-2">
          <input type="text" id="lifecycleSearchInput" value="${escapeHtml(trackedImeiQuery)}" dir="ltr" placeholder="أدخل رقم IMEI أو Serial Number..." class="flex-1 rounded border border-outline-variant bg-surface px-3 py-2 font-mono text-mono-md text-right">
          <select id="lifecycleDeviceSelect" class="rounded border border-outline-variant bg-surface px-3 py-2 font-body text-body-md max-w-xs">
            ${devices
              .map(
                (d) =>
                  `<option value="${d.imei}" ${matched && d.id === matched.id ? "selected" : ""}>${escapeHtml(d.model)} — ${escapeHtml(d.imei)} (${d.status === "sold" ? "مباع" : "بالمخزن"})</option>`
              )
              .join("")}
          </select>
        </div>
      </div>

      ${
        matched
          ? `
        <div class="grid grid-cols-1 md:grid-cols-4 gap-gutter-sm bg-surface border border-outline-variant rounded-lg p-4">
          <div><span class="text-label-sm text-on-surface-variant block">الموديل</span><strong class="text-primary">${escapeHtml(matched.model)} (${escapeHtml(matched.storage)})</strong></div>
          <div><span class="text-label-sm text-on-surface-variant block">IMEI / Serial</span><strong class="font-mono text-mono-md text-primary" dir="ltr">${escapeHtml(matched.imei)} · ${escapeHtml(matched.serial)}</strong></div>
          <div><span class="text-label-sm text-on-surface-variant block">المورد وتاريخ الشراء</span><strong>${escapeHtml(matched.supplierName)} (${escapeHtml(matched.entryDate)})</strong></div>
          <div><span class="text-label-sm text-on-surface-variant block">الحالة النهائية</span><strong class="${matched.status === "sold" ? "text-success" : "text-primary"}">${matched.status === "sold" ? `مباع لـ ${escapeHtml(matched.customerName)} (${Number(matched.soldPrice || matched.sellPrice).toLocaleString()} ج.م)` : "متاح حالياً بالمخزن"}</strong></div>
        </div>

        <div class="relative pr-6 border-r-2 border-accent flex flex-col gap-5">
          ${(matched.history || [])
            .map(
              (h) => `
            <div class="relative bg-surface border border-outline-variant rounded-lg p-4">
              <span class="w-3.5 h-3.5 rounded-full bg-accent border-2 border-primary absolute -right-[31px] top-5"></span>
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <h4 class="font-title text-title-md text-primary">${escapeHtml(h.action)}</h4>
                <span class="font-mono text-mono-md bg-primary-container text-on-primary-container px-2.5 py-0.5 rounded-full">${escapeHtml(h.date)}</span>
              </div>
              <p class="font-body text-body-md text-on-surface-variant mt-1">${escapeHtml(h.details)}</p>
              <div class="flex items-center gap-4 mt-2 text-label-sm font-label text-on-surface-variant">
                ${h.price ? `<span class="text-primary">القيمة: ${Number(h.price).toLocaleString()} ج.م</span>` : ""}
                <span>بواسطة: ${escapeHtml(h.actor || "النظام")}</span>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      `
          : `<p class="text-center py-8 text-on-surface-variant">لا توجد أجهزة مسجلة للتتبع.</p>`
      }
    </div>
  `;

  bodyCard.querySelector("#lifecycleSearchInput")?.addEventListener("input", (e) => {
    trackedImeiQuery = e.target.value;
    renderLifecycleView(store.state);
  });
  bodyCard.querySelector("#lifecycleDeviceSelect")?.addEventListener("change", (e) => {
    trackedImeiQuery = e.target.value;
    renderLifecycleView(store.state);
  });
}

function render(state) {
  selectorGrid.innerHTML = REPORT_TYPES.map((r) => {
    const active = r.id === activeReport;
    const cls = active
      ? "bg-primary text-accent border-2 border-accent rounded-lg p-3 flex flex-col items-center gap-1.5 text-center transition-colors"
      : "bg-surface-card hover:bg-surface-variant text-primary border border-outline-variant rounded-lg p-3 flex flex-col items-center gap-1.5 text-center transition-colors";
    return `
      <button type="button" data-report-id="${r.id}" class="${cls}">
        <span class="material-symbols-outlined text-[24px]">${r.icon}</span>
        <span class="font-label text-label-sm">${r.title}</span>
      </button>
    `;
  }).join("");

  selectorGrid.querySelectorAll("[data-report-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeReport = btn.dataset.reportId;
      render(store.state);
    });
  });

  if (activeReport === "lifecycle") {
    renderLifecycleView(state);
    return;
  }

  const report = buildReportData(state);
  currentExportData = {
    title: report.title,
    subtitle: report.subtitle,
    columns: report.columns,
    rows: report.rows,
    summaryHtml: report.summaries
      .map((s) => `<span style="display:inline-block;margin-left:16px;padding:6px 12px;border:1px solid #CBD5E1;border-radius:6px;"><strong>${s.label}:</strong> ${s.value}</span>`)
      .join("")
  };

  summaryRow.innerHTML = report.summaries
    .map(
      (s) => `
      <div class="bg-surface-card border border-outline-variant rounded-lg p-4 flex items-center justify-between">
        <span class="font-label text-label-md text-on-surface-variant">${s.label}</span>
        <strong class="font-headline text-headline-md ${s.accent ? "text-success" : "text-primary"} tabular-nums">${s.value}</strong>
      </div>
    `
    )
    .join("");

  bodyCard.innerHTML = `
    <div class="px-gutter-lg py-4 border-b border-outline-variant flex items-center justify-between">
      <div>
        <h3 class="font-title text-title-lg text-primary">${report.title}</h3>
        <p class="font-label text-label-sm text-on-surface-variant">${report.subtitle}</p>
      </div>
      <span class="font-label text-label-sm bg-surface-variant text-primary px-3 py-1 rounded-full tabular-nums">${report.rows.length} سجل</span>
    </div>
    <div class="overflow-x-auto">
      <table class="w-full text-right border-collapse">
        <thead class="bg-surface-variant border-b border-outline-variant">
          <tr>${report.columns.map((c) => `<th scope="col" class="px-4 py-3 font-label text-label-sm text-on-surface-variant">${c}</th>`).join("")}</tr>
        </thead>
        <tbody class="divide-y divide-outline-variant">
          ${
            report.rows.length
              ? report.rows
                  .map(
                    (r) =>
                      `<tr class="hover:bg-surface">${r
                        .map((cell) => `<td class="px-4 py-3 font-body text-body-md tabular-nums">${cell}</td>`)
                        .join("")}</tr>`
                  )
                  .join("")
              : `<tr><td colspan="${report.columns.length}" class="px-6 py-10 text-center text-on-surface-variant">لا توجد بيانات متاحة لهذا التقرير.</td></tr>`
          }
        </tbody>
      </table>
    </div>
  `;
}

document.getElementById("exportExcelBtn")?.addEventListener("click", () => {
  exportToExcelCSV(`تقرير-${activeReport}-${new Date().toISOString().slice(0, 10)}.csv`, currentExportData.columns, currentExportData.rows);
  toast("تم تصدير التقرير بصيغة Excel بنجاح", "success");
});

document.getElementById("printA4Btn")?.addEventListener("click", () => {
  printA4Report(
    currentExportData.title,
    currentExportData.subtitle,
    currentExportData.columns,
    currentExportData.rows,
    currentExportData.summaryHtml,
    store.state.settings
  );
});

let handledImeiParam = false;
store.subscribe((state) => {
  if (!handledImeiParam && state.ready) {
    handledImeiParam = true;
    const imeiParam = new URLSearchParams(window.location.search).get("imei");
    if (imeiParam) {
      activeReport = "lifecycle";
      trackedImeiQuery = imeiParam;
    }
  }
  render(state);
});
