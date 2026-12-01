import { store } from "../firebase.js";
import { initLayout, toast } from "../layout.js";
import { escapeHtml } from "../print.js";

document.getElementById("fileNotice")?.remove();
initLayout("contacts");

let activeTab = "customer";
let activeDrawerContactId = null;

const tabCusBtn = document.getElementById("tabCustomers");
const tabSupBtn = document.getElementById("tabSuppliers");
const cusCountEl = document.getElementById("cusCount");
const supCountEl = document.getElementById("supCount");
const searchEl = document.getElementById("contactSearchInput");
const dueOnlyEl = document.getElementById("onlyDueFilter");
const tbody = document.getElementById("contactsTableBody");

const addModal = document.getElementById("addContactModal");
const addForm = document.getElementById("addContactForm");
const drawerBackdrop = document.getElementById("contactDrawerBackdrop");

function switchTab(t) {
  activeTab = t;
  if (t === "customer") {
    tabCusBtn.className = "px-5 py-2 rounded-full bg-primary text-on-primary font-label text-label-md";
    tabSupBtn.className = "px-5 py-2 rounded-full bg-surface-variant text-on-surface-variant font-label text-label-md";
  } else {
    tabSupBtn.className = "px-5 py-2 rounded-full bg-primary text-on-primary font-label text-label-md";
    tabCusBtn.className = "px-5 py-2 rounded-full bg-surface-variant text-on-surface-variant font-label text-label-md";
  }
  render(store.state);
}

tabCusBtn?.addEventListener("click", () => switchTab("customer"));
tabSupBtn?.addEventListener("click", () => switchTab("supplier"));

// Add Contact Modal
document.getElementById("openAddContactBtn")?.addEventListener("click", () => {
  addForm.reset();
  document.getElementById("cntType").value = activeTab;
  addModal.classList.remove("hidden");
});
const closeAdd = () => addModal.classList.add("hidden");
document.getElementById("closeAddContactBtn")?.addEventListener("click", closeAdd);
document.getElementById("cancelAddContactBtn")?.addEventListener("click", closeAdd);
addModal?.addEventListener("click", (e) => {
  if (e.target === addModal) closeAdd();
});

addForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const initialDue = Number(document.getElementById("cntInitialDue").value) || 0;
  const type = document.getElementById("cntType").value;
  try {
    await store.addContact({
      type,
      name: document.getElementById("cntName").value.trim(),
      phone: document.getElementById("cntPhone").value.trim(),
      totalVolume: initialDue,
      totalPaid: 0,
      totalDue: initialDue,
      transactions: initialDue > 0 ? [{ id: `tx_${Date.now()}`, date: new Date().toISOString().slice(0, 10), type: "رصيد افتتاحي", description: "رصيد آجل مبدئي", amount: initialDue, paid: 0, due: initialDue }] : []
    });
    toast("تم حفظ جهة الاتصال بنجاح", "success");
    closeAdd();
    switchTab(type);
  } catch (err) {
    toast(err.message || "تعذر الحفظ", "error");
  }
});

// Slide-Over Drawer
function openDrawer(contact) {
  activeDrawerContactId = contact.id;
  document.getElementById("drawerName").textContent = contact.name;
  document.getElementById("drawerPhone").textContent = contact.phone || "بدون هاتف";
  document.getElementById("drawerVol").textContent = `${Number(contact.totalVolume || 0).toLocaleString()} ج.م`;
  document.getElementById("drawerPaid").textContent = `${Number(contact.totalPaid || 0).toLocaleString()} ج.م`;
  document.getElementById("drawerDue").textContent = `${Number(contact.totalDue || 0).toLocaleString()} ج.م`;
  document.getElementById("payAmountInput").value = contact.totalDue > 0 ? contact.totalDue : "";

  const txList = document.getElementById("drawerTxList");
  const txs = contact.transactions || [];
  txList.innerHTML = txs.length
    ? txs
        .map(
          (tx) => `
        <div class="bg-surface border border-outline-variant rounded-lg p-3 flex flex-col gap-1">
          <div class="flex items-center justify-between gap-2">
            <span class="font-label text-label-md text-primary">${escapeHtml(tx.type)}</span>
            <span class="font-mono text-mono-md text-on-surface-variant">${escapeHtml(tx.date)}</span>
          </div>
          <p class="font-body text-body-md text-on-surface-variant">${escapeHtml(tx.description || "")}</p>
          <div class="flex items-center gap-3 text-label-sm font-label pt-1">
            ${tx.amount ? `<span class="text-primary">القيمة: ${Number(tx.amount).toLocaleString()} ج.م</span>` : ""}
            <span class="text-success">المدفوع: ${Number(tx.paid || 0).toLocaleString()} ج.م</span>
            ${tx.due > 0 ? `<span class="text-error">متبقي: ${Number(tx.due).toLocaleString()} ج.م</span>` : ""}
          </div>
        </div>
      `
        )
        .join("")
    : `<p class="text-center text-body-md text-on-surface-variant py-6">لا توجد معاملات مسجلة بعد.</p>`;

  drawerBackdrop.classList.remove("hidden");
}

