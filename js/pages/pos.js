import { store } from "../firebase.js";
import { initLayout, toast } from "../layout.js";
import { escapeHtml, printThermalReceipt } from "../print.js";
import { initGlobalBarcodeListener, openCameraOcrModal } from "../scanner-ocr.js";

document.getElementById("fileNotice")?.remove();
initLayout("pos");

let quickTab = "iphones";
let cart = [];
let paymentMethod = "cash";
let paidManuallyEdited = false;
let activeInvoiceNumber = `INV-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;

const scanInput = document.getElementById("posScanInput");
const searchDropdown = document.getElementById("posSearchSuggestions");
const quickGrid = document.getElementById("posQuickGrid");
const cartBody = document.getElementById("posCartBody");
const cartTitle = document.getElementById("cartInvoiceTitle");
const cartCountBadge = document.getElementById("cartItemsCountBadge");
const custNameInput = document.getElementById("posCustomerName");
const custPhoneInput = document.getElementById("posCustomerPhone");
const custDatalist = document.getElementById("customersDatalist");
const subtotalEl = document.getElementById("posSubtotalEl");
const discountTypeEl = document.getElementById("posDiscountType");
const discountInputEl = document.getElementById("posDiscountInput");
const finalTotalEl = document.getElementById("posFinalTotalEl");
const paidInputEl = document.getElementById("posPaidInput");
const remainingLabelEl = document.getElementById("posRemainingLabel");
const remainingBoxEl = document.getElementById("posRemainingBox");
const heldBadge = document.getElementById("heldCountBadge");
const heldModal = document.getElementById("heldInvoicesModal");
const heldList = document.getElementById("heldInvoicesList");

cartTitle.textContent = `سلة الفاتورة الحالية (#${activeInvoiceNumber})`;

function addIphoneToCart(device) {
  if (device.status === "sold") {
    toast("هذا الجهاز مباع بالفعل ولا يمكن بيعه مرة أخرى!", "error");
    return;
  }
  const exists = cart.some((item) => item.kind === "iphone" && item.refId === device.id);
  if (exists) {
    toast("هذا الجهاز مضاف بالفعل في الفاتورة الحالية.", "warning");
    return;
  }
  cart.push({
    kind: "iphone",
    refId: device.id,
    name: `${device.model} ${device.storage} — ${device.color}`,
    imei: device.imei,
    serial: device.serial,
    batteryHealth: device.batteryHealth,
    qty: 1,
    unitPrice: Number(device.sellPrice) || 0,
    buyPrice: Number(device.buyPrice) || 0,
    total: Number(device.sellPrice) || 0
  });
  toast(`تمت إضافة ${device.model} للفاتورة`, "success");
  renderCart();
}

function addAccessoryToCart(acc) {
  const available = Number(acc.quantity || 0);
  if (available <= 0) {
    toast(`المنتج "${acc.name}" نفد من المخزن!`, "error");
    return;
  }
  const existing = cart.find((item) => item.kind === "accessory" && item.refId === acc.id);
  if (existing) {
    if (existing.qty + 1 > available) {
      toast(`الكمية المتاحة في المخزن هي ${available} فقط.`, "warning");
      return;
    }
    existing.qty += 1;
    existing.total = existing.qty * existing.unitPrice;
  } else {
    cart.push({
      kind: "accessory",
      refId: acc.id,
      name: acc.name,
      barcode: acc.barcode,
      qty: 1,
      unitPrice: Number(acc.sellPrice) || 0,
      buyPrice: Number(acc.buyPrice) || 0,
      total: Number(acc.sellPrice) || 0
    });
  }
  toast(`تمت إضافة ${acc.name}`, "success");
  renderCart();
}

function handleScannedOrEnteredCode(rawCode) {
  const code = String(rawCode || "").trim();
  if (!code) return;
  const found = store.findByScannedCode(code);
  if (found?.kind === "iphone") {
    addIphoneToCart(found.item);
    scanInput.value = "";
    searchDropdown.classList.add("hidden");
  } else if (found?.kind === "accessory") {
    addAccessoryToCart(found.item);
    scanInput.value = "";
    searchDropdown.classList.add("hidden");
  } else {
    toast(`لم يتم العثور على صنف بالرمز "${code}"`, "warning");
  }
}

function computeTotals() {
  const subtotal = cart.reduce((s, item) => s + (Number(item.total) || 0), 0);
  const rawDisc = Math.max(0, Number(discountInputEl.value) || 0);
  const discountAmount =
    discountTypeEl.value === "percent" ? Math.round((subtotal * Math.min(100, rawDisc)) / 100) : Math.min(subtotal, rawDisc);
  const finalTotal = Math.max(0, subtotal - discountAmount);
  return { subtotal, discountAmount, finalTotal };
}

function updateFinancialUI() {
  const { subtotal, finalTotal } = computeTotals();
  subtotalEl.textContent = `${subtotal.toLocaleString()} ج.م`;
  finalTotalEl.textContent = `${finalTotal.toLocaleString()} ج.م`;

  if (!paidManuallyEdited) {
    paidInputEl.value = finalTotal;
  }

  const paid = Math.max(0, Number(paidInputEl.value) || 0);
  const diff = paid - finalTotal;
  if (diff >= 0) {
    remainingLabelEl.textContent = "المتبقي للعميل";
    remainingBoxEl.className = "w-full rounded border border-success bg-success-container px-gutter-sm py-2 font-mono text-mono-lg text-on-success-container text-center tabular-nums";
    remainingBoxEl.textContent = `${diff.toLocaleString()} ج.م`;
  } else {
    remainingLabelEl.textContent = "المتبقي (آجل على العميل)";
    remainingBoxEl.className = "w-full rounded border border-error bg-error-container px-gutter-sm py-2 font-mono text-mono-lg text-on-error-container text-center tabular-nums";
    remainingBoxEl.textContent = `${Math.abs(diff).toLocaleString()} ج.م`;
  }
}

function renderCart() {
  cartCountBadge.textContent = `${cart.length} أصناف`;
  if (cart.length === 0) {
    cartBody.innerHTML = `
      <tr>
        <td colspan="5" class="px-6 py-12 text-center text-on-surface-variant">
          <span class="material-symbols-outlined text-[36px] text-outline block mx-auto mb-2">shopping_cart</span>
          <p class="font-label text-label-lg">السلة فارغة — امسح الباركود أو اختر صنفاً من القائمة السريعة أعلاه</p>
        </td>
      </tr>
    `;
  } else {
    cartBody.innerHTML = cart
      .map((item, idx) => {
        const meta =
          item.kind === "iphone"
            ? `<div class="flex items-center gap-gutter-sm flex-wrap">
                <span dir="ltr" class="font-mono text-mono-md text-primary bg-surface-variant px-2 py-0.5 rounded-sm tabular-nums">IMEI: ${escapeHtml(item.imei)}</span>
                <span class="font-label text-label-sm bg-success-container text-on-success-container px-2 py-0.5 rounded-full tabular-nums">بطارية ${escapeHtml(item.batteryHealth)}%</span>
               </div>`
            : `<span dir="ltr" class="font-mono text-mono-md text-on-surface-variant tabular-nums">BAR: ${escapeHtml(item.barcode)}</span>`;

        const qtyControl =
          item.kind === "iphone"
            ? `<span class="font-label text-label-md text-on-surface tabular-nums">1</span>`
            : `<div class="inline-flex items-center gap-1">
                <button type="button" data-qty-dec="${idx}" class="w-7 h-7 rounded bg-surface-variant hover:bg-primary-container text-primary font-bold">-</button>
                <span class="w-7 text-center font-mono text-mono-md tabular-nums">${item.qty}</span>
                <button type="button" data-qty-inc="${idx}" class="w-7 h-7 rounded bg-surface-variant hover:bg-primary-container text-primary font-bold">+</button>
               </div>`;

        return `
          <tr class="hover:bg-surface">
            <td class="px-gutter-md py-3.5">
              <div class="flex flex-col gap-1">
                <span class="font-label text-label-lg text-on-surface">${escapeHtml(item.name)}</span>
                ${meta}
              </div>
            </td>
            <td class="px-gutter-md py-3.5">${qtyControl}</td>
            <td class="px-gutter-md py-3.5">
              <input type="number" data-price-idx="${idx}" value="${item.unitPrice}" min="0" dir="ltr" class="w-28 rounded border border-outline-variant bg-surface px-2 py-1 font-mono text-mono-md text-center tabular-nums">
            </td>
            <td class="px-gutter-md py-3.5"><span class="font-label text-label-lg text-primary tabular-nums">${Number(item.total).toLocaleString()} ج.م</span></td>
            <td class="px-gutter-md py-3.5">
              <button type="button" data-del-idx="${idx}" aria-label="حذف الصنف" class="w-8 h-8 rounded bg-error-container text-on-error-container flex items-center justify-center hover:opacity-80">
                <span class="material-symbols-outlined text-[18px]">delete</span>
              </button>
            </td>
          </tr>
        `;
      })
      .join("");

    cartBody.querySelectorAll("[data-qty-inc]").forEach((b) => {
      b.addEventListener("click", () => {
        const item = cart[Number(b.dataset.qtyInc)];
        const acc = store.state.accessories.find((a) => a.id === item.refId);
        const maxStock = acc ? Number(acc.quantity) : 999;
        if (item.qty + 1 > maxStock) {
          toast(`الحد الأقصى المتاح بالمخزن: ${maxStock}`, "warning");
          return;
        }
        item.qty += 1;
        item.total = item.qty * item.unitPrice;
        renderCart();
      });
    });

    cartBody.querySelectorAll("[data-qty-dec]").forEach((b) => {
      b.addEventListener("click", () => {
        const idx = Number(b.dataset.qtyDec);
        const item = cart[idx];
        if (item.qty <= 1) {
          cart.splice(idx, 1);
        } else {
          item.qty -= 1;
          item.total = item.qty * item.unitPrice;
        }
        renderCart();
      });
    });

    cartBody.querySelectorAll("[data-price-idx]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const item = cart[Number(inp.dataset.priceIdx)];
        item.unitPrice = Math.max(0, Number(inp.value) || 0);
        item.total = item.qty * item.unitPrice;
        renderCart();
      });
    });

    cartBody.querySelectorAll("[data-del-idx]").forEach((b) => {
      b.addEventListener("click", () => {
        cart.splice(Number(b.dataset.delIdx), 1);
        renderCart();
      });
    });
  }
  updateFinancialUI();
}

