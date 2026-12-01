import { store } from "../firebase.js";
import { initLayout, toast } from "../layout.js";
import { escapeHtml } from "../print.js";

document.getElementById("fileNotice")?.remove();
initLayout("dashboard");

const dateEl = document.getElementById("todayDateLabel");
if (dateEl) {
  dateEl.textContent = new Intl.DateTimeFormat("ar-EG", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(new Date());
}

const kpiGrid = document.getElementById("kpiGrid");
const chartBox = document.getElementById("salesChartContainer");
const topDevicesBox = document.getElementById("topDevicesContainer");
const alertsGrid = document.getElementById("alertsGrid");
const alertsBadge = document.getElementById("alertsCountBadge");

// Restock Modal
const restockModal = document.getElementById("restockModal");
const restockForm = document.getElementById("restockForm");

function openRestockModal(acc) {
  document.getElementById("restockAccId").value = acc.id;
  document.getElementById("restockAccName").textContent = `${acc.name} (المتوفر حالياً: ${acc.quantity})`;
  document.getElementById("restockQty").value = Math.max(10, (acc.minAlert || 5) * 2);
  restockModal.classList.remove("hidden");
}

function closeRestock() {
  restockModal.classList.add("hidden");
}

document.getElementById("closeRestockModal")?.addEventListener("click", closeRestock);
document.getElementById("cancelRestockBtn")?.addEventListener("click", closeRestock);
restockModal?.addEventListener("click", (e) => {
  if (e.target === restockModal) closeRestock();
});

restockForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("restockAccId").value;
  const addQty = Number(document.getElementById("restockQty").value) || 0;
  const acc = store.state.accessories.find((a) => a.id === id);
  if (!acc || addQty <= 0) return;

  try {
    await store.updateAccessory(id, { quantity: Number(acc.quantity || 0) + addQty });
    toast(`تمت إضافة ${addQty} قطعة إلى "${acc.name}" بنجاح`, "success");
    closeRestock();
  } catch (err) {
    toast(err.message || "حدث خطأ أثناء التحديث", "error");
  }
});