function closeDrawer() {
  activeDrawerContactId = null;
  drawerBackdrop.classList.add("hidden");
}

document.getElementById("closeDrawerBtn")?.addEventListener("click", closeDrawer);
drawerBackdrop?.addEventListener("click", (e) => {
  if (e.target === drawerBackdrop) closeDrawer();
});

document.getElementById("drawerPayForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!activeDrawerContactId) return;
  const amount = Number(document.getElementById("payAmountInput").value) || 0;
  const note = document.getElementById("payNoteInput").value.trim() || "سداد دفعة";
  try {
    const updated = await store.recordContactPayment(activeDrawerContactId, amount, note);
    toast(`تم تسجيل دفعة بقيمة ${amount.toLocaleString()} ج.م بنجاح`, "success");
    openDrawer(updated);
  } catch (err) {
    toast(err.message || "تعذر تسجيل الدفعة", "error");
  }
});

function render(state) {
  const allCus = state.contacts.filter((c) => c.type === "customer");
  const allSup = state.contacts.filter((c) => c.type === "supplier");
  cusCountEl.textContent = allCus.length;
  supCountEl.textContent = allSup.length;

  const q = searchEl.value.trim().toLowerCase();
  const onlyDue = dueOnlyEl.checked;
  const list = state.contacts.filter((c) => {
    if (c.type !== activeTab) return false;
    if (onlyDue && Number(c.totalDue || 0) <= 0) return false;
    if (q && !`${c.name} ${c.phone}`.toLowerCase().includes(q)) return false;
    return true;
  });

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="px-6 py-12 text-center text-on-surface-variant">
          <span class="material-symbols-outlined text-[36px] text-outline block mx-auto mb-2">groups</span>
          <p class="font-label text-label-lg">لا توجد سجلات مطابقة</p>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = list
    .map((c) => {
      const due = Number(c.totalDue || 0);
      const dueBadge =
        due > 0
          ? `<span class="font-label text-label-sm bg-error-container text-on-error-container px-2.5 py-1 rounded-full tabular-nums">${due.toLocaleString()} ج.م</span>`
          : `<span class="font-label text-label-sm bg-success-container text-on-success-container px-2.5 py-1 rounded-full">خالص (0)</span>`;

      return `
        <tr class="hover:bg-surface">
          <td class="px-4 py-3.5 font-label text-label-lg text-primary">${escapeHtml(c.name)}</td>
          <td class="px-4 py-3.5 font-mono text-mono-md text-on-surface-variant" dir="ltr" style="text-align:right;">${escapeHtml(c.phone || "—")}</td>
          <td class="px-4 py-3.5 font-label text-label-md text-primary tabular-nums">${Number(c.totalVolume || 0).toLocaleString()} ج.م</td>
          <td class="px-4 py-3.5 font-label text-label-md text-success tabular-nums">${Number(c.totalPaid || 0).toLocaleString()} ج.م</td>
          <td class="px-4 py-3.5">${dueBadge}</td>
          <td class="px-4 py-3.5">
            <button type="button" data-open-drawer="${c.id}" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary hover:opacity-90 text-on-primary font-label text-label-sm">
              <span class="material-symbols-outlined text-[16px]">receipt_long</span>
              <span>السجل وتسجيل دفعة</span>
            </button>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll("[data-open-drawer]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const c = store.state.contacts.find((x) => x.id === btn.dataset.openDrawer);
      if (c) openDrawer(c);
    });
  });
}

searchEl?.addEventListener("input", () => render(store.state));
dueOnlyEl?.addEventListener("change", () => render(store.state));

let handledId = false;
store.subscribe((state) => {
  render(state);
  if (!handledId && state.ready) {
    handledId = true;
    const id = new URLSearchParams(window.location.search).get("id");
    if (id) {
      const c = state.contacts.find((x) => x.id === id);
      if (c) {
        switchTab(c.type);
        openDrawer(c);
      }
    }
  }
});