function renderQuickSelect(state) {
  const tabIpBtn = document.getElementById("tabQuickIphones");
  const tabAccBtn = document.getElementById("tabQuickAcc");
  if (quickTab === "iphones") {
    tabIpBtn.className = "px-gutter-md py-1.5 rounded-full bg-primary text-on-primary font-label text-label-md";
    tabAccBtn.className = "px-gutter-md py-1.5 rounded-full bg-surface-variant text-on-surface-variant hover:bg-primary-container font-label text-label-md";

    const availableIphones = state.iphones.filter((p) => p.status !== "sold").slice(0, 6);
    quickGrid.innerHTML = availableIphones.length
      ? availableIphones
          .map((p) => {
            const batCls =
              p.batteryHealth >= 95
                ? "bg-success-container text-on-success-container"
                : p.batteryHealth >= 85
                ? "bg-warning-container text-on-warning-container"
                : "bg-error-container text-on-error-container";
            return `
            <button type="button" data-quick-iphone="${p.id}" class="text-right p-gutter-sm rounded-md border border-outline-variant hover:border-accent bg-surface transition-colors duration-state-change flex flex-col gap-1">
              <div class="flex items-center justify-between gap-gutter-xs">
                <span class="font-label text-label-md text-primary truncate">${escapeHtml(p.model)} ${escapeHtml(p.storage)}</span>
                <span class="font-label text-label-sm ${batCls} px-2 py-0.5 rounded-full tabular-nums shrink-0">${p.batteryHealth}%</span>
              </div>
              <span dir="ltr" class="font-mono text-mono-md text-on-surface-variant tabular-nums">${escapeHtml(p.imei)}</span>
              <span class="font-label text-label-lg text-primary tabular-nums">${Number(p.sellPrice).toLocaleString()} ج.م</span>
            </button>
          `;
          })
          .join("")
      : `<p class="md:col-span-3 text-body-md text-on-surface-variant py-4 text-center">لا توجد أجهزة آيفون متاحة حالياً في المخزن.</p>`;

    quickGrid.querySelectorAll("[data-quick-iphone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dev = store.state.iphones.find((x) => x.id === btn.dataset.quickIphone);
        if (dev) addIphoneToCart(dev);
      });
    });
  } else {
    tabAccBtn.className = "px-gutter-md py-1.5 rounded-full bg-primary text-on-primary font-label text-label-md";
    tabIpBtn.className = "px-gutter-md py-1.5 rounded-full bg-surface-variant text-on-surface-variant hover:bg-primary-container font-label text-label-md";

    const availableAcc = state.accessories.filter((a) => Number(a.quantity) > 0).slice(0, 6);
    quickGrid.innerHTML = availableAcc.length
      ? availableAcc
          .map(
            (a) => `
          <button type="button" data-quick-acc="${a.id}" class="text-right p-gutter-sm rounded-md border border-outline-variant hover:border-accent bg-surface transition-colors duration-state-change flex flex-col gap-1">
            <div class="flex items-center justify-between gap-gutter-xs">
              <span class="font-label text-label-md text-primary truncate">${escapeHtml(a.name)}</span>
              <span class="font-label text-label-sm bg-surface-variant text-on-surface-variant px-2 py-0.5 rounded-full shrink-0">${a.quantity} قطعة</span>
            </div>
            <span dir="ltr" class="font-mono text-mono-md text-on-surface-variant tabular-nums">${escapeHtml(a.barcode)}</span>
            <span class="font-label text-label-lg text-primary tabular-nums">${Number(a.sellPrice).toLocaleString()} ج.م</span>
          </button>
        `
          )
          .join("")
      : `<p class="md:col-span-3 text-body-md text-on-surface-variant py-4 text-center">لا توجد إكسسوارات متوفرة حالياً.</p>`;

    quickGrid.querySelectorAll("[data-quick-acc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const acc = store.state.accessories.find((x) => x.id === btn.dataset.quickAcc);
        if (acc) addAccessoryToCart(acc);
      });
    });
  }
}

