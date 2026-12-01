import { store } from "../firebase.js";
import { initLayout, toast } from "../layout.js";
import { escapeHtml, printDeviceDiagnosticSticker, printSerialStickers } from "../print.js";
import { openCameraOcrModal, openDeviceProfileModal } from "../scanner-ocr.js";

document.getElementById("fileNotice")?.remove();
initLayout("iphones");

const searchEl = document.getElementById("ipSearchInput");
const statusFilterEl = document.getElementById("ipStatusFilter");
const condFilterEl = document.getElementById("ipConditionFilter");
const modelFilterEl = document.getElementById("ipModelFilter");
const batFilterEl = document.getElementById("ipBatteryFilter");
const tbody = document.getElementById("iphonesTableBody");
const countLabel = document.getElementById("iphonesCountLabel");

const modal = document.getElementById("iphoneModal");
const form = document.getElementById("iphoneForm");
const editIdEl = document.getElementById("ipEditId");
const modalTitleEl = document.getElementById("iphoneModalTitle");

const imeiInput = document.getElementById("ipImei");
const serialInput = document.getElementById("ipSerial");
const imeiHint = document.getElementById("imeiValidationHint");
const buyPriceInput = document.getElementById("ipBuyPrice");
const sellPriceInput = document.getElementById("ipSellPrice");
const profitPreview = document.getElementById("ipExpectedProfit");

function updateProfitPreview() {
  const buy = Number(buyPriceInput.value) || 0;
  const sell = Number(sellPriceInput.value) || 0;
  const diff = sell - buy;
  profitPreview.textContent = `${diff.toLocaleString()} ج.م`;
  profitPreview.className =
    diff >= 0
      ? "font-label text-label-lg text-success tabular-nums"
      : "font-label text-label-lg text-error tabular-nums";
}

buyPriceInput.addEventListener("input", updateProfitPreview);
sellPriceInput.addEventListener("input", updateProfitPreview);

function validateImeiLive() {
  const val = imeiInput.value.trim();
  if (!val) {
    imeiHint.classList.add("hidden");
    return;
  }
  const excludeId = editIdEl.value || null;
  const dup = store.state.iphones.find((p) => p.id !== excludeId && String(p.imei) === val);
  if (dup) {
    imeiHint.textContent = `تحذير: رقم الـ IMEI مسجل مسبقاً (${dup.model})!`;
    imeiHint.className = "font-label text-label-sm text-error block";
  } else if (!/^\d{15}$/.test(val)) {
    imeiHint.textContent = `المتبقي ${Math.max(0, 15 - val.length)} أرقام (يجب أن يكون 15 رقماً)`;
    imeiHint.className = "font-label text-label-sm text-warning block";
  } else {
    imeiHint.textContent = "رقم IMEI صالح وفريد";
    imeiHint.className = "font-label text-label-sm text-success block";
  }
}

imeiInput.addEventListener("input", validateImeiLive);

function openModal(device = null, prefillCode = "") {
  form.reset();
  imeiHint.classList.add("hidden");

  if (device) {
    editIdEl.value = device.id;
    modalTitleEl.textContent = `تعديل بيانات: ${device.model}`;
    document.getElementById("ipModel").value = device.model;
    document.getElementById("ipStorage").value = device.storage;
    document.getElementById("ipColor").value = device.color || "";
    document.getElementById("ipPartNumber").value = device.partNumber || "";
    document.getElementById("ipIosVersion").value = device.iosVersion || "18.2";
    document.getElementById("ipFmiStatus").value = device.fmiStatus || "Off";
    document.getElementById("ipSimStatus").value = device.simStatus || "Unlocked";
    imeiInput.value = device.imei;
    serialInput.value = device.serial;
    document.getElementById("ipBattery").value = device.batteryHealth;
    document.getElementById("ipCondition").value = device.condition;
    document.getElementById("ipDefects").value = device.defects || "";
    buyPriceInput.value = device.buyPrice;
    sellPriceInput.value = device.sellPrice;
    document.getElementById("ipSupplier").value = device.supplierName || "";
    document.getElementById("ipEntryDate").value = device.entryDate || new Date().toISOString().slice(0, 10);
  } else {
    editIdEl.value = "";
    modalTitleEl.textContent = "إضافة / شراء جهاز آيفون جديد";
    document.getElementById("ipEntryDate").value = new Date().toISOString().slice(0, 10);
    if (prefillCode) {
      if (/^\d{15}$/.test(prefillCode)) imeiInput.value = prefillCode;
      else serialInput.value = prefillCode;
    }
  }
  updateProfitPreview();
  validateImeiLive();
  modal.classList.remove("hidden");
}

function closeModal() {
  modal.classList.add("hidden");
}

document.getElementById("openAddIphoneBtn")?.addEventListener("click", () => openModal());
document.getElementById("closeIphoneModal")?.addEventListener("click", closeModal);
document.getElementById("cancelIphoneBtn")?.addEventListener("click", closeModal);
modal?.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});