function renderDashboard(state) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const monthPrefix = todayStr.slice(0, 7);

  const completedSales = state.invoices.filter((i) => i.type === "sale" && i.status === "completed");
  const completedPurchases = state.invoices.filter((i) => i.type === "purchase");

  const todaySales = completedSales
    .filter((i) => i.date === todayStr)
    .reduce((sum, i) => sum + (Number(i.total) || 0), 0);

  const monthSales = completedSales
    .filter((i) => String(i.date || "").startsWith(monthPrefix))
    .reduce((sum, i) => sum + (Number(i.total) || 0), 0);

  const totalProfit = completedSales.reduce((sum, i) => sum + (Number(i.profit) || 0), 0);
  const totalSalesSum = completedSales.reduce((sum, i) => sum + (Number(i.total) || 0), 0);
  const marginPct = totalSalesSum > 0 ? ((totalProfit / totalSalesSum) * 100).toFixed(1) : "0.0";

  const soldIphones = state.iphones.filter((p) => p.status === "sold");
  const inStockIphones = state.iphones.filter((p) => p.status !== "sold");
  const newCount = inStockIphones.filter((p) => String(p.condition).includes("جديد")).length;
  const usedCount = inStockIphones.length - newCount;

  // 1. Render 6 KPI Cards
  const kpis = [
    {
      label: "إجمالي مبيعات اليوم",
      value: `${todaySales.toLocaleString()} ج.م`,
      badge: `${completedSales.filter((i) => i.date === todayStr).length} فاتورة اليوم`,
      badgeCls: "bg-success-container text-on-success-container",
      icon: "payments",
      iconBg: "bg-accent-container text-on-accent-container"
    },
    {
      label: "إجمالي مبيعات الشهر",
      value: `${monthSales.toLocaleString()} ج.م`,
      badge: `${completedSales.length} فاتورة بيع`,
      badgeCls: "bg-success-container text-on-success-container",
      icon: "account_balance",
      iconBg: "bg-primary-container text-on-primary-container"
    },
    {
      label: "إجمالي الأرباح الصافية",
      value: `${totalProfit.toLocaleString()} ج.م`,
      badge: `هامش ${marginPct}%`,
      badgeCls: "bg-success-container text-on-success-container",
      icon: "trending_up",
      iconBg: "bg-success-container text-on-success-container"
    },
    {
      label: "عدد الأجهزة المباعة",
      value: `${soldIphones.length} جهاز`,
      badge: "آيفون مباع",
      badgeCls: "bg-surface-variant text-on-surface-variant",
      icon: "phone_iphone",
      iconBg: "bg-primary-container text-on-primary-container"
    },
    {
      label: "عدد الأجهزة بالمخزن",
      value: `${inStockIphones.length} جهاز`,
      badge: `${newCount} جديد · ${usedCount} مستعمل`,
      badgeCls: "bg-accent-container text-on-accent-container",
      icon: "inventory_2",
      iconBg: "bg-accent-container text-on-accent-container"
    },
    {
      label: "عدد فواتير البيع والشراء",
      value: `${completedSales.length + completedPurchases.length} فاتورة`,
      badge: `${completedSales.length} بيع · ${completedPurchases.length} شراء`,
      badgeCls: "bg-surface-variant text-on-surface-variant",
      icon: "receipt",
      iconBg: "bg-surface-variant text-primary"
    }
  ];

  kpiGrid.innerHTML = kpis
    .map(
      (k) => `
      <article class="h-full bg-surface-card text-on-surface-card border border-outline-variant rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-sm">
        <header class="flex items-center justify-between gap-gutter-sm">
          <h3 class="font-label text-label-md text-on-surface-variant">${k.label}</h3>
          <span class="w-10 h-10 rounded-md ${k.iconBg} flex items-center justify-center">
            <span class="material-symbols-outlined text-[22px]" aria-hidden="true">${k.icon}</span>
          </span>
        </header>
        <div class="flex items-baseline justify-between gap-gutter-sm flex-wrap">
          <p class="font-headline text-headline-lg text-primary tabular-nums">${k.value}</p>
          <span class="font-label text-label-sm ${k.badgeCls} px-gutter-sm py-1 rounded-full tabular-nums">${k.badge}</span>
        </div>
      </article>
    `
    )
    .join("");

  // 2. Render Dynamic 7-Day Dual-Line SVG Chart
  const days = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    const iso = d.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat("ar-EG", { weekday: "short" }).format(d);
    const dayInvoices = completedSales.filter((inv) => inv.date === iso);
    const sales = dayInvoices.reduce((s, inv) => s + (Number(inv.total) || 0), 0);
    const profit = dayInvoices.reduce((s, inv) => s + (Number(inv.profit) || 0), 0);
    days.push({ iso, label, sales, profit });
  }

  const maxVal = Math.max(10000, ...days.map((d) => d.sales));
  const xCoords = [60, 165, 270, 375, 480, 585, 680];
  const yTop = 30;
  const yBottom = 195;
  const toY = (val) => yBottom - ((val / maxVal) * (yBottom - yTop));

  const salesPoints = days.map((d, idx) => `${xCoords[idx]},${toY(d.sales).toFixed(1)}`).join(" ");
  const salesPoly = `${salesPoints} ${xCoords[6]},${yBottom} ${xCoords[0]},${yBottom}`;
  const profitPoints = days.map((d, idx) => `${xCoords[idx]},${toY(d.profit).toFixed(1)}`).join(" ");

  chartBox.innerHTML = `
    <svg viewBox="0 0 720 240" class="w-full h-auto" role="img" aria-label="رسم بياني لحركة المبيعات والأرباح">
      <line x1="40" y1="30" x2="700" y2="30" stroke="#DFE2E9" stroke-dasharray="4 4"></line>
      <line x1="40" y1="85" x2="700" y2="85" stroke="#DFE2E9" stroke-dasharray="4 4"></line>
      <line x1="40" y1="140" x2="700" y2="140" stroke="#DFE2E9" stroke-dasharray="4 4"></line>
      <line x1="40" y1="195" x2="700" y2="195" stroke="#DFE2E9"></line>

      <polygon points="${salesPoly}" fill="#DDE1FF" opacity="0.45"></polygon>
      <polyline points="${salesPoints}" fill="none" stroke="#111C44" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></polyline>
      <polyline points="${profitPoints}" fill="none" stroke="#D4AF37" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></polyline>

      ${days
        .map((d, idx) => {
          const cx = xCoords[idx];
          const sy = toY(d.sales).toFixed(1);
          const py = toY(d.profit).toFixed(1);
          return `
            <g class="cursor-pointer">
              <title>${d.label} (${d.iso}) — المبيعات: ${d.sales.toLocaleString()} ج.م · الربح: ${d.profit.toLocaleString()} ج.م</title>
              <circle cx="${cx}" cy="${sy}" r="5" fill="#111C44"></circle>
              <circle cx="${cx}" cy="${py}" r="5" fill="#D4AF37"></circle>
              <text x="${cx}" y="220" text-anchor="middle" fill="${idx === 6 ? "#111C44" : "#43474D"}" font-family="Cairo" font-size="12" font-weight="${idx === 6 ? "700" : "500"}">${d.label}</text>
            </g>
          `;
        })
        .join("")}
    </svg>
  `;

  // 3. Top Selling Devices Widget
  const modelMap = new Map();
  soldIphones.forEach((p) => {
    const key = `${p.model} (${p.storage})`;
    modelMap.set(key, (modelMap.get(key) || 0) + 1);
  });
  // Include in-stock top models as reference if few sold yet
  if (modelMap.size < 4) {
    state.iphones.forEach((p) => {
      const key = `${p.model} (${p.storage})`;
      if (!modelMap.has(key)) modelMap.set(key, 0);
    });
  }

  const topList = Array.from(modelMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const maxUnits = Math.max(1, ...topList.map((t) => t[1]));

  topDevicesBox.innerHTML =
    topList.length && topList.some((t) => t[1] > 0)
      ? topList
          .filter((t) => t[1] > 0)
          .map(([name, count], idx) => {
            const pct = Math.max(12, Math.round((count / maxUnits) * 100));
            const barColor = idx % 2 === 0 ? "bg-accent" : "bg-primary";
            return `
          <div class="flex flex-col gap-gutter-xs">
            <div class="flex items-center justify-between gap-2">
              <span class="font-label text-label-md text-on-surface truncate">${escapeHtml(name)}</span>
              <span class="font-label text-label-sm text-primary tabular-nums shrink-0">${count} جهاز</span>
            </div>
            <div class="w-full h-2.5 rounded-full bg-surface-variant overflow-hidden">
              <div class="h-full ${barColor} rounded-full transition-all" style="width:${pct}%"></div>
            </div>
          </div>
        `;
          })
          .join("")
      : `<div class="py-8 text-center text-on-surface-variant flex flex-col items-center gap-2">
          <span class="material-symbols-outlined text-[32px] text-outline">phone_iphone</span>
          <p class="font-body text-body-md">لا توجد مبيعات أجهزة مسجلة بعد — ستظهر هنا فور إتمام أول فاتورة بيع.</p>
         </div>`;

  // 4. Actionable Alerts (Low-stock accessories + Aging iPhones > 30 days)
  const alerts = [];
  state.accessories.forEach((acc) => {
    const qty = Number(acc.quantity || 0);
    const min = Number(acc.minAlert || 5);
    if (qty <= min) {
      alerts.push({
        type: "accessory",
        isCritical: qty === 0,
        title: acc.name,
        desc: qty === 0 ? "المتبقي: 0 قطعة (نفد من المخزن)" : `المتبقي: ${qty} قطع (الحد الأدنى ${min})`,
        badge: qty === 0 ? "نفد المخزون" : "كمية منخفضة",
        badgeCls: qty === 0 ? "bg-error-container text-on-error-container" : "bg-warning-container text-on-warning-container",
        data: acc
      });
    }
  });

  const nowMs = Date.now();
  inStockIphones.forEach((dev) => {
    const entryMs = Date.parse(dev.entryDate || dev.createdAt || "");
    if (!Number.isNaN(entryMs)) {
      const daysInStock = Math.floor((nowMs - entryMs) / 86400000);
      if (daysInStock >= 30) {
        alerts.push({
          type: "iphone",
          title: `${dev.model} ${dev.storage} ${dev.color}`,
          desc: `بالمخزن منذ ${daysInStock} يوماً · بطارية ${dev.batteryHealth}%`,
          badge: "مخزون راكد",
          badgeCls: "bg-accent-container text-on-accent-container",
          data: dev
        });
      }
    }
  });

  alertsBadge.textContent = `${alerts.length} تنبيهات`;
  alertsBadge.className = alerts.length
    ? "font-label text-label-sm bg-error-container text-on-error-container px-gutter-sm py-1 rounded-full tabular-nums"
    : "font-label text-label-sm bg-success-container text-on-success-container px-gutter-sm py-1 rounded-full tabular-nums";

  if (alerts.length === 0) {
    alertsGrid.innerHTML = `
      <div class="md:col-span-3 bg-surface border border-outline-variant rounded-md p-6 text-center text-on-surface-variant">
        <span class="material-symbols-outlined text-success text-[32px] mb-1">verified</span>
        <p class="font-label text-label-lg text-primary">المخزون في حالة ممتازة — لا توجد نواقص أو أجهزة راكدة حالياً</p>
      </div>
    `;
  } else {
    alertsGrid.innerHTML = alerts
      .slice(0, 6)
      .map((al, idx) => {
        const footerBtn =
          al.type === "accessory"
            ? `<button type="button" data-restock-idx="${idx}" class="px-gutter-md py-1.5 rounded bg-primary hover:opacity-90 text-on-primary font-label text-label-sm">إعادة طلب</button>`
            : `<a href="iphones.html?q=${encodeURIComponent(al.data.imei)}" class="px-gutter-md py-1.5 rounded bg-accent hover:bg-accent-hover text-on-accent font-label text-label-sm">مراجعة السعر</a>`;

        return `
          <article class="bg-surface border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
            <div class="flex items-start justify-between gap-gutter-sm">
              <div>
                <h4 class="font-label text-label-lg text-on-surface">${escapeHtml(al.title)}</h4>
                <p class="font-body text-body-md text-on-surface-variant">${escapeHtml(al.desc)}</p>
              </div>
              <span class="font-label text-label-sm ${al.badgeCls} px-2 py-0.5 rounded-full shrink-0">${al.badge}</span>
            </div>
            <footer class="flex justify-end pt-gutter-xs border-t border-outline-variant">
              ${footerBtn}
            </footer>
          </article>
        `;
      })
      .join("");

    alertsGrid.querySelectorAll("[data-restock-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const alertItem = alerts[Number(btn.dataset.restockIdx)];
        if (alertItem?.data) openRestockModal(alertItem.data);
      });
    });
  }
}

store.subscribe(renderDashboard);