document.getElementById("tabQuickIphones")?.addEventListener("click", () => {
  quickTab = "iphones";
  renderQuickSelect(store.state);
});

document.getElementById("tabQuickAcc")?.addEventListener("click", () => {
  quickTab = "accessories";
  renderQuickSelect(store.state);
});

// Scan/Search input events
scanInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    handleScannedOrEnteredCode(scanInput.value);
  }
});

scanInput.addEventListener("input", () => {
  const q = scanInput.value.trim().toLowerCase();
  if (!q) {
    searchDropdown.classList.add("hidden");
    return;
  }
  const matches = [];
  store.state.iphones
    .filter((p) => p.status !== "sold")
    .forEach((p) => {
      if (
        String(p.imei).includes(q) ||
        String(p.serial).toLowerCase().includes(q) ||
        String(p.model).toLowerCase().includes(q)
      ) {
        matches.push({ kind: "iphone", title: `${p.model} ${p.storage}`, sub: `IMEI: ${p.imei} · بطارية ${p.batteryHealth}%`, price: p.sellPrice, ref: p });
      }
    });
  store.state.accessories
    .filter((a) => Number(a.quantity) > 0)
    .forEach((a) => {
      if (String(a.barcode).includes(q) || String(a.name).toLowerCase().includes(q)) {
        matches.push({ kind: "accessory", title: a.name, sub: `باركود: ${a.barcode} · متاح: ${a.quantity}`, price: a.sellPrice, ref: a });
      }
    });

  if (matches.length === 0) {
    searchDropdown.innerHTML = `<div class="p-3 text-center text-body-md text-on-surface-variant">لا توجد أصناف متاحة مطابقة لـ "${escapeHtml(q)}"</div>`;
  } else {
    searchDropdown.innerHTML = matches
      .slice(0, 8)
      .map(
        (m, idx) => `
      <button type="button" data-pos-sug="${idx}" class="w-full text-right px-4 py-2.5 hover:bg-surface flex items-center justify-between gap-2">
        <div>
          <div class="font-label text-label-md text-primary">${escapeHtml(m.title)}</div>
          <div class="font-mono text-mono-md text-on-surface-variant">${escapeHtml(m.sub)}</div>
        </div>
        <span class="font-label text-label-md text-accent-hover tabular-nums">${Number(m.price).toLocaleString()} ج.م</span>
      </button>
    `
      )
      .join("");
    searchDropdown.querySelectorAll("[data-pos-sug]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = matches[Number(btn.dataset.posSug)];
        if (m.kind === "iphone") addIphoneToCart(m.ref);
        else addAccessoryToCart(m.ref);
        scanInput.value = "";
        searchDropdown.classList.add("hidden");
      });
    });
  }
  searchDropdown.classList.remove("hidden");
});

