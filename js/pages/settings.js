import { store } from "../firebase.js";
import { initLayout, toast } from "../layout.js";
import {
  buildDeviceDiagnosticStickerHtml,
  buildSerialOnlyStickerHtml,
  buildThermalReceiptHtml,
  printA4Report,
  printDeviceDiagnosticSticker,
  printSerialStickers,
  printThermalReceipt
} from "../print.js";

document.getElementById("fileNotice")?.remove();
initLayout("settings");

let currentLogoDataUrl = "";
let populated = false;

const storeNameEl = document.getElementById("setStoreName");
const subtitleEl = document.getElementById("setSubtitle");
const phoneEl = document.getElementById("setPhone");
const cashierEl = document.getElementById("setCashier");
const shiftEl = document.getElementById("setShift");
const addressEl = document.getElementById("setAddress");
const footerEl = document.getElementById("setFooter");
const logoPreviewBox = document.getElementById("logoPreviewBox");
const thermalPrinterEl = document.getElementById("setThermalPrinter");
const autoPrintEl = document.getElementById("setAutoPrint");
const receiptTplEl = document.getElementById("setReceiptTemplate");
const labelPrinterEl = document.getElementById("setLabelPrinter");
const labelSizeEl = document.getElementById("setLabelSize");
const diagHeaderModeEl = document.getElementById("setDiagHeaderMode");
const a4PrinterEl = document.getElementById("setA4Printer");
const thermalPreviewBox = document.getElementById("thermalPreviewBox");
const labelPreviewBox = document.getElementById("labelPreviewBox");
const diagPreviewBox = document.getElementById("diagPreviewBox");
const fbStatusPill = document.getElementById("fbStatusPill");

const SAMPLE_DIAG_DEVICE = {
  model: "iPhone 13 Pro",
  partNumber: "MLVC3LL/A",
  storage: "256GB",
  simStatus: "Unlocked",
  imei: "354619647563633",
  serial: "F2LZN892Q19A",
  fmiStatus: "Off",
  iosVersion: "18.2",
  color: "Graphite",
  workingStatus: "100% Working Phone",
  batteryHealth: 86,
  entryDate: "2026-11-20"
};

function getDraftSettings() {
  return {
    storeName: storeNameEl.value.trim() || "مصطفى الشرنوبي",
    storeSubtitle: subtitleEl.value.trim(),
    phone: phoneEl.value.trim(),
    cashierName: cashierEl.value.trim(),
    shiftName: shiftEl.value.trim(),
    address: addressEl.value.trim(),
    receiptFooter: footerEl.value.trim(),
    logoDataUrl: currentLogoDataUrl,
    thermalPrinterName: thermalPrinterEl.value,
    autoPrintReceipt: autoPrintEl.checked,
    receiptTemplate: receiptTplEl.value,
    labelPrinterName: labelPrinterEl.value,
    labelSize: labelSizeEl.value,
    diagHeaderMode: diagHeaderModeEl.value,
    a4PrinterName: a4PrinterEl.value
  };
}

function getSampleInvoice(type) {
  return {
    invoiceNumber: type === "purchase" ? "PUR-2026-0001" : "INV-2026-0001",
    type: type === "purchase" ? "purchase" : "sale",
    date: new Date().toISOString().slice(0, 10),
    customerName: type === "purchase" ? "مورد أجهزة" : "عميل نقدي",
    customerPhone: "01000000000",
    items: [
      {
        kind: "iphone",
        name: "iPhone 15 Pro Max 256GB — Natural Titanium",
        imei: "354892104829104",
        serial: "F2LZN892Q19A",
        batteryHealth: 98,
        qty: 1,
        unitPrice: 58500,
        total: 58500
      }
    ],
    subtotal: 58500,
    discount: 500,
    total: 58000,
    paymentMethod: "cash",
    paidAmount: 60000,
    remainingAmount: 2000,
    dueAmount: 0
  };
}

function renderPreviews() {
  const draft = getDraftSettings();
  if (draft.logoDataUrl) {
    logoPreviewBox.innerHTML = `<img src="${draft.logoDataUrl}" alt="شعار المحل" class="w-full h-full object-cover">`;
  } else {
    logoPreviewBox.innerHTML = `<span class="material-symbols-outlined text-[42px]">smartphone</span>`;
  }

  thermalPreviewBox.innerHTML = buildThermalReceiptHtml(getSampleInvoice(draft.receiptTemplate), draft);
  labelPreviewBox.innerHTML = buildSerialOnlyStickerHtml({ code: "354619647563633" }, draft);
  diagPreviewBox.innerHTML = buildDeviceDiagnosticStickerHtml(SAMPLE_DIAG_DEVICE, draft);
}

