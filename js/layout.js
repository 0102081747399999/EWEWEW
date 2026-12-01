import { store } from "./firebase.js";
import { escapeHtml } from "./print.js";
import { initGlobalBarcodeListener, openDeviceProfileModal } from "./scanner-ocr.js";

const NAV_ITEMS = [
  { id: "dashboard", href: "index.html", icon: "dashboard", label: "لوحة التحكم الرئيسية" },
  { id: "pos", href: "pos.html", icon: "point_of_sale", label: "شاشة الكاشير والمبيعات", isPos: true },
  { id: "iphones", href: "iphones.html", icon: "phone_iphone", label: "بيع وشراء الآيفون" },
  { id: "accessories", href: "accessories.html", icon: "headphones", label: "مخزن الإكسسوارات" },
  { id: "scanner", href: "scanner.html", icon: "qr_code_scanner", label: "قارئ الباركود والكاميرا" },
  { id: "serial-printer", href: "serial-printer.html", icon: "barcode", label: "طباعة السيريال فقط" },
  { id: "contacts", href: "contacts.html", icon: "groups", label: "العملاء والموردين" },
  { id: "reports", href: "reports.html", icon: "monitoring", label: "التقارير وحركة الأجهزة" },
  { id: "settings", href: "settings.html", icon: "print", label: "إعدادات الطباعة والنظام" }
];

function ensureToastContainer() {
  let box = document.getElementById("toastContainer");
  if (!box) {
    box = document.createElement("div");
    box.id = "toastContainer";
    box.className = "fixed bottom-5 left-5 z-[90] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0";
    document.body.appendChild(box);
  }
  return box;
}

export function toast(message, type = "success") {
  const box = ensureToastContainer();
  const styles = {
    success: "bg-primary text-on-primary border-r-4 border-success",
    warning: "bg-warning-container text-on-warning-container border-r-4 border-warning",
    error: "bg-error-container text-on-error-container border-r-4 border-error",
    info: "bg-surface-card text-primary border border-outline-variant border-r-4 border-accent"
  };
  const icons = {
    success: "check_circle",
    warning: "warning",
    error: "error",
    info: "info"
  };

  const el = document.createElement("div");
  el.className = `toast-enter pointer-events-auto rounded-lg shadow-lg px-4 py-3 flex items-center gap-3 ${styles[type] || styles.info}`;
  el.innerHTML = `
    <span class="material-symbols-outlined text-[20px] shrink-0">${icons[type] || "info"}</span>
    <span class="font-label text-label-md flex-1">${escapeHtml(message)}</span>
  `;
  box.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 180ms ease";
    setTimeout(() => el.remove(), 200);
  }, 3800);
}

window.SharnoobyUI = { toast };

/**
 * Renders the shared Sidebar & Top Header Bar around the page <main> content
 */