document.addEventListener("click", (e) => {
  if (!scanInput.parentElement.parentElement.contains(e.target)) {
    searchDropdown.classList.add("hidden");
  }
});

// Camera OCR button
document.getElementById("posCameraBtn")?.addEventListener("click", () => {
  openCameraOcrModal({
    mode: "imei",
    onConfirm: ({ value }) => {
      handleScannedOrEnteredCode(value);
    }
  });
});

// Global Barcode Gun support even when input isn't focused
initGlobalBarcodeListener((code) => {
  handleScannedOrEnteredCode(code);
});

// Customer autocomplete & quick cash
custNameInput.addEventListener("input", () => {
  const val = custNameInput.value.trim();
  const match = store.state.contacts.find((c) => c.type === "customer" && c.name === val);
  if (match && match.phone) {
    custPhoneInput.value = match.phone;
  }
});

document.getElementById("quickCashCustomerBtn")?.addEventListener("click", () => {
  custNameInput.value = "عميل نقدي";
  custPhoneInput.value = "";
});

// Discount & Paid listeners
discountInputEl.addEventListener("input", updateFinancialUI);
discountTypeEl.addEventListener("change", updateFinancialUI);
paidInputEl.addEventListener("input", () => {
  paidManuallyEdited = true;
  updateFinancialUI();
});