// Logo upload (resize to 200x200 max so it fits comfortably in Firestore document)
document.getElementById("logoUploadInput")?.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const canvas = document.createElement("canvas");
    const maxDim = 220;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    currentLogoDataUrl = canvas.toDataURL("image/png");
    URL.revokeObjectURL(url);
    renderPreviews();
    toast("تم تحميل الشعار — اضغط حفظ الإعدادات لتثبيته", "info");
  };
  img.src = url;
});

document.getElementById("removeLogoBtn")?.addEventListener("click", () => {
  currentLogoDataUrl = "";
  renderPreviews();
});

[subtitleEl, phoneEl, cashierEl, shiftEl, addressEl, footerEl, thermalPrinterEl, autoPrintEl, receiptTplEl, labelPrinterEl, labelSizeEl, diagHeaderModeEl, a4PrinterEl].forEach((el) => {
  el?.addEventListener("input", renderPreviews);
  el?.addEventListener("change", renderPreviews);
});

document.getElementById("saveAllSettingsBtn")?.addEventListener("click", async () => {
  try {
    await store.saveSettings(getDraftSettings());
    toast("تم حفظ إعدادات المحل والطابعات في Firebase بنجاح", "success");
  } catch (err) {
    toast(err.message || "تعذر حفظ الإعدادات", "error");
  }
});

document.getElementById("testThermalBtn")?.addEventListener("click", () => {
  const draft = getDraftSettings();
  printThermalReceipt(getSampleInvoice(draft.receiptTemplate), draft);
});

document.getElementById("testLabelBtn")?.addEventListener("click", () => {
  const draft = getDraftSettings();
  printSerialStickers([{ code: "354619647563633", copies: 1 }], draft);
});

document.getElementById("testDiagBtn")?.addEventListener("click", () => {
  const draft = getDraftSettings();
  printDeviceDiagnosticSticker(SAMPLE_DIAG_DEVICE, draft);
});

document.getElementById("testA4Btn")?.addEventListener("click", () => {
  const draft = getDraftSettings();
  printA4Report(
    "تقرير تجربة الطباعة A4",
    "اختبار ترويسة المحل الرسمية",
    ["البند", "القيمة"],
    [
      ["اسم المحل", draft.storeName],
      ["الهاتف", draft.phone],
      ["طابعة A4", draft.a4PrinterName]
    ],
    "",
    draft
  );
});

document.getElementById("exportBackupBtn")?.addEventListener("click", () => {
  const json = store.exportAllDataJson();
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sharnooby-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast("تم تصدير النسخة الاحتياطية بنجاح", "success");
});

document.getElementById("resetAllZeroBtn")?.addEventListener("click", async () => {
  if (!confirm("هل أنت متأكد من تصفير كافة البيانات (الأجهزة، الإكسسوارات، الفواتير، العملاء، وقائمة الطباعة) والبدء من الصفر؟")) return;
  try {
    await store.resetAllDataToZero();
    toast("تم تصفير كافة البيانات في Firebase بنجاح — الموقع جاهز للبدء من الصفر", "success");
  } catch (err) {
    toast("تم التصفير محلياً (تحقق من صلاحيات Firestore)", "warning");
  }
});

store.subscribe((state) => {
  if (state.firebaseStatus === "connected") {
    fbStatusPill.className = "font-label text-label-sm bg-success-container text-on-success-container px-2.5 py-0.5 rounded-full";
    fbStatusPill.textContent = "متصل ومتزامن";
  } else if (state.firebaseStatus === "error") {
    fbStatusPill.className = "font-label text-label-sm bg-warning-container text-on-warning-container px-2.5 py-0.5 rounded-full";
    fbStatusPill.textContent = "تخزين محلي (تحقق من القواعد)";
  } else {
    fbStatusPill.className = "font-label text-label-sm bg-accent-container text-on-accent-container px-2.5 py-0.5 rounded-full";
    fbStatusPill.textContent = "جاري الاتصال...";
  }

  if (!populated && state.settings) {
    populated = true;
    const s = state.settings;
    storeNameEl.value = s.storeName || "مصطفى الشرنوبي";
    subtitleEl.value = s.storeSubtitle || "";
    phoneEl.value = s.phone || "";
    cashierEl.value = s.cashierName || "";
    shiftEl.value = s.shiftName || "";
    addressEl.value = s.address || "";
    footerEl.value = s.receiptFooter || "";
    currentLogoDataUrl = s.logoDataUrl || "";
    thermalPrinterEl.value = s.thermalPrinterName || "XP-80C Thermal Receipt (USB001)";
    autoPrintEl.checked = Boolean(s.autoPrintReceipt);
    receiptTplEl.value = s.receiptTemplate || "sale";
    labelPrinterEl.value = s.labelPrinterName || "Xprinter XP-365B Barcode (USB002)";
    labelSizeEl.value = s.labelSize || "50x25";
    diagHeaderModeEl.value = s.diagHeaderMode || "clean";
    a4PrinterEl.value = s.a4PrinterName || "HP LaserJet Pro M404dn";
    renderPreviews();
  }
});
