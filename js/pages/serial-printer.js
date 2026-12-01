import { store } from "../firebase.js";
import { initLayout, toast } from "../layout.js";
import { buildSerialOnlyStickerHtml, escapeHtml, generateBarcodeSVG, printSerialStickers } from "../print.js";
import { initGlobalBarcodeListener, openCameraOcrModal } from "../scanner-ocr.js";

document.getElementById("fileNotice")?.remove();
initLayout("serial-printer");

const manualInput = document.getElementById("serialManualInput");
const codeTypeEl = document.getElementById("serialCodeType");
const queueGrid = document.getElementById("serialQueueGrid");
const queueCountEl = document.getElementById("queueItemsCount");
const totalLabelsEl = document.getElementById("totalLabelsCount");
const previewBox = document.getElementById("liveStickerPreview");
const quickPickSelect = document.getElementById("quickPickIphoneSelect");

let selectedPreviewId = null;

async function handleAddCode(code, typeOverride = null) {
  const clean = String(code || "").trim();
  if (!clean) {
    toast("يرجى إدخال أو مسح السيريال أولاً", "warning");
    return;
  }
  const codeType = typeOverride || codeTypeEl.value;
  try {
    const added = await store.addToSerialQueue({ code: clean, codeType, copies: 1 });
    selectedPreviewId = added.id;
    manualInput.value = "";
    manualInput.focus();
    toast(`تمت إضافة "${clean}" إلى قائمة الطباعة`, "success");
  } catch (err) {
    toast(err.message || "تعذر الإضافة", "error");
  }
}

manualInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    handleAddCode(manualInput.value);
  }
});

document.getElementById("addSerialBtn")?.addEventListener("click", () => handleAddCode(manualInput.value));

initGlobalBarcodeListener((code) => {
  handleAddCode(code);
});

document.getElementById("serialCameraOcrBtn")?.addEventListener("click", () => {
  openCameraOcrModal({
    mode: "serial",
    onConfirm: ({ value, mode }) => {
      const map = { imei: "IMEI", serial: "Serial", barcode: "Barcode" };
      handleAddCode(value, map[mode] || "Serial");
    }
  });
});

document.getElementById("quickAddImeiBtn")?.addEventListener("click", () => {
  const id = quickPickSelect.value;
  const dev = store.state.iphones.find((p) => p.id === id);
  if (!dev) return toast("اختر جهازاً أولاً", "warning");
  handleAddCode(dev.imei, "IMEI");
});

document.getElementById("quickAddSnBtn")?.addEventListener("click", () => {
  const id = quickPickSelect.value;
  const dev = store.state.iphones.find((p) => p.id === id);
  if (!dev) return toast("اختر جهازاً أولاً", "warning");
  handleAddCode(dev.serial, "Serial");
});

document.getElementById("clearQueueBtn")?.addEventListener("click", async () => {
  if (store.state.serialQueue.length === 0) return;
  await store.clearSerialQueue();
  selectedPreviewId = null;
  toast("تم تفريغ قائمة طباعة السيريال", "info");
});

function printAll() {
  const q = store.state.serialQueue;
  if (q.length === 0) {
    const typed = manualInput.value.trim();
    if (typed) {
      printSerialStickers([{ code: typed, codeType: codeTypeEl.value, copies: 1 }], store.state.settings);
      return;
    }
    toast("قائمة الطباعة فارغة — أضف رقماً واحداً على الأقل", "warning");
    return;
  }
  printSerialStickers(q, store.state.settings);
}

document.getElementById("printAllSerialsBtn")?.addEventListener("click", printAll);
document.getElementById("previewPrintBtn")?.addEventListener("click", printAll);

