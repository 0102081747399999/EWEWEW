import { store } from "../firebase.js";
import { initLayout, toast } from "../layout.js";
import { escapeHtml } from "../print.js";
import { openDeviceProfileModal, parseOcrCandidate } from "../scanner-ocr.js";

document.getElementById("fileNotice")?.remove();
initLayout("scanner");

const gunInput = document.getElementById("gunListenerInput");
const gunResultBox = document.getElementById("gunResultBox");

function lookupCode(raw) {
  const code = String(raw || "").trim();
  if (!code) {
    toast("يرجى إدخال أو مسح الكود أولاً", "warning");
    return;
  }

  const found = store.findByScannedCode(code);
  if (found?.kind === "iphone") {
    const p = found.item;
    gunResultBox.innerHTML = `
      <div class="text-right flex flex-col gap-3">
        <div class="flex items-center justify-between">
          <span class="font-label text-label-sm bg-success-container text-on-success-container px-2.5 py-0.5 rounded-full">جهاز موجود في قاعدة البيانات</span>
          <span class="font-mono text-mono-md text-primary">${escapeHtml(p.imei)}</span>
        </div>
        <div class="font-title text-title-md text-primary">${escapeHtml(p.model)} (${escapeHtml(p.storage)} · ${escapeHtml(p.color)})</div>
        <div class="text-body-md text-on-surface-variant">بطارية: ${p.batteryHealth}% · السعر: <strong>${Number(p.sellPrice).toLocaleString()} ج.م</strong></div>
        <div class="flex items-center gap-2 pt-1">
          <button type="button" id="openFoundProfileBtn" class="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-sm">فتح البطاقة الكاملة</button>
          ${p.status !== "sold" ? `<a href="pos.html?addImei=${encodeURIComponent(p.imei)}" class="px-4 py-2 rounded bg-accent text-on-accent font-label text-label-sm">بيع بالكاشير</a>` : ""}
        </div>
      </div>
    `;
    gunResultBox.querySelector("#openFoundProfileBtn")?.addEventListener("click", () => openDeviceProfileModal(p));
    openDeviceProfileModal(p);
  } else if (found?.kind === "accessory") {
    const a = found.item;
    gunResultBox.innerHTML = `
      <div class="text-right flex flex-col gap-2">
        <span class="self-start font-label text-label-sm bg-success-container text-on-success-container px-2.5 py-0.5 rounded-full">إكسسوار مسجل بالمخزن</span>
        <div class="font-title text-title-md text-primary">${escapeHtml(a.name)}</div>
        <div class="text-body-md text-on-surface-variant">الكمية المتاحة: <strong>${a.quantity}</strong> · سعر البيع: <strong>${Number(a.sellPrice).toLocaleString()} ج.م</strong></div>
        <div class="pt-1">
          <a href="accessories.html?q=${encodeURIComponent(a.barcode)}" class="inline-block px-4 py-2 rounded bg-primary text-on-primary font-label text-label-sm">عرض في مخزن الإكسسوارات</a>
        </div>
      </div>
    `;
    toast(`تم العثور على الإكسسوار: ${a.name}`, "success");
  } else {
    gunResultBox.innerHTML = `
      <div class="text-right flex flex-col gap-3">
        <span class="self-start font-label text-label-sm bg-warning-container text-on-warning-container px-2.5 py-0.5 rounded-full">الكود غير مسجل في المخزن</span>
        <p class="font-body text-body-md text-on-surface">الرقم <span class="font-mono font-bold" dir="ltr">${escapeHtml(code)}</span> غير موجود حالياً. يمكنك إضافته مباشرة كجهاز آيفون جديد.</p>
        <div class="flex items-center gap-2">
          <a href="iphones.html?action=add&code=${encodeURIComponent(code)}" class="px-4 py-2 rounded bg-accent hover:bg-accent-hover text-on-accent font-label text-label-md">فتح نموذج إضافة آيفون جديد</a>
        </div>
      </div>
    `;
    toast("الرمز غير موجود — جاهز لإضافة جهاز جديد", "warning");
  }
}

gunInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    lookupCode(gunInput.value);
  }
});

document.getElementById("gunLookupBtn")?.addEventListener("click", () => lookupCode(gunInput.value));

document.querySelectorAll("[data-test-scan]").forEach((btn) => {
  btn.addEventListener("click", () => {
    gunInput.value = btn.dataset.testScan;
    lookupCode(btn.dataset.testScan);
  });
});

