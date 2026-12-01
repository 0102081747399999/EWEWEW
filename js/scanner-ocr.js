import { store } from "./firebase.js";
import { escapeHtml, printDeviceDiagnosticSticker, printSerialStickers } from "./print.js";

/**
 * Dynamically loads Tesseract.js only when Camera OCR capture is triggered
 */
let tesseractPromise = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tesseractPromise) {
    tesseractPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
      s.onload = () => resolve(window.Tesseract);
      s.onerror = () => reject(new Error("تعذر تحميل محرك القراءة البصرية OCR"));
      document.head.appendChild(s);
    });
  }
  return tesseractPromise;
}

/**
 * Extracts best matching IMEI (15 digits), Serial (alphanumeric 8-14 chars), or Barcode from raw OCR text
 */
export function parseOcrCandidate(rawText, mode = "imei") {
  const cleaned = String(rawText || "").replace(/\s+/g, " ").trim();
  if (mode === "imei") {
    const digitsOnly = cleaned.replace(/[^0-9]/g, " ");
    const match15 = digitsOnly.match(/\b\d{15}\b/);
    if (match15) return { value: match15[0], confidence: 96 };
    const longDigits = digitsOnly.replace(/\s+/g, "").match(/\d{15}/);
    if (longDigits) return { value: longDigits[0], confidence: 84 };
  }
  if (mode === "serial") {
    const tokens = cleaned.toUpperCase().match(/\b[A-Z0-9]{10,14}\b/g) || [];
    const serialLike = tokens.find((t) => /[A-Z]/.test(t) && /\d/.test(t));
    if (serialLike) return { value: serialLike, confidence: 93 };
    if (tokens[0]) return { value: tokens[0], confidence: 78 };
  }
  if (mode === "barcode") {
    const digits = cleaned.match(/\b\d{8,14}\b/);
    if (digits) return { value: digits[0], confidence: 94 };
  }
  return { value: cleaned.slice(0, 24), confidence: cleaned ? 65 : 0 };
}

/**
 * Global USB / Bluetooth Barcode Gun Listener
 * Captures rapid scanner bursts when focus is not inside a standard form input
 */
export function initGlobalBarcodeListener(onCodeScanned) {
  let buffer = "";
  let lastTime = 0;

  window.addEventListener("keydown", (e) => {
    const active = document.activeElement;
    const isInput =
      active &&
      (active.tagName === "INPUT" ||
        active.tagName === "TEXTAREA" ||
        active.tagName === "SELECT" ||
        active.isContentEditable);

    // If focused inside an input explicitly marked as barcode listener, let that input handle Enter
    if (isInput && !active.dataset.globalScan) return;

    const now = Date.now();
    if (now - lastTime > 180) {
      buffer = "";
    }
    lastTime = now;

    if (e.key === "Enter") {
      if (buffer.length >= 4) {
        const scanned = buffer.trim();
        buffer = "";
        onCodeScanned(scanned);
      } else {
        buffer = "";
      }
      return;
    }

    if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
      buffer += e.key;
    }
  });
}

/**
 * Opens the reusable Camera OCR Scanner Modal
 * @param {{ mode?: 'imei'|'serial'|'barcode', onConfirm?: (result: {value: string, mode: string}) => void }} options
 */