function render(state) {
  const queue = state.serialQueue || [];
  queueCountEl.textContent = queue.length;
  const totalCopies = queue.reduce((s, q) => s + Math.max(1, Number(q.copies) || 1), 0);
  totalLabelsEl.textContent = totalCopies;

  // Populate quick pick select once or keep current selection
  const prevVal = quickPickSelect.value;
  quickPickSelect.innerHTML =
    `<option value="">— اختر جهازاً لإضافة الـ IMEI أو السيريال —</option>` +
    state.iphones
      .map(
        (p) =>
          `<option value="${p.id}">${escapeHtml(p.model)} (${escapeHtml(p.storage)}) — ${escapeHtml(p.imei)}</option>`
      )
      .join("");
  if (prevVal) quickPickSelect.value = prevVal;

  // Render queue items
  if (queue.length === 0) {
    queueGrid.innerHTML = `
      <div class="md:col-span-2 py-12 text-center text-on-surface-variant">
        <span class="material-symbols-outlined text-[36px] text-outline block mx-auto mb-2">barcode</span>
        <p class="font-label text-label-lg">القائمة فارغة — امسح السيريال أو الـ IMEI لإضافته هنا</p>
      </div>
    `;
  } else {
    queueGrid.innerHTML = queue
      .map((item) => {
        const isSel = item.id === selectedPreviewId;
        return `
          <div data-sq-card="${item.id}" class="cursor-pointer rounded-lg border ${isSel ? "border-accent bg-accent-container/30" : "border-outline-variant bg-surface"} p-3 flex flex-col gap-2">
            <div class="flex items-center justify-between gap-2">
              <span class="font-label text-label-sm bg-primary-container text-on-primary-container px-2 py-0.5 rounded-full">${escapeHtml(item.codeType || "IMEI")}</span>
              <div class="flex items-center gap-1">
                <button type="button" data-sq-print-one="${item.id}" title="طباعة هذا الملصق فقط" class="w-7 h-7 rounded bg-surface-card border border-outline-variant text-primary flex items-center justify-center"><span class="material-symbols-outlined text-[16px]">print</span></button>
                <button type="button" data-sq-del="${item.id}" title="إزالة" class="w-7 h-7 rounded bg-error-container text-on-error-container flex items-center justify-center"><span class="material-symbols-outlined text-[16px]">close</span></button>
              </div>
            </div>
            <div class="bg-white rounded p-2 border border-outline-variant text-center">
              ${generateBarcodeSVG(item.code, { height: 28, width: 160 })}
              <div dir="ltr" class="font-mono text-mono-md text-primary font-bold mt-1">${escapeHtml(item.code)}</div>
            </div>
            <div class="flex items-center justify-between pt-1">
              <span class="font-label text-label-sm text-on-surface-variant">عدد النسخ:</span>
              <div class="inline-flex items-center gap-1">
                <button type="button" data-sq-dec="${item.id}" class="w-7 h-7 rounded bg-surface-card border border-outline-variant font-bold text-primary">-</button>
                <span class="w-7 text-center font-mono text-mono-md font-bold tabular-nums">${item.copies || 1}</span>
                <button type="button" data-sq-inc="${item.id}" class="w-7 h-7 rounded bg-surface-card border border-outline-variant font-bold text-primary">+</button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    queueGrid.querySelectorAll("[data-sq-card]").forEach((card) => {
      card.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        selectedPreviewId = card.dataset.sqCard;
        render(store.state);
      });
    });

    queueGrid.querySelectorAll("[data-sq-inc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const it = store.state.serialQueue.find((x) => x.id === btn.dataset.sqInc);
        if (it) store.updateSerialQueueItem(it.id, { copies: (Number(it.copies) || 1) + 1 });
      });
    });

    queueGrid.querySelectorAll("[data-sq-dec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const it = store.state.serialQueue.find((x) => x.id === btn.dataset.sqDec);
        if (it && (Number(it.copies) || 1) > 1) {
          store.updateSerialQueueItem(it.id, { copies: Number(it.copies) - 1 });
        }
      });
    });

    queueGrid.querySelectorAll("[data-sq-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        store.removeSerialQueueItem(btn.dataset.sqDel);
      });
    });

    queueGrid.querySelectorAll("[data-sq-print-one]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const it = store.state.serialQueue.find((x) => x.id === btn.dataset.sqPrintOne);
        if (it) printSerialStickers([it], store.state.settings);
      });
    });
  }

  // Live Preview Card (Strictly NO prices)
  const previewItem =
    queue.find((x) => x.id === selectedPreviewId) ||
    queue[0] || { code: "354892104829104", codeType: "IMEI" };
  previewBox.innerHTML = buildSerialOnlyStickerHtml(previewItem, state.settings);
}

store.subscribe(render);
