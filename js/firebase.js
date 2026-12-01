import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-analytics.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// Firebase Configuration provided for مصطفى الشرنوبي POS/ERP
const firebaseConfig = {
  apiKey: "AIzaSyAkWqNjnZqyQcjVhWPSOeM88fiAfia-jtk",
  authDomain: "ewewew-142de.firebaseapp.com",
  projectId: "ewewew-142de",
  storageBucket: "ewewew-142de.firebasestorage.app",
  messagingSenderId: "257486259132",
  appId: "1:257486259132:web:a12ea50cd0d5bfdc50e1b9",
  measurementId: "G-83ZEHLVXPH"
};

export const app = initializeApp(firebaseConfig);

let analytics = null;
try {
  analytics = getAnalytics(app);
} catch (err) {
  console.warn("Firebase Analytics skipped:", err?.message || err);
}
export { analytics };

export const db = getFirestore(app);

const CACHE_KEY = "sharnooby_pos_v2";
try {
  localStorage.removeItem("sharnooby_pos_cache_v1");
} catch (_) {}

export const DEFAULT_SETTINGS = {
  storeName: "مصطفى الشرنوبي",
  storeSubtitle: "للموبايلات والإكسسوارات",
  phone: "01009876543",
  address: "القاهرة — شارع عبد العزيز، مول الشرنوبي، الدور الأول",
  logoDataUrl: "",
  receiptFooter: "الضمان ساري لمدة 14 يوماً ضد عيوب الصناعة بشرط إحضار أصل الفاتورة وعدم وجود كسر أو سوء استخدام.",
  thermalPrinterName: "XP-80C Thermal Receipt (USB001)",
  autoPrintReceipt: true,
  receiptTemplate: "sale",
  labelPrinterName: "Xprinter XP-365B Barcode (USB002)",
  labelSize: "50x25",
  diagHeaderMode: "clean",
  a4PrinterName: "HP LaserJet Pro M404dn",
  cashierName: "مصطفى الشرنوبي",
  shiftName: "الوردية الصباحية"
};

const OLD_DEMO_IDS = {
  iphones: [
    "ip_354892104829104",
    "ip_359102847561209",
    "ip_358291047281903",
    "ip_351120938475610",
    "ip_357749201938472",
    "ip_356610293847511",
    "ip_352291038471122"
  ],
  accessories: ["acc_1", "acc_2", "acc_3", "acc_4", "acc_5", "acc_6", "acc_7"],
  contacts: ["cnt_cus_1", "cnt_cus_2", "cnt_cus_3", "cnt_sup_1", "cnt_sup_2", "cnt_sup_3"],
  invoices: ["inv_seed_1", "inv_seed_2", "inv_seed_3", "inv_seed_4", "inv_pur_1", "inv_pur_2"],
  serialQueue: ["sq_1", "sq_2"]
};

function todayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

class StoreState {
  constructor() {
    this.state = {
      iphones: [],
      accessories: [],
      invoices: [],
      contacts: [],
      serialQueue: [],
      settings: { ...DEFAULT_SETTINGS },
      firebaseStatus: "connecting", // connecting | connected | error
      firebaseError: null,
      ready: false
    };
    this.listeners = new Set();
    this._unsubs = [];
    this._initPromise = null;
    this._loadFromLocalCache();
  }