// OCR & Barcode buttons inside modal
document.getElementById("ocrImeiBtn")?.addEventListener("click", () => {
  openCameraOcrModal({
    mode: "imei",
    onConfirm: ({ value }) => {
      imeiInput.value = value;
      validateImeiLive();
    }
  });
});

document.getElementById("ocrSerialBtn")?.addEventListener("click", () => {
  openCameraOcrModal({
    mode: "serial",
    onConfirm: ({ value }) => {
      serialInput.value = value.toUpperCase();
    }
  });
});

document.getElementById("focusImeiBtn")?.addEventListener("click", () => {
  imeiInput.focus();
  imeiInput.select();
  toast("قم بمسح الباركود بمسدس الليزر الآن...", "info");
});

async function submitIphone(andPrint = false) {
  const defectsVal = document.getElementById("ipDefects").value.trim();
  const payload = {
    model: document.getElementById("ipModel").value,
    storage: document.getElementById("ipStorage").value,
    color: document.getElementById("ipColor").value.trim(),
    partNumber: document.getElementById("ipPartNumber").value.trim().toUpperCase(),
    iosVersion: document.getElementById("ipIosVersion").value.trim() || "18.2",
    fmiStatus: document.getElementById("ipFmiStatus").value,
    simStatus: document.getElementById("ipSimStatus").value,
    workingStatus: defectsVal ? "Check Notes" : "100% Working Phone",
    imei: imeiInput.value.trim(),
    serial: serialInput.value.trim().toUpperCase(),
    batteryHealth: Number(document.getElementById("ipBattery").value),
    condition: document.getElementById("ipCondition").value,
    defects: defectsVal,
    buyPrice: Number(buyPriceInput.value),
    sellPrice: Number(sellPriceInput.value),
    supplierName: document.getElementById("ipSupplier").value.trim(),
    entryDate: document.getElementById("ipEntryDate").value
  };

  try {
    let saved;
    if (editIdEl.value) {
      saved = await store.updateIphone(editIdEl.value, payload);
      toast("تم تحديث بيانات الجهاز بنجاح", "success");
    } else {
      saved = await store.addIphone(payload);
      toast("تم حفظ الجهاز وتسجيله في Firebase بنجاح", "success");
    }
    closeModal();
    if (andPrint && saved) {
      printDeviceDiagnosticSticker(saved, store.state.settings);
    }
  } catch (err) {
    toast(err.message || "حدث خطأ في حفظ الجهاز", "error");
  }
}

form?.addEventListener("submit", (e) => {
  e.preventDefault();
  submitIphone(false);
});

document.getElementById("saveAndPrintIphoneBtn")?.addEventListener("click", () => {
  if (!form.reportValidity()) return;
  submitIphone(true);
});