// Embedded Camera OCR Scanner
let ocrMode = "imei";
let stream = null;
const video = document.getElementById("pageOcrVideo");
const canvas = document.getElementById("pageOcrCanvas");
const placeholder = document.getElementById("pageCamPlaceholder");
const verifiedInput = document.getElementById("pageOcrVerifiedInput");
const confBadge = document.getElementById("pageOcrConfidence");
const captureBtn = document.getElementById("pageCaptureOcrBtn");
const captureLabel = document.getElementById("pageCaptureOcrLabel");

document.querySelectorAll(".page-ocr-mode").forEach((btn) => {
  btn.addEventListener("click", () => {
    ocrMode = btn.dataset.pageOcrMode;
    document.querySelectorAll(".page-ocr-mode").forEach((b) => {
      const active = b.dataset.pageOcrMode === ocrMode;
      b.className = active
        ? "page-ocr-mode px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-label-md"
        : "page-ocr-mode px-3.5 py-1.5 rounded-full bg-surface-variant text-on-surface-variant font-label text-label-md";
    });
  });
});

async function startCam() {
  if (!navigator.mediaDevices?.getUserMedia) {
    toast("المتصفح لا يدعم تشغيل الكاميرا مباشرة، يمكنك رفع صورة.", "warning");
    return;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    });
    video.srcObject = stream;
    placeholder.classList.add("hidden");
  } catch (err) {
    toast("تعذر الوصول للكاميرا — تأكد من منح الإذن أو ارفع صورة", "warning");
  }
}

function stopCam() {
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  placeholder.classList.remove("hidden");
}

document.getElementById("pageStartCamBtn")?.addEventListener("click", startCam);
document.getElementById("pageStopCamBtn")?.addEventListener("click", stopCam);

async function runPageOcr(src) {
  captureBtn.disabled = true;
  captureLabel.textContent = "جاري التحليل بالذكاء البصري...";
  try {
    if (!window.Tesseract) {
      await new Promise((res, rej) => {
        const s = document.createElement("script");
        s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
        s.onload = res;
        s.onerror = rej;
        document.head.appendChild(s);
      });
    }
    const { data } = await window.Tesseract.recognize(src, "eng");
    const parsed = parseOcrCandidate(data.text, ocrMode);
    verifiedInput.value = parsed.value;
    if (parsed.confidence >= 85) {
      confBadge.className = "font-label text-label-sm bg-success-container text-on-success-container px-2.5 py-0.5 rounded-full tabular-nums";
      confBadge.textContent = `دقة القراءة ${parsed.confidence}%`;
    } else {
      confBadge.className = "font-label text-label-sm bg-warning-container text-on-warning-container px-2.5 py-0.5 rounded-full tabular-nums";
      confBadge.textContent = `يرجى مراجعة النص (${parsed.confidence}%)`;
    }
  } catch (err) {
    toast("تعذر تشغيل محرك OCR — يمكنك إدخال النص يدوياً", "error");
  } finally {
    captureBtn.disabled = false;
    captureLabel.textContent = "التقاط وقراءة النص (OCR)";
  }
}

captureBtn?.addEventListener("click", async () => {
  if (!stream || video.readyState < 2) {
    toast("قم بتشغيل الكاميرا أولاً أو ارفع صورة", "warning");
    return;
  }
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 360;
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  await runPageOcr(canvas);
});

document.getElementById("pageOcrFile")?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  await runPageOcr(url);
  URL.revokeObjectURL(url);
});

document.getElementById("ocrActLookup")?.addEventListener("click", () => {
  lookupCode(verifiedInput.value);
});

document.getElementById("ocrActAddIphone")?.addEventListener("click", () => {
  const v = verifiedInput.value.trim();
  window.location.href = `iphones.html?action=add&code=${encodeURIComponent(v)}`;
});

document.getElementById("ocrActPrintSerial")?.addEventListener("click", async () => {
  const v = verifiedInput.value.trim();
  if (!v) return toast("أدخل السيريال أولاً", "warning");
  await store.addToSerialQueue({
    code: v,
    codeType: ocrMode === "imei" ? "IMEI" : ocrMode === "serial" ? "Serial" : "Barcode",
    copies: 1
  });
  window.location.href = "serial-printer.html";
});

document.getElementById("ocrActSendPos")?.addEventListener("click", () => {
  const v = verifiedInput.value.trim();
  if (!v) return toast("أدخل السيريال أولاً", "warning");
  window.location.href = `pos.html?addImei=${encodeURIComponent(v)}`;
});
