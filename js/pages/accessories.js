import { store } from "../firebase.js";
import { initLayout, toast } from "../layout.js";
import { escapeHtml, printSerialStickers } from "../print.js";

document.getElementById("fileNotice")?.remove();
initLayout("accessories");

const CATEGORIES = [
  "الكل",
  "شواحن",
  "كابلات",
  "سماعات",
  "جرابات",
  "اسكرينات حماية",
  "باور بانك",
  "قطع غيار",
  "أخرى"
];

let activeCategory = "الكل";

const pillsBox = document.getElementById("accCategoryPills");
const searchEl = document.getElementById("accSearchInput");
const tbody = document.getElementById("accTableBody");
const countLabel = document.getElementById("accCountLabel");
const valueLabel = document.getElementById("accTotalValueLabel");

const modal = document.getElementById("accModal");
const form = document.getElementById("accForm");
const editIdEl = document.getElementById("accEditId");
const modalTitle = document.getElementById("accModalTitle");
const buyEl = document.getElementById("accBuyPrice");
const sellEl = document.getElementById("accSellPrice");
const profitEl = document.getElementById("accProfitPreview");

function updateProfit() {
  const profit = (Number(sellEl.value) || 0) - (Number(buyEl.value) || 0);
  profitEl.textContent = `${profit.toLocaleString()} ج.م`;
  profitEl.className =
    profit >= 0 ? "font-label text-label-lg text-success tabular-nums" : "font-label text-label-lg text-error tabular-nums";
}

buyEl.addEventListener("input", updateProfit);
sellEl.addEventListener("input", updateProfit);

function renderPills() {
  pillsBox.innerHTML = CATEGORIES.map((cat) => {
    const active = cat === activeCategory;
    const cls = active
      ? "px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-label-md"
      : "px-3.5 py-1.5 rounded-full bg-surface-variant text-on-surface-variant hover:bg-primary-container font-label text-label-md";
    return `<button type="button" data-cat="${cat}" class="${cls}">${cat}</button>`;
  }).join("");

  pillsBox.querySelectorAll("[data-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.cat;
      renderPills();
      renderTable(store.state);
    });
  });
}

function openModal(acc = null) {
  form.reset();
  if (acc) {
    editIdEl.value = acc.id;
    modalTitle.textContent = `تعديل: ${acc.name}`;
    document.getElementById("accName").value = acc.name;
    document.getElementById("accBarcode").value = acc.barcode;
    document.getElementById("accCategory").value = acc.category;
    document.getElementById("accQty").value = acc.quantity;
    document.getElementById("accMinAlert").value = acc.minAlert;
    buyEl.value = acc.buyPrice;
    sellEl.value = acc.sellPrice;
  } else {
    editIdEl.value = "";
    modalTitle.textContent = "إضافة منتج إكسسوار جديد";
    document.getElementById("accBarcode").value = `622104${Math.floor(100000 + Math.random() * 899999)}`;
  }
  updateProfit();
  modal.classList.remove("hidden");
}

function closeModal() {
  modal.classList.add("hidden");
}

document.getElementById("openAddAccBtn")?.addEventListener("click", () => openModal());
document.getElementById("closeAccModal")?.addEventListener("click", closeModal);
document.getElementById("cancelAccBtn")?.addEventListener("click", closeModal);
modal?.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});

document.getElementById("genBarcodeBtn")?.addEventListener("click", () => {
  document.getElementById("accBarcode").value = `622104${Math.floor(100000 + Math.random() * 899999)}`;
});

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    name: document.getElementById("accName").value.trim(),
    barcode: document.getElementById("accBarcode").value.trim(),
    category: document.getElementById("accCategory").value,
    quantity: Number(document.getElementById("accQty").value),
    minAlert: Number(document.getElementById("accMinAlert").value),
    buyPrice: Number(buyEl.value),
    sellPrice: Number(sellEl.value)
  };

  try {
    if (editIdEl.value) {
      await store.updateAccessory(editIdEl.value, payload);
      toast("تم تحديث الإكسسوار في Firebase بنجاح", "success");
    } else {
      await store.addAccessory(payload);
      toast("تمت إضافة المنتج إلى مخزن الإكسسوارات بنجاح", "success");
    }
    closeModal();
  } catch (err) {
    toast(err.message || "تعذر حفظ المنتج", "error");
  }
});