function renderTable(state) {
  const q = searchEl.value.trim().toLowerCase();
  const statusF = statusFilterEl.value;
  const condF = condFilterEl.value;
  const modelF = modelFilterEl.value;
  const batF = batFilterEl.value;

  const filtered = state.iphones.filter((p) => {
    if (statusF !== "all" && (p.status || "in_stock") !== statusF) return false;
    if (condF && !String(p.condition).includes(condF)) return false;
    if (modelF && !String(p.model).includes(modelF)) return false;
    if (batF === "95" && Number(p.batteryHealth) < 95) return false;
    if (batF === "85" && (Number(p.batteryHealth) < 85 || Number(p.batteryHealth) >= 95)) return false;
    if (batF === "low" && Number(p.batteryHealth) >= 85) return false;
    if (q) {
      const hay = `${p.model} ${p.storage} ${p.color} ${p.imei} ${p.serial} ${p.supplierName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  countLabel.textContent = `${filtered.length} جهاز`;

  const suppliersDatalist = document.getElementById("suppliersDatalist");
  suppliersDatalist.innerHTML = state.contacts
    .filter((c) => c.type === "supplier")
    .map((s) => `<option value="${escapeHtml(s.name)}">`)
    .join("");

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" class="px-6 py-12 text-center text-on-surface-variant">
          <span class="material-symbols-outlined text-[36px] text-outline block mx-auto mb-2">phone_iphone</span>
          <p class="font-label text-label-lg">لا توجد أجهزة مطابقة لمعايير البحث الحالية</p>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map((p) => {
      const batCls =
        p.batteryHealth >= 95
          ? "bg-success-container text-on-success-container"
          : p.batteryHealth >= 85
          ? "bg-warning-container text-on-warning-container"
          : "bg-error-container text-on-error-container";

      const condCls = String(p.condition).includes("جديد")
        ? "bg-success-container text-on-success-container"
        : String(p.condition).includes("عيوب")
        ? "bg-error-container text-on-error-container"
        : "bg-warning-container text-on-warning-container";

      const soldBadge =
        p.status === "sold"
          ? `<span class="inline-block mr-1 font-label text-label-sm bg-error-container text-on-error-container px-2 py-0.5 rounded-full">مباع</span>`
          : "";

      return `
        <tr class="hover:bg-surface">
          <td class="px-3 py-3.5">
            <div class="flex flex-col">
              <span class="font-label text-label-md text-primary">${escapeHtml(p.model)} ${soldBadge}</span>
              <span class="font-label text-label-sm text-on-surface-variant">${escapeHtml(p.storage)} · ${escapeHtml(p.color)}</span>
            </div>
          </td>
          <td class="px-3 py-3.5">
            <div class="flex flex-col">
              <span dir="ltr" class="font-mono text-mono-md text-primary tabular-nums text-right">${escapeHtml(p.imei)}</span>
              <span dir="ltr" class="font-mono text-mono-md text-on-surface-variant tabular-nums text-right">${escapeHtml(p.serial)}</span>
            </div>
          </td>
          <td class="px-3 py-3.5"><span class="font-label text-label-sm ${batCls} px-2.5 py-1 rounded-full tabular-nums">${p.batteryHealth}%</span></td>
          <td class="px-3 py-3.5"><span class="font-label text-label-sm ${condCls} px-2.5 py-1 rounded-full">${escapeHtml(p.condition)}</span></td>
          <td class="px-3 py-3.5"><span class="font-body text-body-md text-on-surface-variant tabular-nums">${Number(p.buyPrice).toLocaleString()}</span></td>
          <td class="px-3 py-3.5"><span class="font-label text-label-md text-primary tabular-nums">${Number(p.sellPrice).toLocaleString()}</span></td>
          <td class="px-3 py-3.5">
            <div class="flex flex-col">
              <span class="font-label text-label-sm text-on-surface">${escapeHtml(p.supplierName || "—")}</span>
              <span class="font-label text-label-sm text-on-surface-variant tabular-nums">${escapeHtml(p.entryDate || "")}</span>
            </div>
          </td>
          <td class="px-3 py-3.5">
            <div class="flex items-center gap-1">
              <button type="button" data-ip-diag="${p.id}" title="طباعة استيكر مواصفات وفحص الجهاز" class="w-8 h-8 rounded bg-primary-container hover:bg-primary hover:text-on-primary text-primary flex items-center justify-center"><span class="material-symbols-outlined text-[18px]">fact_check</span></button>
              <button type="button" data-ip-print="${p.id}" title="طباعة باركود السيريال فقط" class="w-8 h-8 rounded bg-surface-variant hover:bg-primary-container text-primary flex items-center justify-center"><span class="material-symbols-outlined text-[18px]">qr_code_2</span></button>
              <button type="button" data-ip-edit="${p.id}" title="تعديل" class="w-8 h-8 rounded bg-surface-variant hover:bg-primary-container text-primary flex items-center justify-center"><span class="material-symbols-outlined text-[18px]">edit</span></button>
              <button type="button" data-ip-view="${p.id}" title="تفاصيل كاملة" class="w-8 h-8 rounded bg-surface-variant hover:bg-primary-container text-primary flex items-center justify-center"><span class="material-symbols-outlined text-[18px]">visibility</span></button>
              ${
                p.status !== "sold"
                  ? `<a href="pos.html?addImei=${encodeURIComponent(p.imei)}" title="بيع بالكاشير" class="w-8 h-8 rounded bg-accent-container hover:bg-accent text-on-accent flex items-center justify-center"><span class="material-symbols-outlined text-[18px]">point_of_sale</span></a>`
                  : ""
              }
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll("[data-ip-diag]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dev = store.state.iphones.find((x) => x.id === btn.dataset.ipDiag);
      if (dev) printDeviceDiagnosticSticker(dev, store.state.settings);
    });
  });

  tbody.querySelectorAll("[data-ip-print]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dev = store.state.iphones.find((x) => x.id === btn.dataset.ipPrint);
      if (dev) printSerialStickers([{ code: dev.imei, copies: 1 }], store.state.settings);
    });
  });

  tbody.querySelectorAll("[data-ip-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dev = store.state.iphones.find((x) => x.id === btn.dataset.ipEdit);
      if (dev) openModal(dev);
    });
  });

  tbody.querySelectorAll("[data-ip-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dev = store.state.iphones.find((x) => x.id === btn.dataset.ipView);
      if (dev) openDeviceProfileModal(dev);
    });
  });
}

[searchEl, statusFilterEl, condFilterEl, modelFilterEl, batFilterEl].forEach((el) => {
  el?.addEventListener("input", () => renderTable(store.state));
  el?.addEventListener("change", () => renderTable(store.state));
});

let handledParams = false;
store.subscribe((state) => {
  renderTable(state);
  if (!handledParams && state.ready) {
    handledParams = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get("q")) {
      searchEl.value = params.get("q");
      renderTable(state);
    }
    if (params.get("action") === "add") {
      openModal(null, params.get("imei") || params.get("code") || "");
    }
  }
});