export function openCameraOcrModal(options = {}) {
  const existing = document.getElementById("globalCameraOcrModal");
  if (existing) existing.remove();

  let currentMode = options.mode || "imei";
  let stream = null;
  let facingMode = "environment";
  let barcodeInterval = null;

  const modal = document.createElement("div");
  modal.id = "globalCameraOcrModal";
  modal.className = "fixed inset-0 z-50 bg-sidebar/75 flex items-center justify-center p-4";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");

  modal.innerHTML = `
    <div class="modal-animate bg-surface-card border border-outline-variant rounded-xl w-full max-w-2xl overflow-hidden flex flex-col">
      <header class="bg-primary text-on-primary px-6 py-4 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-accent text-[22px]">photo_camera</span>
          <h3 class="font-headline text-headline-md">قارئ الكاميرا الذكي (OCR &amp; Barcode)</h3>
        </div>
        <button type="button" id="ocrCloseBtn" class="w-9 h-9 rounded bg-sidebar text-on-sidebar flex items-center justify-center hover:opacity-90">
          <span class="material-symbols-outlined text-[20px]">close</span>
        </button>
      </header>

      <div class="p-6 flex flex-col gap-4">
        <!-- Mode Toggles -->
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2">
            <button type="button" data-ocr-mode="imei" class="ocr-mode-btn px-3 py-1.5 rounded-full text-label-md font-label transition-colors">قراءة IMEI</button>
            <button type="button" data-ocr-mode="serial" class="ocr-mode-btn px-3 py-1.5 rounded-full text-label-md font-label transition-colors">قراءة Serial Number</button>
            <button type="button" data-ocr-mode="barcode" class="ocr-mode-btn px-3 py-1.5 rounded-full text-label-md font-label transition-colors">قراءة Barcode</button>
          </div>
          <button type="button" id="ocrSwitchCamBtn" class="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-outline-variant bg-surface hover:bg-surface-variant text-label-sm font-label text-primary">
            <span class="material-symbols-outlined text-[16px]">cameraswitch</span>
            <span>تبديل الكاميرا</span>
          </button>
        </div>

        <!-- Viewfinder -->
        <div class="relative rounded-lg overflow-hidden bg-sidebar aspect-video flex items-center justify-center border border-primary">
          <video id="ocrVideo" autoplay playsinline muted class="w-full h-full object-cover"></video>
          <canvas id="ocrCanvas" class="hidden"></canvas>
          <!-- Alignment Bounding Box -->
          <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div class="relative w-4/5 h-28 border-2 border-accent rounded-md shadow-[0_0_0_9999px_rgba(11,19,43,0.45)]">
              <div class="scan-laser absolute left-2 right-2 h-0.5 bg-accent"></div>
              <span class="absolute -top-6 right-0 bg-accent text-on-accent text-label-sm font-label px-2 py-0.5 rounded-sm">ضع ملصق العلبة أو شاشة الإعدادات داخل الإطار</span>
            </div>
          </div>
          <div id="ocrCamFallback" class="hidden absolute inset-0 bg-sidebar/95 text-on-sidebar flex flex-col items-center justify-center p-6 text-center gap-3">
            <span class="material-symbols-outlined text-accent text-[40px]">videocam_off</span>
            <p class="text-body-md">الكاميرا غير متاحة في هذا المتصفح أو لم يتم منح الإذن. يمكنك رفع صورة ملصق الآيفون أو استخدام المحاكاة الفورية.</p>
          </div>
        </div>

        <!-- Camera Capture & Image Upload Controls -->
        <div class="flex items-center gap-2 flex-wrap">
          <button type="button" id="ocrCaptureBtn" class="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-accent hover:bg-accent-hover text-on-accent font-label text-label-lg">
            <span class="material-symbols-outlined text-[20px]">document_scanner</span>
            <span id="ocrCaptureText">التقاط وقراءة النص (OCR)</span>
          </button>
          <label class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded border border-outline-variant bg-surface hover:bg-surface-variant text-primary font-label text-label-md cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">upload_file</span>
            <span>قراءة من صورة</span>
            <input type="file" id="ocrImageFile" accept="image/*" class="hidden">
          </label>
          <button type="button" id="ocrSimulateBtn" class="inline-flex items-center gap-1.5 px-3 py-2.5 rounded border border-outline-variant bg-surface-variant text-on-surface font-label text-label-sm">
            <span class="material-symbols-outlined text-[18px]">bolt</span>
            <span>عينة تجريبية</span>
          </button>
        </div>

        <!-- Verification Step -->
        <div class="bg-surface border border-outline-variant rounded-lg p-4 flex flex-col gap-3">
          <div class="flex items-center justify-between">
            <h4 class="font-title text-title-md text-primary">مراجعة البيانات قبل الحفظ</h4>
            <span id="ocrConfidenceBadge" class="font-label text-label-sm bg-surface-variant text-on-surface-variant px-2.5 py-0.5 rounded-full">جاهز للمسح</span>
          </div>
          <div class="flex items-center gap-2">
            <input type="text" id="ocrResultInput" dir="ltr" placeholder="ستظهر القراءة هنا لتعديلها وتأكيدها..." class="flex-1 rounded border border-outline-variant bg-surface-card px-3 py-2 font-mono text-mono-lg text-primary text-right focus:border-primary focus:ring-1 focus:ring-primary">
            <button type="button" id="ocrConfirmBtn" class="px-5 py-2 rounded bg-primary hover:opacity-90 text-on-primary font-label text-label-lg">تأكيد وإرسال</button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const video = modal.querySelector("#ocrVideo");
  const canvas = modal.querySelector("#ocrCanvas");
  const fallback = modal.querySelector("#ocrCamFallback");
  const resultInput = modal.querySelector("#ocrResultInput");
  const confBadge = modal.querySelector("#ocrConfidenceBadge");
  const captureBtn = modal.querySelector("#ocrCaptureBtn");
  const captureText = modal.querySelector("#ocrCaptureText");

  function refreshModeButtons() {
    modal.querySelectorAll(".ocr-mode-btn").forEach((btn) => {
      const active = btn.dataset.ocrMode === currentMode;
      btn.className = active
        ? "ocr-mode-btn px-3 py-1.5 rounded-full text-label-md font-label bg-primary text-on-primary"
        : "ocr-mode-btn px-3 py-1.5 rounded-full text-label-md font-label bg-surface-variant text-on-surface-variant hover:bg-primary-container";
    });
  }
  refreshModeButtons();

  modal.querySelectorAll(".ocr-mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentMode = btn.dataset.ocrMode;
      refreshModeButtons();
    });
  });

  async function startCamera() {
    stopCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      fallback.classList.remove("hidden");
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      video.srcObject = stream;
      fallback.classList.add("hidden");

      // Native BarcodeDetector live polling if supported
      if ("BarcodeDetector" in window) {
        try {
          const detector = new window.BarcodeDetector();
          barcodeInterval = setInterval(async () => {
            if (currentMode !== "barcode" || video.readyState < 2) return;
            try {
              const codes = await detector.detect(video);
              if (codes && codes.length > 0 && codes[0].rawValue) {
                resultInput.value = codes[0].rawValue;
                setConfidence(98);
              }
            } catch (_) {}
          }, 600);
        } catch (_) {}
      }
    } catch (err) {
      console.warn("Camera access denied/unavailable:", err);
      fallback.classList.remove("hidden");
    }
  }

  function stopCamera() {
    if (barcodeInterval) {
      clearInterval(barcodeInterval);
      barcodeInterval = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
  }

  function setConfidence(pct) {
    if (pct >= 85) {
      confBadge.className = "font-label text-label-sm bg-success-container text-on-success-container px-2.5 py-0.5 rounded-full tabular-nums";
      confBadge.textContent = `دقة القراءة ${pct}%`;
    } else if (pct > 0) {
      confBadge.className = "font-label text-label-sm bg-warning-container text-on-warning-container px-2.5 py-0.5 rounded-full tabular-nums";
      confBadge.textContent = `يرجى المراجعة (${pct}%)`;
    } else {
      confBadge.className = "font-label text-label-sm bg-error-container text-on-error-container px-2.5 py-0.5 rounded-full";
      confBadge.textContent = "لم يتم التعرف على نص واضح";
    }
  }

  async function runOcrOnImageSource(imgSource) {
    captureBtn.disabled = true;
    captureText.textContent = "جاري تحليل الصورة...";
    try {
      const Tesseract = await loadTesseract();
      const { data } = await Tesseract.recognize(imgSource, "eng");
      const parsed = parseOcrCandidate(data.text, currentMode);
      resultInput.value = parsed.value;
      setConfidence(parsed.confidence);
    } catch (err) {
      window.SharnoobyUI?.toast(err.message || "فشل تحليل الصورة", "error");
    } finally {
      captureBtn.disabled = false;
      captureText.textContent = "التقاط وقراءة النص (OCR)";
    }
  }

  captureBtn.addEventListener("click", async () => {
    if (!video.srcObject || video.readyState < 2) {
      window.SharnoobyUI?.toast("يرجى تفعيل الكاميرا أو رفع صورة أو استخدام عينة تجريبية", "warning");
      return;
    }
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 360;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    await runOcrOnImageSource(canvas);
  });

  modal.querySelector("#ocrImageFile").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    await runOcrOnImageSource(url);
    URL.revokeObjectURL(url);
  });

  modal.querySelector("#ocrSimulateBtn").addEventListener("click", () => {
    const samples = {
      imei: "354892104829104",
      serial: "F2LZN892Q19A",
      barcode: "622104928172"
    };
    resultInput.value = samples[currentMode] || samples.imei;
    setConfidence(97);
  });

  modal.querySelector("#ocrSwitchCamBtn").addEventListener("click", () => {
    facingMode = facingMode === "environment" ? "user" : "environment";
    startCamera();
  });

  const closeModal = () => {
    stopCamera();
    modal.remove();
  };

  modal.querySelector("#ocrCloseBtn").addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  modal.querySelector("#ocrConfirmBtn").addEventListener("click", () => {
    const value = resultInput.value.trim();
    if (!value) {
      window.SharnoobyUI?.toast("يرجى مسح أو كتابة القيمة أولاً", "warning");
      return;
    }
    closeModal();
    if (typeof options.onConfirm === "function") {
      options.onConfirm({ value, mode: currentMode });
    }
  });

  startCamera();
}

/**
 * Opens the full Device Profile Card Modal when a device is found in DB
 */
export function openDeviceProfileModal(device) {
  const existing = document.getElementById("globalDeviceProfileModal");
  if (existing) existing.remove();

  const settings = store.state.settings;
  const expectedProfit = (Number(device.sellPrice) || 0) - (Number(device.buyPrice) || 0);
  const batBadge =
    device.batteryHealth >= 95
      ? "bg-success-container text-on-success-container"
      : device.batteryHealth >= 85
      ? "bg-warning-container text-on-warning-container"
      : "bg-error-container text-on-error-container";

  const statusBadge =
    device.status === "sold"
      ? `<span class="bg-error-container text-on-error-container px-2.5 py-1 rounded-full text-label-sm font-label">تم البيع</span>`
      : `<span class="bg-success-container text-on-success-container px-2.5 py-1 rounded-full text-label-sm font-label">متاح بالمخزن</span>`;

  const historyRows = (device.history || [])
    .map(
      (h) => `
      <div class="flex items-start gap-3 border-r-2 border-accent pr-3 py-1">
        <div class="flex-1">
          <div class="flex items-center justify-between gap-2">
            <span class="font-label text-label-md text-primary">${escapeHtml(h.action)}</span>
            <span class="font-mono text-mono-md text-on-surface-variant">${escapeHtml(h.date)}</span>
          </div>
          <p class="font-body text-body-md text-on-surface-variant">${escapeHtml(h.details)}</p>
        </div>
      </div>
    `
    )
    .join("");

  const modal = document.createElement("div");
  modal.id = "globalDeviceProfileModal";
  modal.className = "fixed inset-0 z-50 bg-sidebar/75 flex items-center justify-center p-4";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");

  modal.innerHTML = `
    <div class="modal-animate bg-surface-card border border-outline-variant rounded-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
      <header class="bg-primary text-on-primary px-6 py-4 flex items-center justify-between">
        <div class="flex items-center gap-3">
          <span class="w-10 h-10 rounded-md bg-accent text-on-accent flex items-center justify-center">
            <span class="material-symbols-outlined text-[22px]">phone_iphone</span>
          </span>
          <div>
            <h3 class="font-headline text-headline-md">${escapeHtml(device.model)} (${escapeHtml(device.storage)})</h3>
            <p class="font-label text-label-sm text-sidebar-muted">${escapeHtml(device.color)} · ${escapeHtml(device.condition)}</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          ${statusBadge}
          <button type="button" id="dpCloseBtn" class="w-9 h-9 rounded bg-sidebar text-on-sidebar flex items-center justify-center">
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
      </header>

      <div class="p-6 overflow-y-auto flex flex-col gap-5">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="bg-surface border border-outline-variant rounded-md p-3">
            <span class="text-label-sm font-label text-on-surface-variant block">IMEI</span>
            <span class="font-mono text-mono-md text-primary font-bold block mt-1" dir="ltr">${escapeHtml(device.imei)}</span>
          </div>
          <div class="bg-surface border border-outline-variant rounded-md p-3">
            <span class="text-label-sm font-label text-on-surface-variant block">Serial Number</span>
            <span class="font-mono text-mono-md text-primary font-bold block mt-1" dir="ltr">${escapeHtml(device.serial)}</span>
          </div>
          <div class="bg-surface border border-outline-variant rounded-md p-3">
            <span class="text-label-sm font-label text-on-surface-variant block">البطارية</span>
            <span class="inline-block mt-1 px-2.5 py-0.5 rounded-full text-label-sm font-label ${batBadge} tabular-nums">${escapeHtml(device.batteryHealth)}%</span>
          </div>
          <div class="bg-surface border border-outline-variant rounded-md p-3">
            <span class="text-label-sm font-label text-on-surface-variant block">سعر البيع</span>
            <span class="font-headline text-title-md text-primary tabular-nums block mt-1">${Number(device.sellPrice).toLocaleString()} ج.م</span>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-surface-variant/60 rounded-lg p-3 border border-outline-variant">
          <div><span class="text-label-sm text-on-surface-variant">سعر الشراء:</span> <strong class="tabular-nums">${Number(device.buyPrice).toLocaleString()} ج.م</strong></div>
          <div><span class="text-label-sm text-on-surface-variant">الربح المتوقع:</span> <strong class="text-success tabular-nums">${expectedProfit.toLocaleString()} ج.م</strong></div>
          <div><span class="text-label-sm text-on-surface-variant">المورد:</span> <strong>${escapeHtml(device.supplierName || "—")}</strong></div>
        </div>

        ${device.defects ? `<div class="bg-warning-container/60 border border-warning rounded-md p-3 text-body-md text-on-warning-container"><strong>ملاحظات / عيوب:</strong> ${escapeHtml(device.defects)}</div>` : ""}

        <div>
          <h4 class="font-title text-title-md text-primary mb-2">سجل حركة الجهاز (Lifecycle)</h4>
          <div class="flex flex-col gap-2">${historyRows || '<p class="text-body-md text-on-surface-variant">لا توجد أحداث مسجلة</p>'}</div>
        </div>
      </div>

      <footer class="bg-surface px-6 py-4 border-t border-outline-variant flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2 flex-wrap">
          <button type="button" id="dpPrintDiagBtn" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary hover:opacity-90 text-on-primary font-label text-label-sm">
            <span class="material-symbols-outlined text-[18px]">fact_check</span>
            <span>استيكر مواصفات الجهاز</span>
          </button>
          <button type="button" id="dpPrintLabelBtn" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-outline-variant bg-surface-card hover:bg-surface-variant text-primary font-label text-label-sm">
            <span class="material-symbols-outlined text-[18px]">qr_code_2</span>
            <span>باركود السيريال فقط</span>
          </button>
          <a href="reports.html?imei=${encodeURIComponent(device.imei)}" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-outline-variant bg-surface-card hover:bg-surface-variant text-primary font-label text-label-sm">
            <span class="material-symbols-outlined text-[18px]">timeline</span>
            <span>تتبع كامل</span>
          </a>
        </div>
        ${
          device.status !== "sold"
            ? `<a href="pos.html?addImei=${encodeURIComponent(device.imei)}" class="inline-flex items-center gap-1.5 px-5 py-2 rounded bg-accent hover:bg-accent-hover text-on-accent font-label text-label-lg">
                <span class="material-symbols-outlined text-[18px]">point_of_sale</span>
                <span>إضافة لفاتورة الكاشير</span>
              </a>`
            : `<span class="text-label-md text-on-surface-variant">مباع للعميل: ${escapeHtml(device.customerName || "—")}</span>`
        }
      </footer>
    </div>
  `;

  document.body.appendChild(modal);
  modal.querySelector("#dpCloseBtn").addEventListener("click", () => modal.remove());
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.remove();
  });
  modal.querySelector("#dpPrintDiagBtn").addEventListener("click", () => {
    printDeviceDiagnosticSticker(device, settings);
  });
  modal.querySelector("#dpPrintLabelBtn").addEventListener("click", () => {
    printSerialStickers([{ code: device.imei, copies: 1 }], settings);
  });
}