function renderTable(state) {
  const q = searchEl.value.trim().toLowerCase();
  const list = state.accessories.filter((a) => {
    if (activeCategory !== "الكل" && a.category !== activeCategory) return false;
    if (q && !`${a.name} ${a.barcode} ${a.category}`.toLowerCase().includes(q)) return false;
    return true;
  });

  countLabel.textContent = `${list.length} صنف`;
  const totalCost = list.reduce((s, a) => s + (Number(a.buyPrice) || 0) * (Number(a.quantity) || 0), 0);
  valueLabel.textContent = `إجمالي تكلفة المخزون الظاهر: ${totalCost.toLocaleString()} ج.م`;

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="px-6 py-12 text-center text-on-surface-variant">
          <span class="material-symbols-outlined text-[36px] text-outline block mx-auto mb-2">headphones</span>
          <p class="font-label text-label-lg">لا توجد منتجات مطابقة في هذا القسم</p>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = list
    .map((a) => {
      const qty = Number(a.quantity || 0);
      const min = Number(a.minAlert || 5);
      const profit = (Number(a.sellPrice) || 0) - (Number(a.buyPrice) || 0);
      const qtyCls =
        qty === 0
          ? "bg-error-container text-on-error-container"
          : qty <= min
          ? "bg-warning-container text-on-warning-container"
          : "bg-success-container text-on-success-container";

      return `
        <tr class="hover:bg-surface">
          <td class="px-3 py-3.5"><span dir="ltr" class="font-mono text-mono-md text-primary tabular-nums">${escapeHtml(a.barcode)}</span></td>
          <td class="px-3 py-3.5"><span class="font-label text-label-md text-on-surface">${escapeHtml(a.name)}</span></td>
          <td class="px-3 py-3.5"><span class="font-label text-label-sm bg-surface-variant text-on-surface-variant px-2.5 py-0.5 rounded-full">${escapeHtml(a.category)}</span></td>
          <td class="px-3 py-3.5"><span class="font-label text-label-sm ${qtyCls} px-2.5 py-1 rounded-full tabular-nums">${qty} قطعة</span></td>
          <td class="px-3 py-3.5"><span class="font-mono text-mono-md text-on-surface-variant tabular-nums">${min}</span></td>
          <td class="px-3 py-3.5"><span class="font-body text-body-md text-on-surface-variant tabular-nums">${Number(a.buyPrice).toLocaleString()}</span></td>
          <td class="px-3 py-3.5"><span class="font-label text-label-md text-primary tabular-nums">${Number(a.sellPrice).toLocaleString()}</span></td>
          <td class="px-3 py-3.5"><span class="font-label text-label-md text-success tabular-nums">+${profit.toLocaleString()} ج.م</span></td>
          <td class="px-3 py-3.5">
            <div class="flex items-center gap-1">
              <button type="button" data-acc-print="${a.id}" title="طباعة باركود" class="w-8 h-8 rounded bg-surface-variant hover:bg-primary-container text-primary flex items-center justify-center"><span class="material-symbols-outlined text-[18px]">qr_code_2</span></button>
              <button type="button" data-acc-edit="${a.id}" title="تعديل" class="w-8 h-8 rounded bg-surface-variant hover:bg-primary-container text-primary flex items-center justify-center"><span class="material-symbols-outlined text-[18px]">edit</span></button>
              <button type="button" data-acc-del="${a.id}" title="حذف" class="w-8 h-8 rounded bg-error-container hover:opacity-80 text-on-error-container flex items-center justify-center"><span class="material-symbols-outlined text-[18px]">delete</span></button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll("[data-acc-print]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const a = store.state.accessories.find((x) => x.id === btn.dataset.accPrint);
      if (a) printSerialStickers([{ code: a.barcode, codeType: a.name, copies: 1 }], store.state.settings);
    });
  });

  tbody.querySelectorAll("[data-acc-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const a = store.state.accessories.find((x) => x.id === btn.dataset.accEdit);
      if (a) openModal(a);
    });
  });

  tbody.querySelectorAll("[data-acc-del]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const a = store.state.accessories.find((x) => x.id === btn.dataset.accDel);
      if (!a) return;
      if (confirm(`هل تريد حذف "${a.name}" من المخزن؟`)) {
        await store.deleteAccessory(a.id);
        toast("تم حذف الصنف من المخزن", "info");
      }
    });
  });
}

searchEl?.addEventListener("input", () => renderTable(store.state));
renderPills();

let handledQ = false;
store.subscribe((state) => {
  renderTable(state);
  if (!handledQ && state.ready) {
    handledQ = true;
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) {
      searchEl.value = q;
      renderTable(state);
    }
  }
});