  _loadFromLocalCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.iphones) this.state.iphones = parsed.iphones;
        if (parsed.accessories) this.state.accessories = parsed.accessories;
        if (parsed.invoices) this.state.invoices = parsed.invoices;
        if (parsed.contacts) this.state.contacts = parsed.contacts;
        if (parsed.serialQueue) this.state.serialQueue = parsed.serialQueue;
        if (parsed.settings) this.state.settings = { ...DEFAULT_SETTINGS, ...parsed.settings };
      }
    } catch (e) {
      console.warn("Cache load failed:", e);
    }
  }

  _saveToLocalCache() {
    try {
      const payload = {
        iphones: this.state.iphones,
        accessories: this.state.accessories,
        invoices: this.state.invoices,
        contacts: this.state.contacts,
        serialQueue: this.state.serialQueue,
        settings: this.state.settings
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    } catch (e) {
      console.warn("Cache save failed:", e);
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  _notify() {
    this._saveToLocalCache();
    for (const fn of this.listeners) {
      try {
        fn(this.state);
      } catch (err) {
        console.error("Subscriber error:", err);
      }
    }
  }

  async init() {
    if (this._initPromise) return this._initPromise;
    this._initPromise = this._startSync();
    return this._initPromise;
  }

  async _startSync() {
    try {
      const settingsRef = doc(db, "settings", "store");
      const settingsSnap = await getDoc(settingsRef);

      if (!settingsSnap.exists()) {
        // Fresh clean start: zero invoices, zero devices, corrected store name
        await setDoc(settingsRef, {
          ...DEFAULT_SETTINGS,
          v2Clean: true,
          updatedAt: new Date().toISOString()
        });
      } else {
        const cur = settingsSnap.data() || {};
        if (!cur.v2Clean || !cur.v3CashierClean) {
          // Remove old v1 demo seed records if present & ensure all store/cashier names are "مصطفى الشرنوبي"
          const batch = writeBatch(db);
          if (cur.seededAt) {
            for (const [colName, ids] of Object.entries(OLD_DEMO_IDS)) {
              ids.forEach((id) => batch.delete(doc(db, colName, id)));
            }
          }
          batch.set(settingsRef, {
            ...DEFAULT_SETTINGS,
            ...cur,
            storeName: "مصطفى الشرنوبي",
            cashierName: "مصطفى الشرنوبي",
            address: String(cur.address || DEFAULT_SETTINGS.address).replace(/الشربنوبي/g, "الشرنوبي"),
            v2Clean: true,
            v3CashierClean: true,
            updatedAt: new Date().toISOString()
          });
          await batch.commit();
        }
      }

      this._attachListeners();
      this.state.firebaseStatus = "connected";
      this.state.firebaseError = null;
      this.state.ready = true;
      this._notify();
    } catch (err) {
      console.error("Firestore init error:", err);
      this.state.firebaseStatus = "error";
      this.state.firebaseError = err?.message || "تعذر الاتصال بقاعدة بيانات Firebase";
      this.state.ready = true;
      this._notify();
    }
  }

  _attachListeners() {
    this._unsubs.forEach((u) => u());
    this._unsubs = [];

    const onErr = (err) => {
      console.error("Firestore snapshot error:", err);
      this.state.firebaseStatus = "error";
      this.state.firebaseError = err?.message || "انقطع الاتصال بـ Firebase";
      this._notify();
    };

    this._unsubs.push(
      onSnapshot(
        doc(db, "settings", "store"),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            const fixedName = String(data.storeName || "").includes("الشربنوبي") || !data.storeName
              ? "مصطفى الشرنوبي"
              : data.storeName;
            const fixedCashier = !data.cashierName || String(data.cashierName).trim() === "أحمد محمود"
              ? "مصطفى الشرنوبي"
              : data.cashierName;
            this.state.settings = { ...DEFAULT_SETTINGS, ...data, storeName: fixedName, cashierName: fixedCashier };
          }
          this.state.firebaseStatus = "connected";
          this._notify();
        },
        onErr
      )
    );

    const listenCol = (colName, stateKey) => {
      const q = query(collection(db, colName));
      this._unsubs.push(
        onSnapshot(
          q,
          (snap) => {
            const list = [];
            snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
            list.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
            this.state[stateKey] = list;
            this.state.firebaseStatus = "connected";
            this._notify();
          },
          onErr
        )
      );
    };

    listenCol("iphones", "iphones");
    listenCol("accessories", "accessories");
    listenCol("invoices", "invoices");
    listenCol("contacts", "contacts");
    listenCol("serialQueue", "serialQueue");
  }

  // ---------- iPhones ----------
  validateUniqueIphone(imei, serial, excludeId = null) {
    const cleanImei = String(imei || "").trim();
    const cleanSerial = String(serial || "").trim().toUpperCase();

    if (!/^\d{15}$/.test(cleanImei)) {
      return { ok: false, message: "رقم الـ IMEI يجب أن يتكون من 15 رقماً بالضبط." };
    }
    if (!cleanSerial || cleanSerial.length < 6) {
      return { ok: false, message: "يرجى إدخال Serial Number صحيح." };
    }

    const dupImei = this.state.iphones.find(
      (p) => p.id !== excludeId && String(p.imei).trim() === cleanImei
    );
    if (dupImei) {
      return {
        ok: false,
        message: `تحذير: رقم الـ IMEI (${cleanImei}) مسجل مسبقاً في المخزن (${dupImei.model})!`
      };
    }

    const dupSerial = this.state.iphones.find(
      (p) => p.id !== excludeId && String(p.serial).trim().toUpperCase() === cleanSerial
    );
    if (dupSerial) {
      return {
        ok: false,
        message: `تحذير: الـ Serial Number (${cleanSerial}) مسجل مسبقاً (${dupSerial.model})!`
      };
    }

    return { ok: true, imei: cleanImei, serial: cleanSerial };
  }

  async addIphone(payload, { recordPurchaseInvoice = true } = {}) {
    const check = this.validateUniqueIphone(payload.imei, payload.serial);
    if (!check.ok) throw new Error(check.message);

    const nowISO = new Date().toISOString();
    const nowLabel = `${todayISO(0)} ${new Date().toTimeString().slice(0, 5)}`;
    const id = `ip_${check.imei}`;
    const actor = this.state.settings.cashierName || "مصطفى الشرنوبي";
    const buyPrice = Number(payload.buyPrice) || 0;
    const sellPrice = Number(payload.sellPrice) || 0;
    const entryDate = payload.entryDate || todayISO(0);
    const supplierName = String(payload.supplierName || "مورد مباشر").trim();

    const newDevice = {
      id,
      brand: "iPhone",
      model: payload.model,
      storage: payload.storage,
      color: payload.color || "أصلي",
      partNumber: String(payload.partNumber || "").trim().toUpperCase(),
      fmiStatus: payload.fmiStatus || "Off",
      iosVersion: String(payload.iosVersion || "18.2").trim(),
      simStatus: payload.simStatus || "Unlocked",
      workingStatus: payload.workingStatus || (String(payload.defects || "").trim() ? "Check Notes" : "100% Working Phone"),
      imei: check.imei,
      serial: check.serial,
      batteryHealth: Number(payload.batteryHealth) || 100,
      condition: payload.condition || "مستعمل ممتاز",
      defects: String(payload.defects || "").trim(),
      buyPrice,
      sellPrice,
      supplierName,
      supplierId: null,
      entryDate,
      status: "in_stock",
      soldInvoiceId: null,
      soldDate: null,
      soldPrice: null,
      customerName: null,
      history: [
        {
          date: nowLabel,
          action: "شراء ودخول المخزن",
          details: `تمت الإضافة من ${supplierName} — الحالة: ${payload.condition || "مستعمل ممتاز"} (بطارية ${payload.batteryHealth || 100}%)`,
          price: buyPrice,
          actor
        }
      ],
      createdAt: nowISO,
      updatedAt: nowISO
    };

    // Update state optimistically
    this.state.iphones = [newDevice, ...this.state.iphones.filter((x) => x.id !== id)];

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, "iphones", id), newDevice);

      if (recordPurchaseInvoice && buyPrice > 0) {
        const purNum = `PUR-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
        const invId = `inv_${Date.now()}`;
        const purchaseInv = {
          id: invId,
          invoiceNumber: purNum,
          type: "purchase",
          status: "completed",
          customerId: null,
          customerName: supplierName,
          customerPhone: payload.supplierPhone || "",
          items: [
            {
              kind: "iphone",
              refId: id,
              name: `${newDevice.model} ${newDevice.storage} — ${newDevice.color}`,
              imei: newDevice.imei,
              serial: newDevice.serial,
              batteryHealth: newDevice.batteryHealth,
              qty: 1,
              unitPrice: buyPrice,
              buyPrice,
              total: buyPrice
            }
          ],
          subtotal: buyPrice,
          discount: 0,
          discountType: "fixed",
          total: buyPrice,
          profit: 0,
          paymentMethod: "cash",
          paidAmount: buyPrice,
          remainingAmount: 0,
          dueAmount: 0,
          date: entryDate,
          createdAt: nowISO
        };
        batch.set(doc(db, "invoices", invId), purchaseInv);
        this.state.invoices = [purchaseInv, ...this.state.invoices];

        // Upsert supplier contact
        const existingSup = this.state.contacts.find(
          (c) => c.type === "supplier" && c.name === supplierName
        );
        if (existingSup) {
          const updatedSup = {
            ...existingSup,
            totalVolume: Number(existingSup.totalVolume || 0) + buyPrice,
            totalPaid: Number(existingSup.totalPaid || 0) + buyPrice,
            transactions: [
              {
                id: `tx_${Date.now()}`,
                date: entryDate,
                type: `شراء جهاز #${purNum}`,
                description: `${newDevice.model} ${newDevice.storage} (${newDevice.imei})`,
                amount: buyPrice,
                paid: buyPrice,
                due: 0
              },
              ...(existingSup.transactions || [])
            ],
            updatedAt: nowISO
          };
          batch.set(doc(db, "contacts", existingSup.id), updatedSup);
          this.state.contacts = this.state.contacts.map((c) =>
            c.id === existingSup.id ? updatedSup : c
          );
        } else {
          const supId = `cnt_sup_${Date.now()}`;
          const newSup = {
            id: supId,
            type: "supplier",
            name: supplierName,
            phone: payload.supplierPhone || "",
            totalVolume: buyPrice,
            totalPaid: buyPrice,
            totalDue: 0,
            transactions: [
              {
                id: `tx_${Date.now()}`,
                date: entryDate,
                type: `شراء جهاز #${purNum}`,
                description: `${newDevice.model} ${newDevice.storage} (${newDevice.imei})`,
                amount: buyPrice,
                paid: buyPrice,
                due: 0
              }
            ],
            createdAt: nowISO,
            updatedAt: nowISO
          };
          batch.set(doc(db, "contacts", supId), newSup);
          this.state.contacts = [newSup, ...this.state.contacts];
        }
      }

      await batch.commit();
    } catch (err) {
      console.warn("Firebase addIphone fallback to local:", err);
    }

    this._notify();
    return newDevice;
  }

  async updateIphone(id, updates) {
    const existing = this.state.iphones.find((p) => p.id === id);
    if (!existing) throw new Error("الجهاز غير موجود.");

    const imeiToCheck = updates.imei ?? existing.imei;
    const serialToCheck = updates.serial ?? existing.serial;
    const check = this.validateUniqueIphone(imeiToCheck, serialToCheck, id);
    if (!check.ok) throw new Error(check.message);

    const nowISO = new Date().toISOString();
    const nowLabel = `${todayISO(0)} ${new Date().toTimeString().slice(0, 5)}`;
    const actor = this.state.settings.cashierName || "مصطفى الشرنوبي";

    const changes = [];
    if (updates.sellPrice !== undefined && Number(updates.sellPrice) !== Number(existing.sellPrice)) {
      changes.push(`تعديل سعر البيع من ${Number(existing.sellPrice).toLocaleString()} إلى ${Number(updates.sellPrice).toLocaleString()} ج.م`);
    }
    if (updates.condition && updates.condition !== existing.condition) {
      changes.push(`تعديل الحالة إلى ${updates.condition}`);
    }
    if (updates.batteryHealth !== undefined && Number(updates.batteryHealth) !== Number(existing.batteryHealth)) {
      changes.push(`تحديث البطارية إلى ${updates.batteryHealth}%`);
    }

    const history = [...(existing.history || [])];
    if (changes.length > 0) {
      history.push({
        date: nowLabel,
        action: "تعديل بيانات الجهاز",
        details: changes.join(" · "),
        price: Number(updates.sellPrice ?? existing.sellPrice),
        actor
      });
    }

    const updated = {
      ...existing,
      ...updates,
      imei: check.imei,
      serial: check.serial,
      buyPrice: Number(updates.buyPrice ?? existing.buyPrice),
      sellPrice: Number(updates.sellPrice ?? existing.sellPrice),
      batteryHealth: Number(updates.batteryHealth ?? existing.batteryHealth),
      history,
      updatedAt: nowISO
    };

    this.state.iphones = this.state.iphones.map((p) => (p.id === id ? updated : p));
    this._notify();

    try {
      await setDoc(doc(db, "iphones", id), updated);
    } catch (err) {
      console.warn("Firebase updateIphone fallback to local:", err);
    }
    return updated;
  }

  async deleteIphone(id) {
    this.state.iphones = this.state.iphones.filter((p) => p.id !== id);
    this._notify();
    try {
      await deleteDoc(doc(db, "iphones", id));
    } catch (err) {
      console.warn("Firebase deleteIphone fallback to local:", err);
    }
  }

  // ---------- Accessories ----------
  async addAccessory(payload) {
    const cleanBarcode = String(payload.barcode || "").trim();
    if (!cleanBarcode) throw new Error("يرجى إدخال الباركود أو توليده تلقائياً.");
    const dup = this.state.accessories.find((a) => String(a.barcode).trim() === cleanBarcode);
    if (dup) throw new Error(`الباركود (${cleanBarcode}) مستخدم بالفعل للمنتج: ${dup.name}`);

    const nowISO = new Date().toISOString();
    const id = `acc_${Date.now()}`;
    const item = {
      id,
      barcode: cleanBarcode,
      name: String(payload.name || "").trim(),
      category: payload.category || "أخرى",
      quantity: Number(payload.quantity) || 0,
      minAlert: Number(payload.minAlert) || 5,
      buyPrice: Number(payload.buyPrice) || 0,
      sellPrice: Number(payload.sellPrice) || 0,
      createdAt: nowISO,
      updatedAt: nowISO
    };

    this.state.accessories = [item, ...this.state.accessories];
    this._notify();
    try {
      await setDoc(doc(db, "accessories", id), item);
    } catch (err) {
      console.warn("Firebase addAccessory fallback:", err);
    }
    return item;
  }

  async updateAccessory(id, updates) {
    const existing = this.state.accessories.find((a) => a.id === id);
    if (!existing) throw new Error("الصنف غير موجود.");
    const cleanBarcode = String(updates.barcode ?? existing.barcode).trim();
    const dup = this.state.accessories.find(
      (a) => a.id !== id && String(a.barcode).trim() === cleanBarcode
    );
    if (dup) throw new Error(`الباركود (${cleanBarcode}) مستخدم بالفعل للمنتج: ${dup.name}`);

    const updated = {
      ...existing,
      ...updates,
      barcode: cleanBarcode,
      quantity: Number(updates.quantity ?? existing.quantity),
      minAlert: Number(updates.minAlert ?? existing.minAlert),
      buyPrice: Number(updates.buyPrice ?? existing.buyPrice),
      sellPrice: Number(updates.sellPrice ?? existing.sellPrice),
      updatedAt: new Date().toISOString()
    };

    this.state.accessories = this.state.accessories.map((a) => (a.id === id ? updated : a));
    this._notify();
    try {
      await setDoc(doc(db, "accessories", id), updated);
    } catch (err) {
      console.warn("Firebase updateAccessory fallback:", err);
    }
    return updated;
  }

  async deleteAccessory(id) {
    this.state.accessories = this.state.accessories.filter((a) => a.id !== id);
    this._notify();
    try {
      await deleteDoc(doc(db, "accessories", id));
    } catch (err) {
      console.warn("Firebase deleteAccessory fallback:", err);
    }
  }

  // ---------- POS Checkout & Invoices ----------
  async completeSaleInvoice(payload) {
    const nowISO = new Date().toISOString();
    const dateStr = todayISO(0);
    const nowLabel = `${dateStr} ${new Date().toTimeString().slice(0, 5)}`;
    const actor = this.state.settings.cashierName || "مصطفى الشرنوبي";
    const invId = payload.id || `inv_${Date.now()}`;
    const invoiceNumber =
      payload.invoiceNumber || `INV-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;

    let totalCost = 0;
    for (const item of payload.items) {
      totalCost += (Number(item.buyPrice) || 0) * (Number(item.qty) || 1);
    }
    const finalTotal = Number(payload.total) || 0;
    const profit = Math.max(0, finalTotal - totalCost);
    const paidAmount = Number(payload.paidAmount) || 0;
    const dueAmount = Math.max(0, finalTotal - paidAmount);
    const remainingAmount = Math.max(0, paidAmount - finalTotal);

    const customerName = String(payload.customerName || "عميل نقدي").trim() || "عميل نقدي";
    const customerPhone = String(payload.customerPhone || "").trim();

    const invoiceDoc = {
      id: invId,
      invoiceNumber,
      type: "sale",
      status: "completed",
      customerId: payload.customerId || null,
      customerName,
      customerPhone,
      items: payload.items,
      subtotal: Number(payload.subtotal) || 0,
      discount: Number(payload.discount) || 0,
      discountType: payload.discountType || "fixed",
      total: finalTotal,
      profit,
      paymentMethod: payload.paymentMethod || "cash",
      paidAmount,
      remainingAmount,
      dueAmount,
      date: dateStr,
      createdAt: nowISO
    };

    const batch = writeBatch(db);
    batch.set(doc(db, "invoices", invId), invoiceDoc);

    // Update serialized iPhones & accessories
    const nextIphones = [...this.state.iphones];
    const nextAccessories = [...this.state.accessories];

    for (const item of payload.items) {
      if (item.kind === "iphone") {
        const idx = nextIphones.findIndex((p) => p.id === item.refId || p.imei === item.imei);
        if (idx !== -1) {
          const dev = nextIphones[idx];
          const updatedDev = {
            ...dev,
            status: "sold",
            soldInvoiceId: invId,
            soldDate: dateStr,
            soldPrice: Number(item.unitPrice),
            customerName,
            history: [
              ...(dev.history || []),
              {
                date: nowLabel,
                action: `تم البيع (فاتورة #${invoiceNumber})`,
                details: `مباع للعميل ${customerName} — ${payload.paymentMethod === "cash" ? "نقدي" : payload.paymentMethod === "transfer" ? "تحويل بنكي" : "محفظة إلكترونية"}`,
                price: Number(item.unitPrice),
                actor
              }
            ],
            updatedAt: nowISO
          };
          nextIphones[idx] = updatedDev;
          batch.set(doc(db, "iphones", updatedDev.id), updatedDev);
        }
      } else if (item.kind === "accessory") {
        const idx = nextAccessories.findIndex((a) => a.id === item.refId);
        if (idx !== -1) {
          const acc = nextAccessories[idx];
          const updatedAcc = {
            ...acc,
            quantity: Math.max(0, Number(acc.quantity || 0) - (Number(item.qty) || 1)),
            updatedAt: nowISO
          };
          nextAccessories[idx] = updatedAcc;
          batch.set(doc(db, "accessories", updatedAcc.id), updatedAcc);
        }
      }
    }

    // Update or create Customer record (if named customer or phone provided or dueAmount > 0)
    let nextContacts = [...this.state.contacts];
    if (customerName !== "عميل نقدي" || customerPhone || dueAmount > 0) {
      const existingCusIdx = nextContacts.findIndex(
        (c) =>
          c.type === "customer" &&
          ((customerPhone && c.phone === customerPhone) || c.name === customerName)
      );
      const summaryDesc = payload.items.map((i) => i.name).join(" + ");
      const txEntry = {
        id: `tx_${Date.now()}`,
        date: dateStr,
        type: `فاتورة بيع #${invoiceNumber}`,
        description: summaryDesc,
        amount: finalTotal,
        paid: Math.min(paidAmount, finalTotal),
        due: dueAmount
      };

      if (existingCusIdx !== -1) {
        const c = nextContacts[existingCusIdx];
        const updatedCus = {
          ...c,
          phone: customerPhone || c.phone,
          totalVolume: Number(c.totalVolume || 0) + finalTotal,
          totalPaid: Number(c.totalPaid || 0) + Math.min(paidAmount, finalTotal),
          totalDue: Number(c.totalDue || 0) + dueAmount,
          transactions: [txEntry, ...(c.transactions || [])],
          updatedAt: nowISO
        };
        nextContacts[existingCusIdx] = updatedCus;
        invoiceDoc.customerId = updatedCus.id;
        batch.set(doc(db, "contacts", updatedCus.id), updatedCus);
      } else {
        const newCusId = `cnt_cus_${Date.now()}`;
        const newCus = {
          id: newCusId,
          type: "customer",
          name: customerName,
          phone: customerPhone,
          totalVolume: finalTotal,
          totalPaid: Math.min(paidAmount, finalTotal),
          totalDue: dueAmount,
          transactions: [txEntry],
          createdAt: nowISO,
          updatedAt: nowISO
        };
        nextContacts = [newCus, ...nextContacts];
        invoiceDoc.customerId = newCusId;
        batch.set(doc(db, "contacts", newCusId), newCus);
      }
    }

    this.state.iphones = nextIphones;
    this.state.accessories = nextAccessories;
    this.state.contacts = nextContacts;
    this.state.invoices = [invoiceDoc, ...this.state.invoices.filter((i) => i.id !== invId)];
    this._notify();

    try {
      await batch.commit();
    } catch (err) {
      console.warn("Firebase completeSaleInvoice fallback:", err);
    }
    return invoiceDoc;
  }

  async holdInvoice(payload) {
    const nowISO = new Date().toISOString();
    const invId = payload.id || `held_${Date.now()}`;
    const invoiceNumber =
      payload.invoiceNumber || `HOLD-${String(Math.floor(100 + Math.random() * 900))}`;
    const held = {
      ...payload,
      id: invId,
      invoiceNumber,
      type: "sale",
      status: "held",
      date: todayISO(0),
      createdAt: nowISO
    };
    this.state.invoices = [held, ...this.state.invoices.filter((i) => i.id !== invId)];
    this._notify();
    try {
      await setDoc(doc(db, "invoices", invId), held);
    } catch (err) {
      console.warn("Firebase holdInvoice fallback:", err);
    }
    return held;
  }

  async deleteInvoice(id) {
    this.state.invoices = this.state.invoices.filter((i) => i.id !== id);
    this._notify();
    try {
      await deleteDoc(doc(db, "invoices", id));
    } catch (err) {
      console.warn("Firebase deleteInvoice fallback:", err);
    }
  }

  // ---------- Contacts (Customers & Suppliers) ----------
  async addContact(payload) {
    const nowISO = new Date().toISOString();
    const id = `cnt_${payload.type === "supplier" ? "sup" : "cus"}_${Date.now()}`;
    const contact = {
      id,
      type: payload.type || "customer",
      name: String(payload.name || "").trim(),
      phone: String(payload.phone || "").trim(),
      totalVolume: Number(payload.totalVolume) || 0,
      totalPaid: Number(payload.totalPaid) || 0,
      totalDue: Number(payload.totalDue) || 0,
      transactions: payload.transactions || [],
      createdAt: nowISO,
      updatedAt: nowISO
    };
    this.state.contacts = [contact, ...this.state.contacts];
    this._notify();
    try {
      await setDoc(doc(db, "contacts", id), contact);
    } catch (err) {
      console.warn("Firebase addContact fallback:", err);
    }
    return contact;
  }

  async recordContactPayment(contactId, amount, note = "سداد دفعة") {
    const c = this.state.contacts.find((x) => x.id === contactId);
    if (!c) throw new Error("العميل أو المورد غير موجود.");
    const payAmt = Number(amount) || 0;
    if (payAmt <= 0) throw new Error("يرجى إدخال مبلغ صحيح.");

    const nowISO = new Date().toISOString();
    const updated = {
      ...c,
      totalPaid: Number(c.totalPaid || 0) + payAmt,
      totalDue: Math.max(0, Number(c.totalDue || 0) - payAmt),
      transactions: [
        {
          id: `tx_pay_${Date.now()}`,
          date: todayISO(0),
          type: c.type === "supplier" ? "سداد لمورد" : "تحصيل دفعة نقدية",
          description: note,
          amount: 0,
          paid: payAmt,
          due: Math.max(0, Number(c.totalDue || 0) - payAmt)
        },
        ...(c.transactions || [])
      ],
      updatedAt: nowISO
    };

    this.state.contacts = this.state.contacts.map((x) => (x.id === contactId ? updated : x));
    this._notify();
    try {
      await setDoc(doc(db, "contacts", contactId), updated);
    } catch (err) {
      console.warn("Firebase recordContactPayment fallback:", err);
    }
    return updated;
  }

  // ---------- Serial Queue ----------
  async addToSerialQueue({ code, codeType = "IMEI", label = "", copies = 1 }) {
    const clean = String(code || "").trim();
    if (!clean) throw new Error("يرجى إدخال رقم السيريال أو الـ IMEI.");
    const item = {
      id: `sq_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      code: clean,
      codeType,
      label: String(label || "").trim(),
      copies: Math.max(1, Number(copies) || 1),
      createdAt: new Date().toISOString()
    };
    this.state.serialQueue = [item, ...this.state.serialQueue];
    this._notify();
    try {
      await setDoc(doc(db, "serialQueue", item.id), item);
    } catch (err) {
      console.warn("Firebase addToSerialQueue fallback:", err);
    }
    return item;
  }

  async updateSerialQueueItem(id, updates) {
    const item = this.state.serialQueue.find((q) => q.id === id);
    if (!item) return;
    const updated = { ...item, ...updates };
    this.state.serialQueue = this.state.serialQueue.map((q) => (q.id === id ? updated : q));
    this._notify();
    try {
      await setDoc(doc(db, "serialQueue", id), updated);
    } catch (err) {
      console.warn("Firebase updateSerialQueueItem fallback:", err);
    }
  }

  async removeSerialQueueItem(id) {
    this.state.serialQueue = this.state.serialQueue.filter((q) => q.id !== id);
    this._notify();
    try {
      await deleteDoc(doc(db, "serialQueue", id));
    } catch (err) {
      console.warn("Firebase removeSerialQueueItem fallback:", err);
    }
  }

  async clearSerialQueue() {
    const old = [...this.state.serialQueue];
    this.state.serialQueue = [];
    this._notify();
    try {
      const batch = writeBatch(db);
      old.forEach((q) => batch.delete(doc(db, "serialQueue", q.id)));
      await batch.commit();
    } catch (err) {
      console.warn("Firebase clearSerialQueue fallback:", err);
    }
  }

  // ---------- Settings & Reset ----------
  async saveSettings(updates) {
    const rawName = String(updates.storeName || this.state.settings.storeName || "مصطفى الشرنوبي").trim();
    const updated = {
      ...this.state.settings,
      ...updates,
      storeName: rawName.includes("الشربنوبي") ? "مصطفى الشرنوبي" : rawName,
      v2Clean: true,
      updatedAt: new Date().toISOString()
    };
    this.state.settings = updated;
    this._notify();
    try {
      await setDoc(doc(db, "settings", "store"), updated);
    } catch (err) {
      console.warn("Firebase saveSettings fallback:", err);
    }
    return updated;
  }

  async resetAllDataToZero() {
    const cols = ["iphones", "accessories", "invoices", "contacts", "serialQueue"];
    this.state.iphones = [];
    this.state.accessories = [];
    this.state.invoices = [];
    this.state.contacts = [];
    this.state.serialQueue = [];
    this._notify();

    try {
      const batch = writeBatch(db);
      for (const colName of cols) {
        const snap = await getDocs(collection(db, colName));
        snap.forEach((d) => batch.delete(doc(db, colName, d.id)));
      }
      await batch.commit();
      return true;
    } catch (err) {
      console.warn("Firebase resetAllDataToZero fallback:", err);
      throw err;
    }
  }

  // ---------- Global Code Lookup ----------
  findByScannedCode(rawCode) {
    const q = String(rawCode || "").trim();
    if (!q) return null;
    const qLower = q.toLowerCase();

    const iphone = this.state.iphones.find(
      (p) =>
        String(p.imei || "").trim().toLowerCase() === qLower ||
        String(p.serial || "").trim().toLowerCase() === qLower
    );
    if (iphone) return { kind: "iphone", item: iphone };

    const accessory = this.state.accessories.find(
      (a) => String(a.barcode || "").trim().toLowerCase() === qLower
    );
    if (accessory) return { kind: "accessory", item: accessory };

    return null;
  }

  exportAllDataJson() {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        store: this.state.settings,
        iphones: this.state.iphones,
        accessories: this.state.accessories,
        invoices: this.state.invoices,
        contacts: this.state.contacts,
        serialQueue: this.state.serialQueue
      },
      null,
      2
    );
  }
}

export const store = new StoreState();
store.init();