export function initLayout(activePageId) {
  const sidebarHost = document.getElementById("appSidebar");
  const headerHost = document.getElementById("appHeader");

  const renderChrome = (state) => {
    const settings = state.settings || {};
    const storeName = escapeHtml(
      settings.storeName && !String(settings.storeName).includes("الشربنوبي")
        ? settings.storeName
        : "مصطفى الشرنوبي"
    );
    const subtitle = escapeHtml(settings.storeSubtitle || "للموبايلات والإكسسوارات");
    const rawCashier = String(settings.cashierName || "").trim();
    const cashierName = escapeHtml(!rawCashier || rawCashier === "أحمد محمود" ? "مصطفى الشرنوبي" : rawCashier);
    const shiftName = escapeHtml(settings.shiftName || "الوردية الصباحية");

    const logoBlock = settings.logoDataUrl
      ? `<img src="${settings.logoDataUrl}" alt="${storeName}" class="w-11 h-11 rounded-md object-cover bg-white shrink-0">`
      : `<div class="w-11 h-11 rounded-md bg-accent text-on-accent flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-[24px]">smartphone</span></div>`;

    const fbBadge =
      state.firebaseStatus === "connected"
        ? `<span class="w-2.5 h-2.5 rounded-full bg-success shrink-0" title="متصل بـ Firebase Firestore"></span>`
        : state.firebaseStatus === "error"
        ? `<span class="w-2.5 h-2.5 rounded-full bg-warning shrink-0" title="وضع التخزين المحلي (تحقق من صلاحيات Firebase)"></span>`
        : `<span class="w-2.5 h-2.5 rounded-full bg-accent animate-pulse shrink-0" title="جاري الاتصال بـ Firebase..."></span>`;

    const fbLabel =
      state.firebaseStatus === "connected"
        ? "Firebase متصل"
        : state.firebaseStatus === "error"
        ? "تخزين محلي"
        : "جاري المزامنة";

    if (sidebarHost) {
      const collapsed = localStorage.getItem("sharnooby_sidebar_collapsed") === "1";
      sidebarHost.className = `w-72 shrink-0 bg-sidebar text-on-sidebar min-h-screen flex flex-col border-l border-primary transition-all duration-state-change fixed lg:sticky top-0 right-0 z-40 h-screen overflow-y-auto translate-x-full lg:translate-x-0 ${collapsed ? "sidebar-collapsed" : ""}`;

      sidebarHost.innerHTML = `
        <div class="sidebar-brand p-gutter-lg border-b border-primary flex items-center justify-between gap-gutter-sm">
          <div class="flex items-center gap-gutter-md min-w-0">
            ${logoBlock}
            <div class="sidebar-brand-text min-w-0">
              <h1 class="font-title text-title-lg text-accent leading-tight truncate">${storeName}</h1>
              <p class="font-label text-label-sm text-sidebar-muted truncate">${subtitle}</p>
            </div>
          </div>
          <button type="button" id="toggleSidebarBtn" title="طي / توسيع القائمة" class="hidden lg:flex w-8 h-8 rounded bg-primary/60 hover:bg-primary text-sidebar-muted hover:text-accent items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[18px]">${collapsed ? "menu" : "menu_open"}</span>
          </button>
        </div>

        <nav aria-label="القائمة الرئيسية" class="flex-1 p-gutter-md flex flex-col gap-gutter-xs">
          ${NAV_ITEMS.map((item) => {
            const isActive = item.id === activePageId;
            if (item.isPos) {
              const activeRing = isActive ? "border-r-4 border-white shadow-md" : "";
              return `
                <a href="${item.href}" title="${item.label}" class="flex items-center justify-between gap-gutter-sm px-gutter-md py-3 rounded-md bg-accent hover:bg-accent-hover text-on-accent font-label text-label-lg transition-colors duration-state-change ${activeRing}">
                  <span class="flex items-center gap-gutter-sm min-w-0">
                    <span class="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">${item.icon}</span>
                    <span class="sidebar-label truncate">${item.label}</span>
                  </span>
                  <span class="sidebar-badge font-label text-label-sm bg-primary text-on-primary px-2 py-0.5 rounded-sm shrink-0">POS</span>
                </a>
              `;
            }
            const cls = isActive
              ? "flex items-center gap-gutter-sm px-gutter-md py-3 rounded-md bg-primary text-accent border-r-4 border-accent font-label text-label-lg"
              : "flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded-md text-sidebar-muted hover:bg-primary hover:text-on-sidebar transition-colors duration-state-change font-label text-label-md";
            return `
              <a href="${item.href}" title="${item.label}" class="${cls}">
                <span class="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">${item.icon}</span>
                <span class="sidebar-label truncate">${item.label}</span>
              </a>
            `;
          }).join("")}
        </nav>

        <div class="p-gutter-md border-t border-primary flex items-center justify-between gap-gutter-sm">
          <div class="flex items-center gap-gutter-sm min-w-0">
            <span class="w-9 h-9 rounded-full bg-primary text-accent flex items-center justify-center font-label text-label-md shrink-0">${cashierName.charAt(0) || "م"}</span>
            <div class="sidebar-user-info min-w-0">
              <p class="font-label text-label-md text-on-sidebar truncate">${cashierName}</p>
              <p class="font-label text-label-sm text-sidebar-muted truncate">${shiftName} · ${fbLabel}</p>
            </div>
          </div>
          ${fbBadge}
        </div>
      `;

      sidebarHost.querySelector("#toggleSidebarBtn")?.addEventListener("click", () => {
        const next = localStorage.getItem("sharnooby_sidebar_collapsed") === "1" ? "0" : "1";
        localStorage.setItem("sharnooby_sidebar_collapsed", next);
        renderChrome(store.state);
      });
    }

    if (headerHost && !headerHost.dataset.mounted) {
      headerHost.dataset.mounted = "1";
      headerHost.className = "sticky top-0 z-20 bg-surface-card border-b border-outline-variant px-gutter-lg py-3 flex items-center justify-between gap-gutter-md flex-wrap";
      headerHost.innerHTML = `
        <div class="flex items-center gap-gutter-sm flex-1 min-w-[260px] max-w-xl">
          <button type="button" id="mobileMenuBtn" class="lg:hidden w-10 h-10 rounded bg-surface-variant text-primary flex items-center justify-center shrink-0" aria-label="القائمة">
            <span class="material-symbols-outlined text-[22px]">menu</span>
          </button>

          <div class="flex-1 relative">
            <span class="material-symbols-outlined text-outline text-[20px] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">search</span>
            <input type="search" id="globalInstantSearch" placeholder="بحث فوري بالـ IMEI، السيريال، الباركود، أو هاتف العميل (F2)..." class="w-full rounded bg-surface border border-outline-variant pr-10 pl-gutter-md py-2 font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary">
            <div id="globalSearchDropdown" class="hidden absolute right-0 left-0 top-full mt-1 bg-surface-card border border-outline-variant rounded-lg shadow-xl z-50 max-h-96 overflow-y-auto divide-y divide-outline-variant"></div>
          </div>
        </div>

        <div class="flex items-center gap-gutter-sm flex-wrap">
          <a href="scanner.html" class="hidden xl:flex items-center gap-gutter-xs bg-success-container text-on-success-container px-gutter-sm py-1.5 rounded-full hover:opacity-90">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">barcode_scanner</span>
            <span class="font-label text-label-sm">قارئ الباركود متصل</span>
          </a>
          <a href="settings.html" class="hidden xl:flex items-center gap-gutter-xs bg-success-container text-on-success-container px-gutter-sm py-1.5 rounded-full hover:opacity-90">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">receipt_long</span>
            <span class="font-label text-label-sm">الطابعة الحرارية جاهزة</span>
          </a>

          <a href="pos.html" class="inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded bg-accent hover:bg-accent-hover text-on-accent font-label text-label-md transition-colors duration-state-change">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
            <span>فاتورة بيع سريعة</span>
          </a>

          <a href="iphones.html?action=add" class="inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded bg-primary hover:opacity-90 text-on-primary font-label text-label-md transition-opacity duration-state-change">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add_circle</span>
            <span>شراء جهاز آيفون</span>
          </a>

          <a href="serial-printer.html" class="inline-flex items-center gap-gutter-xs px-gutter-sm py-2 rounded border border-outline-variant bg-surface-card hover:bg-surface-variant text-on-surface font-label text-label-md transition-colors duration-state-change">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">qr_code_2</span>
            <span>طباعة سيريال</span>
          </a>
        </div>
      `;

      // Mobile menu toggle
      let backdrop = document.getElementById("sidebarMobileBackdrop");
      if (!backdrop) {
        backdrop = document.createElement("div");
        backdrop.id = "sidebarMobileBackdrop";
        backdrop.className = "hidden fixed inset-0 bg-sidebar/60 z-30 lg:hidden";
        document.body.appendChild(backdrop);
      }

      const openMobileNav = () => {
        sidebarHost?.classList.remove("translate-x-full");
        backdrop.classList.remove("hidden");
      };
      const closeMobileNav = () => {
        sidebarHost?.classList.add("translate-x-full");
        backdrop.classList.add("hidden");
      };

      headerHost.querySelector("#mobileMenuBtn")?.addEventListener("click", openMobileNav);
      backdrop.addEventListener("click", closeMobileNav);

      // Wire Global Search + F2
      const searchInput = headerHost.querySelector("#globalInstantSearch");
      const dropdown = headerHost.querySelector("#globalSearchDropdown");

      window.addEventListener("keydown", (e) => {
        if (e.key === "F2") {
          e.preventDefault();
          searchInput?.focus();
          searchInput?.select();
        }
      });

      const runGlobalSearch = () => {
        const q = (searchInput?.value || "").trim().toLowerCase();
        if (!q) {
          dropdown.classList.add("hidden");
          dropdown.innerHTML = "";
          return;
        }

        const results = [];
        store.state.iphones.forEach((p) => {
          if (
            String(p.imei).toLowerCase().includes(q) ||
            String(p.serial).toLowerCase().includes(q) ||
            String(p.model).toLowerCase().includes(q)
          ) {
            results.push({
              kind: "iphone",
              title: `${p.model} (${p.storage})`,
              sub: `IMEI: ${p.imei} · SN: ${p.serial} · ${p.status === "sold" ? "مباع" : "متاح"}`,
              badge: `${Number(p.sellPrice).toLocaleString()} ج.م`,
              data: p
            });
          }
        });

        store.state.accessories.forEach((a) => {
          if (String(a.barcode).toLowerCase().includes(q) || String(a.name).toLowerCase().includes(q)) {
            results.push({
              kind: "accessory",
              title: a.name,
              sub: `باركود: ${a.barcode} · الكمية: ${a.quantity}`,
              badge: `${Number(a.sellPrice).toLocaleString()} ج.م`,
              data: a
            });
          }
        });

        store.state.contacts.forEach((c) => {
          if (String(c.name).toLowerCase().includes(q) || String(c.phone).toLowerCase().includes(q)) {
            results.push({
              kind: "contact",
              title: c.name,
              sub: `${c.type === "supplier" ? "مورد" : "عميل"} · ${c.phone || "بدون هاتف"}`,
              badge: c.totalDue > 0 ? `مستحق: ${Number(c.totalDue).toLocaleString()}` : "خالص",
              data: c
            });
          }
        });

        if (results.length === 0) {
          dropdown.innerHTML = `
            <div class="p-4 text-center flex flex-col gap-2">
              <p class="text-body-md text-on-surface-variant">لا توجد نتائج مطابقة لـ "${escapeHtml(q)}"</p>
              ${/^\d{15}$/.test(q) ? `<a href="iphones.html?action=add&imei=${encodeURIComponent(q)}" class="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded bg-accent text-on-accent font-label text-label-sm">إضافة كجهاز آيفون جديد</a>` : ""}
            </div>
          `;
        } else {
          dropdown.innerHTML = results
            .slice(0, 8)
            .map(
              (r, idx) => `
              <button type="button" data-gs-idx="${idx}" class="w-full text-right px-4 py-2.5 hover:bg-surface flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <div class="font-label text-label-md text-primary truncate">${escapeHtml(r.title)}</div>
                  <div class="font-mono text-mono-md text-on-surface-variant truncate">${escapeHtml(r.sub)}</div>
                </div>
                <span class="font-label text-label-sm bg-accent-container text-on-accent-container px-2 py-0.5 rounded-full shrink-0">${escapeHtml(r.badge)}</span>
              </button>
            `
            )
            .join("");

          dropdown.querySelectorAll("[data-gs-idx]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const r = results[Number(btn.dataset.gsIdx)];
              dropdown.classList.add("hidden");
              if (r.kind === "iphone") {
                openDeviceProfileModal(r.data);
              } else if (r.kind === "accessory") {
                window.location.href = `accessories.html?q=${encodeURIComponent(r.data.barcode)}`;
              } else if (r.kind === "contact") {
                window.location.href = `contacts.html?id=${encodeURIComponent(r.data.id)}`;
              }
            });
          });
        }
        dropdown.classList.remove("hidden");
      };

      searchInput?.addEventListener("input", runGlobalSearch);
      searchInput?.addEventListener("focus", runGlobalSearch);
      document.addEventListener("click", (e) => {
        if (!headerHost.contains(e.target)) {
          dropdown.classList.add("hidden");
        }
      });
    }
  };

  store.subscribe(renderChrome);

  // Global USB/Bluetooth Barcode Gun listener (except on dedicated scanner or POS or serial-printer inputs)
  if (activePageId !== "scanner" && activePageId !== "pos" && activePageId !== "serial-printer") {
    initGlobalBarcodeListener((code) => {
      const found = store.findByScannedCode(code);
      if (found?.kind === "iphone") {
        toast(`تم التعرف على الجهاز: ${found.item.model}`, "success");
        openDeviceProfileModal(found.item);
      } else if (found?.kind === "accessory") {
        toast(`تم العثور على الإكسسوار: ${found.item.name} — جاري الفتح`, "info");
        window.location.href = `accessories.html?q=${encodeURIComponent(code)}`;
      } else {
        toast(`الرمز (${code}) غير مسجل — فتح نموذج إضافة جهاز جديد`, "warning");
        window.location.href = `iphones.html?action=add&code=${encodeURIComponent(code)}`;
      }
    });
  }
}