// Payment method cards
document.querySelectorAll(".pay-method-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    paymentMethod = btn.dataset.pay;
    document.querySelectorAll(".pay-method-btn").forEach((b) => {
      const active = b.dataset.pay === paymentMethod;
      b.className = active
        ? "pay-method-btn p-gutter-sm rounded-md border-2 border-accent bg-accent-container text-on-accent-container flex flex-col items-center gap-1 text-center"
        : "pay-method-btn p-gutter-sm rounded-md border border-outline-variant bg-surface hover:border-primary text-on-surface flex flex-col items-center gap-1 text-center";
    });
  });
});

document.getElementById("clearCartBtn")?.addEventListener("click", () => {
  cart = [];
  paidManuallyEdited = false;
  discountInputEl.value = 0;
  renderCart();
});

async function finalizeSale(shouldPrint) {
  if (cart.length === 0) {
    toast("يرجى إضافة صنف واحد على الأقل للفاتورة قبل الحفظ!", "warning");
    return;
  }

  const { subtotal, discountAmount, finalTotal } = computeTotals();
  const paidAmount = Math.max(0, Number(paidInputEl.value) || 0);

  try {
    const savedInvoice = await store.completeSaleInvoice({
      invoiceNumber: activeInvoiceNumber,
      customerName: custNameInput.value.trim() || "عميل نقدي",
      customerPhone: custPhoneInput.value.trim(),
      items: cart,
      subtotal,
      discount: discountAmount,
      discountType: discountTypeEl.value,
      total: finalTotal,
      paymentMethod,
      paidAmount
    });

    toast(`تم حفظ الفاتورة #${savedInvoice.invoiceNumber} في Firebase بنجاح`, "success");

    if (shouldPrint) {
      printThermalReceipt(savedInvoice, store.state.settings);
    }

    // Reset POS for next customer
    cart = [];
    paidManuallyEdited = false;
    discountInputEl.value = 0;
    custNameInput.value = "";
    custPhoneInput.value = "";
    activeInvoiceNumber = `INV-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    cartTitle.textContent = `سلة الفاتورة الحالية (#${activeInvoiceNumber})`;
    renderCart();
    scanInput.focus();
  } catch (err) {
    toast(err.message || "حدث خطأ أثناء حفظ الفاتورة", "error");
  }
}

document.getElementById("saveAndPrintBtn")?.addEventListener("click", () => finalizeSale(true));
document.getElementById("saveOnlyBtn")?.addEventListener("click", () => finalizeSale(false));

document.getElementById("holdInvoiceBtn")?.addEventListener("click", async () => {
  if (cart.length === 0) {
    toast("السلة فارغة — لا يوجد ما يتم تعليقه.", "warning");
    return;
  }
  const { subtotal, discountAmount, finalTotal } = computeTotals();
  await store.holdInvoice({
    customerName: custNameInput.value.trim() || "عميل معلق",
    customerPhone: custPhoneInput.value.trim(),
    items: cart,
    subtotal,
    discount: discountAmount,
    discountType: discountTypeEl.value,
    total: finalTotal,
    paymentMethod
  });
  toast("تم تعليق الفاتورة بنجاح", "info");
  cart = [];
  paidManuallyEdited = false;
  discountInputEl.value = 0;
  custNameInput.value = "";
  custPhoneInput.value = "";
  renderCart();
});

// Held Invoices Modal
document.getElementById("openHeldModalBtn")?.addEventListener("click", () => {
  renderHeldModal(store.state);
  heldModal.classList.remove("hidden");
});
document.getElementById("closeHeldModalBtn")?.addEventListener("click", () => heldModal.classList.add("hidden"));
heldModal?.addEventListener("click", (e) => {
  if (e.target === heldModal) heldModal.classList.add("hidden");
});

function renderHeldModal(state) {
  const held = state.invoices.filter((i) => i.status === "held");
  if (held.length === 0) {
    heldList.innerHTML = `<p class="text-center text-body-md text-on-surface-variant py-6">لا توجد فواتير معلقة حالياً.</p>`;
    return;
  }
  heldList.innerHTML = held
    .map(
      (h) => `
      <div class="bg-surface border border-outline-variant rounded-lg p-4 flex items-center justify-between gap-3">
        <div>
          <div class="font-label text-label-lg text-primary">${escapeHtml(h.customerName)} — #${escapeHtml(h.invoiceNumber)}</div>
          <div class="font-body text-body-md text-on-surface-variant">${(h.items || []).length} أصناف · الإجمالي: <strong class="tabular-nums">${Number(h.total).toLocaleString()} ج.م</strong></div>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" data-resume-held="${h.id}" class="px-3 py-1.5 rounded bg-accent text-on-accent font-label text-label-sm">استعادة</button>
          <button type="button" data-del-held="${h.id}" class="px-3 py-1.5 rounded bg-error-container text-on-error-container font-label text-label-sm">حذف</button>
        </div>
      </div>
    `
    )
    .join("");

  heldList.querySelectorAll("[data-resume-held]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const h = store.state.invoices.find((x) => x.id === btn.dataset.resumeHeld);
      if (!h) return;
      cart = JSON.parse(JSON.stringify(h.items || []));
      custNameInput.value = h.customerName || "";
      custPhoneInput.value = h.customerPhone || "";
      discountInputEl.value = h.discount || 0;
      await store.deleteInvoice(h.id);
      heldModal.classList.add("hidden");
      renderCart();
      toast("تمت استعادة الفاتورة المعلقة", "success");
    });
  });

  heldList.querySelectorAll("[data-del-held]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await store.deleteInvoice(btn.dataset.delHeld);
      renderHeldModal(store.state);
      toast("تم حذف الفاتورة المعلقة", "info");
    });
  });
}

// Keyboard shortcut F12
window.addEventListener("keydown", (e) => {
  if (e.key === "F12") {
    e.preventDefault();
    finalizeSale(true);
  }
});

// Handle ?addImei= query param once store is ready
let handledUrlAdd = false;
store.subscribe((state) => {
  renderQuickSelect(state);

  const heldCount = state.invoices.filter((i) => i.status === "held").length;
  heldBadge.textContent = heldCount;

  const customers = state.contacts.filter((c) => c.type === "customer");
  custDatalist.innerHTML = customers
    .map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.phone || "")}</option>`)
    .join("");

  if (!handledUrlAdd && state.ready) {
    const params = new URLSearchParams(window.location.search);
    const addImei = params.get("addImei");
    if (addImei) {
      handledUrlAdd = true;
      const dev = state.iphones.find((p) => p.imei === addImei || p.serial === addImei);
      if (dev) addIphoneToCart(dev);
    }
  }
});

renderCart();
