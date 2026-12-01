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
  a4PrinterName: "HP LaserJet Pro M404dn",
  cashierName: "أحمد محمود",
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

function getDemoSeedData() {
  const d0 = todayISO(0);
  const d1 = todayISO(-1);
  const d2 = todayISO(-2);
  const d3 = todayISO(-3);
  const d4 = todayISO(-4);
  const d5 = todayISO(-5);
  const d6 = todayISO(-6);
  const d34 = todayISO(-34);

  return {
    settings: { ...DEFAULT_SETTINGS, seededAt: new Date().toISOString() },
    iphones: [
      {
        id: "ip_354892104829104",
        brand: "iPhone",
        model: "iPhone 15 Pro Max",
        storage: "256GB",
        color: "Natural Titanium",
        imei: "354892104829104",
        serial: "F2LZN892Q19A",
        batteryHealth: 98,
        condition: "مستعمل ممتاز",
        defects: "",
        buyPrice: 53000,
        sellPrice: 58500,
        supplierName: "شركة النخبة للاستيراد",
        supplierId: "cnt_sup_1",
        entryDate: d3,
        status: "in_stock",
        soldInvoiceId: null,
        soldDate: null,
        soldPrice: null,
        customerName: null,
        history: [
          {
            date: `${d3} 11:20`,
            action: "شراء ودخول المخزن",
            details: "تم الشراء من شركة النخبة للاستيراد بحالة ممتازة (بطارية 98%)",
            price: 53000,
            actor: "أحمد محمود"
          }
        ],
        createdAt: `${d3}T11:20:00.000Z`
      },
      {
        id: "ip_359102847561209",
        brand: "iPhone",
        model: "iPhone 16 Pro Max",
        storage: "512GB",
        color: "Desert Titanium",
        imei: "359102847561209",
        serial: "G99X72KL810P",
        batteryHealth: 100,
        condition: "جديد متبرشم",
        defects: "",
        buyPrice: 71500,
        sellPrice: 77000,
        supplierName: "تريد لاين للتوزيع",
        supplierId: "cnt_sup_2",
        entryDate: d1,
        status: "in_stock",
        soldInvoiceId: null,
        soldDate: null,
        soldPrice: null,
        customerName: null,
        history: [
          {
            date: `${d1} 14:05`,
            action: "شراء ودخول المخزن",
            details: "جهاز جديد متبرشم وارد تريد لاين للتوزيع",
            price: 71500,
            actor: "أحمد محمود"
          }
        ],
        createdAt: `${d1}T14:05:00.000Z`
      },
      {
        id: "ip_358291047281903",
        brand: "iPhone",
        model: "iPhone 13",
        storage: "128GB",
        color: "Midnight",
        imei: "358291047281903",
        serial: "C39H41PQ772M",
        batteryHealth: 89,
        condition: "مستعمل جيد",
        defects: "خدش بسيط غير ملحوظ في الإطار السفلي",
        buyPrice: 23500,
        sellPrice: 26800,
        supplierName: "طارق حسني",
        supplierId: "cnt_sup_3",
        entryDate: d5,
        status: "in_stock",
        soldInvoiceId: null,
        soldDate: null,
        soldPrice: null,
        customerName: null,
        history: [
          {
            date: `${d5} 16:40`,
            action: "شراء عميل (Trade-in)",
            details: "تم فحص الجهاز واستلامه من العميل طارق حسني",
            price: 23500,
            actor: "مصطفى الشرنوبي"
          }
        ],
        createdAt: `${d5}T16:40:00.000Z`
      },
      {
        id: "ip_351120938475610",
        brand: "iPhone",
        model: "iPhone 12 Pro",
        storage: "128GB",
        color: "Pacific Blue",
        imei: "351120938475610",
        serial: "DN8F2910K8LM",
        batteryHealth: 86,
        condition: "مستعمل جيد",
        defects: "",
        buyPrice: 21000,
        sellPrice: 24500,
        supplierName: "شركة النخبة للاستيراد",
        supplierId: "cnt_sup_1",
        entryDate: d34,
        status: "in_stock",
        soldInvoiceId: null,
        soldDate: null,
        soldPrice: null,
        customerName: null,
        history: [
          {
            date: `${d34} 12:00`,
            action: "شراء ودخول المخزن",
            details: "دخول المخزن — بطارية 86%",
            price: 21000,
            actor: "مصطفى الشرنوبي"
          }
        ],
        createdAt: `${d34}T12:00:00.000Z`
      },
      {
        id: "ip_357749201938472",
        brand: "iPhone",
        model: "iPhone 14 Pro",
        storage: "256GB",
        color: "Deep Purple",
        imei: "357749201938472",
        serial: "K84M20PL91ZX",
        batteryHealth: 93,
        condition: "مستعمل ممتاز",
        defects: "",
        buyPrice: 38000,
        sellPrice: 43200,
        supplierName: "تريد لاين للتوزيع",
        supplierId: "cnt_sup_2",
        entryDate: d4,
        status: "in_stock",
        soldInvoiceId: null,
        soldDate: null,
        soldPrice: null,
        customerName: null,
        history: [
          {
            date: `${d4} 13:15`,
            action: "شراء ودخول المخزن",
            details: "جهاز وارد كسر زيرو بطارية 93%",
            price: 38000,
            actor: "أحمد محمود"
          }
        ],
        createdAt: `${d4}T13:15:00.000Z`
      },
      {
        id: "ip_356610293847511",
        brand: "iPhone",
        model: "iPhone 15 Pro",
        storage: "256GB",
        color: "Blue Titanium",
        imei: "356610293847511",
        serial: "M91Q88ZX12KP",
        batteryHealth: 97,
        condition: "مستعمل ممتاز",
        defects: "",
        buyPrice: 48500,
        sellPrice: 54000,
        supplierName: "شركة النخبة للاستيراد",
        supplierId: "cnt_sup_1",
        entryDate: d6,
        status: "sold",
        soldInvoiceId: "inv_seed_1",
        soldDate: d0,
        soldPrice: 54000,
        customerName: "كريم عبد الله محمد",
        history: [
          {
            date: `${d6} 10:30`,
            action: "شراء ودخول المخزن",
            details: "تم الاستلام من شركة النخبة للاستيراد",
            price: 48500,
            actor: "أحمد محمود"
          },
          {
            date: `${d4} 15:00`,
            action: "تعديل السعر",
            details: "تحديث سعر البيع المقترح إلى 54,000 ج.م",
            price: 54000,
            actor: "مصطفى الشرنوبي"
          },
          {
            date: `${d0} 10:15`,
            action: "تم البيع (فاتورة #INV-2026-0841)",
            details: "مباع للعميل كريم عبد الله محمد — نقدي",
            price: 54000,
            actor: "أحمد محمود"
          }
        ],
        createdAt: `${d6}T10:30:00.000Z`
      },
      {
        id: "ip_352291038471122",
        brand: "iPhone",
        model: "iPhone 13 Pro Max",
        storage: "256GB",
        color: "Sierra Blue",
        imei: "352291038471122",
        serial: "P72L19MN44XZ",
        batteryHealth: 91,
        condition: "مستعمل ممتاز",
        defects: "",
        buyPrice: 31000,
        sellPrice: 35500,
        supplierName: "طارق حسني",
        supplierId: "cnt_sup_3",
        entryDate: d5,
        status: "sold",
        soldInvoiceId: "inv_seed_2",
        soldDate: d1,
        soldPrice: 35500,
        customerName: "ياسر محمود السيد",
        history: [
          {
            date: `${d5} 12:00`,
            action: "شراء ودخول المخزن",
            details: "تم الشراء وفحص الجهاز بالكامل",
            price: 31000,
            actor: "أحمد محمود"
          },
          {
            date: `${d1} 19:20`,
            action: "تم البيع (فاتورة #INV-2026-0839)",
            details: "مباع للعميل ياسر محمود السيد — تحويل إنستاباي",
            price: 35500,
            actor: "أحمد محمود"
          }
        ],
        createdAt: `${d5}T12:00:00.000Z`
      }
    ],
    accessories: [
      {
        id: "acc_1",
        barcode: "622104928172",
        name: "شاحن آبل أصلي 20W USB-C",
        category: "شواحن",
        quantity: 3,
        minAlert: 10,
        buyPrice: 680,
        sellPrice: 950,
        createdAt: `${d6}T09:00:00.000Z`
      },
      {
        id: "acc_2",
        barcode: "622104928199",
        name: "جراب MagSafe سيليكون أصلي — أسود",
        category: "جرابات",
        quantity: 24,
        minAlert: 8,
        buyPrice: 400,
        sellPrice: 650,
        createdAt: `${d6}T09:00:00.000Z`
      },
      {
        id: "acc_3",
        barcode: "622104928205",
        name: "اسكرينة خصوصية iPhone 15 Pro Max",
        category: "اسكرينات حماية",
        quantity: 0,
        minAlert: 10,
        buyPrice: 120,
        sellPrice: 250,
        createdAt: `${d6}T09:00:00.000Z`
      },
      {
        id: "acc_4",
        barcode: "622104928218",
        name: "اسكرينة حماية زجاج مقوى 9H",
        category: "اسكرينات حماية",
        quantity: 42,
        minAlert: 15,
        buyPrice: 90,
        sellPrice: 250,
        createdAt: `${d5}T09:00:00.000Z`
      },
      {
        id: "acc_5",
        barcode: "622104928301",
        name: "كابل آبل أصلي USB-C إلى Lightning (1 متر)",
        category: "كابلات",
        quantity: 19,
        minAlert: 8,
        buyPrice: 420,
        sellPrice: 650,
        createdAt: `${d4}T09:00:00.000Z`
      },
      {
        id: "acc_6",
        barcode: "622104928410",
        name: "سماعة AirPods Pro 2 (USB-C) أصلية",
        category: "سماعات",
        quantity: 6,
        minAlert: 4,
        buyPrice: 10500,
        sellPrice: 12200,
        createdAt: `${d3}T09:00:00.000Z`
      },
      {
        id: "acc_7",
        barcode: "622104928515",
        name: "باور بانك Anker MagGo 10000mAh لاسلكي",
        category: "باور بانك",
        quantity: 9,
        minAlert: 5,
        buyPrice: 2100,
        sellPrice: 2750,
        createdAt: `${d2}T09:00:00.000Z`
      }
    ],
    contacts: [
      {
        id: "cnt_cus_1",
        type: "customer",
        name: "كريم عبد الله محمد",
        phone: "01029485712",
        totalVolume: 54950,
        totalPaid: 54950,
        totalDue: 0,
        transactions: [
          {
            id: "tx_1",
            date: d0,
            type: "فاتورة بيع #INV-2026-0841",
            description: "iPhone 15 Pro 256GB + شاحن آبل أصلي 20W",
            amount: 54950,
            paid: 54950,
            due: 0
          }
        ]
      },
      {
        id: "cnt_cus_2",
        type: "customer",
        name: "ياسر محمود السيد",
        phone: "01148291034",
        totalVolume: 36150,
        totalPaid: 32150,
        totalDue: 4000,
        transactions: [
          {
            id: "tx_2",
            date: d1,
            type: "فاتورة بيع #INV-2026-0839",
            description: "iPhone 13 Pro Max 256GB + جراب MagSafe",
            amount: 36150,
            paid: 32150,
            due: 4000
          }
        ]
      },
      {
        id: "cnt_cus_3",
        type: "customer",
        name: "عمر فاروق عبد الرحمن",
        phone: "01283910482",
        totalVolume: 14950,
        totalPaid: 14950,
        totalDue: 0,
        transactions: [
          {
            id: "tx_3",
            date: d2,
            type: "فاتورة بيع #INV-2026-0835",
            description: "AirPods Pro 2 + باور بانك Anker",
            amount: 14950,
            paid: 14950,
            due: 0
          }
        ]
      },
      {
        id: "cnt_sup_1",
        type: "supplier",
        name: "شركة النخبة للاستيراد",
        phone: "01001122334",
        totalVolume: 122500,
        totalPaid: 102500,
        totalDue: 20000,
        transactions: [
          {
            id: "tx_s1",
            date: d3,
            type: "توريد أجهزة آيفون",
            description: "iPhone 15 Pro Max + iPhone 15 Pro + iPhone 12 Pro",
            amount: 122500,
            paid: 102500,
            due: 20000
          }
        ]
      },
      {
        id: "cnt_sup_2",
        type: "supplier",
        name: "تريد لاين للتوزيع",
        phone: "01099887766",
        totalVolume: 109500,
        totalPaid: 109500,
        totalDue: 0,
        transactions: [
          {
            id: "tx_s2",
            date: d1,
            type: "توريد أجهزة جديدة",
            description: "iPhone 16 Pro Max 512GB + iPhone 14 Pro 256GB",
            amount: 109500,
            paid: 109500,
            due: 0
          }
        ]
      },
      {
        id: "cnt_sup_3",
        type: "supplier",
        name: "طارق حسني",
        phone: "01554321987",
        totalVolume: 54500,
        totalPaid: 54500,
        totalDue: 0,
        transactions: [
          {
            id: "tx_s3",
            date: d5,
            type: "شراء مستعمل (Trade-in)",
            description: "iPhone 13 + iPhone 13 Pro Max",
            amount: 54500,
            paid: 54500,
            due: 0
          }
        ]
      }
    ],
    invoices: [
      {
        id: "inv_seed_1",
        invoiceNumber: "INV-2026-0841",
        type: "sale",
        status: "completed",
        customerId: "cnt_cus_1",
        customerName: "كريم عبد الله محمد",
        customerPhone: "01029485712",
        items: [
          {
            kind: "iphone",
            refId: "ip_356610293847511",
            name: "iPhone 15 Pro 256GB — Blue Titanium",
            imei: "356610293847511",
            serial: "M91Q88ZX12KP",
            batteryHealth: 97,
            qty: 1,
            unitPrice: 54000,
            buyPrice: 48500,
            total: 54000
          },
          {
            kind: "accessory",
            refId: "acc_1",
            name: "شاحن آبل أصلي 20W USB-C",
            barcode: "622104928172",
            qty: 1,
            unitPrice: 950,
            buyPrice: 680,
            total: 950
          }
        ],
        subtotal: 54950,
        discount: 0,
        discountType: "fixed",
        total: 54950,
        profit: 5770,
        paymentMethod: "cash",
        paidAmount: 55000,
        remainingAmount: 50,
        dueAmount: 0,
        date: d0,
        createdAt: `${d0}T10:15:00.000Z`
      },
      {
        id: "inv_seed_2",
        invoiceNumber: "INV-2026-0839",
        type: "sale",
        status: "completed",
        customerId: "cnt_cus_2",
        customerName: "ياسر محمود السيد",
        customerPhone: "01148291034",
        items: [
          {
            kind: "iphone",
            refId: "ip_352291038471122",
            name: "iPhone 13 Pro Max 256GB — Sierra Blue",
            imei: "352291038471122",
            serial: "P72L19MN44XZ",
            batteryHealth: 91,
            qty: 1,
            unitPrice: 35500,
            buyPrice: 31000,
            total: 35500
          },
          {
            kind: "accessory",
            refId: "acc_2",
            name: "جراب MagSafe سيليكون أصلي — أسود",
            barcode: "622104928199",
            qty: 1,
            unitPrice: 650,
            buyPrice: 400,
            total: 650
          }
        ],
        subtotal: 36150,
        discount: 0,
        discountType: "fixed",
        total: 36150,
        profit: 4750,
        paymentMethod: "transfer",
        paidAmount: 32150,
        remainingAmount: 0,
        dueAmount: 4000,
        date: d1,
        createdAt: `${d1}T19:20:00.000Z`
      },
      {
        id: "inv_seed_3",
        invoiceNumber: "INV-2026-0835",
        type: "sale",
        status: "completed",
        customerId: "cnt_cus_3",
        customerName: "عمر فاروق عبد الرحمن",
        customerPhone: "01283910482",
        items: [
          {
            kind: "accessory",
            refId: "acc_6",
            name: "سماعة AirPods Pro 2 (USB-C) أصلية",
            barcode: "622104928410",
            qty: 1,
            unitPrice: 12200,
            buyPrice: 10500,
            total: 12200
          },
          {
            kind: "accessory",
            refId: "acc_7",
            name: "باور بانك Anker MagGo 10000mAh لاسلكي",
            barcode: "622104928515",
            qty: 1,
            unitPrice: 2750,
            buyPrice: 2100,
            total: 2750
          }
        ],
        subtotal: 14950,
        discount: 0,
        discountType: "fixed",
        total: 14950,
        profit: 2350,
        paymentMethod: "wallet",
        paidAmount: 14950,
        remainingAmount: 0,
        dueAmount: 0,
        date: d2,
        createdAt: `${d2}T17:10:00.000Z`
      },
      {
        id: "inv_seed_4",
        invoiceNumber: "INV-2026-0831",
        type: "sale",
        status: "completed",
        customerId: null,
        customerName: "عميل نقدي",
        customerPhone: "",
        items: [
          {
            kind: "accessory",
            refId: "acc_4",
            name: "اسكرينة حماية زجاج مقوى 9H",
            barcode: "622104928218",
            qty: 4,
            unitPrice: 250,
            buyPrice: 90,
            total: 1000
          },
          {
            kind: "accessory",
            refId: "acc_5",
            name: "كابل آبل أصلي USB-C إلى Lightning (1 متر)",
            barcode: "622104928301",
            qty: 2,
            unitPrice: 650,
            buyPrice: 420,
            total: 1300
          }
        ],
        subtotal: 2300,
        discount: 100,
        discountType: "fixed",
        total: 2200,
        profit: 1000,
        paymentMethod: "cash",
        paidAmount: 2200,
        remainingAmount: 0,
        dueAmount: 0,
        date: d4,
        createdAt: `${d4}T15:30:00.000Z`
      },
      {
        id: "inv_pur_1",
        invoiceNumber: "PUR-2026-0312",
        type: "purchase",
        status: "completed",
        customerId: "cnt_sup_2",
        customerName: "تريد لاين للتوزيع",
        customerPhone: "01099887766",
        items: [
          {
            kind: "iphone",
            refId: "ip_359102847561209",
            name: "iPhone 16 Pro Max 512GB — Desert Titanium",
            imei: "359102847561209",
            serial: "G99X72KL810P",
            batteryHealth: 100,
            qty: 1,
            unitPrice: 71500,
            buyPrice: 71500,
            total: 71500
          }
        ],
        subtotal: 71500,
        discount: 0,
        discountType: "fixed",
        total: 71500,
        profit: 0,
        paymentMethod: "transfer",
        paidAmount: 71500,
        remainingAmount: 0,
        dueAmount: 0,
        date: d1,
        createdAt: `${d1}T14:05:00.000Z`
      },
      {
        id: "inv_pur_2",
        invoiceNumber: "PUR-2026-0309",
        type: "purchase",
        status: "completed",
        customerId: "cnt_sup_1",
        customerName: "شركة النخبة للاستيراد",
        customerPhone: "01001122334",
        items: [
          {
            kind: "iphone",
            refId: "ip_354892104829104",
            name: "iPhone 15 Pro Max 256GB — Natural Titanium",
            imei: "354892104829104",
            serial: "F2LZN892Q19A",
            batteryHealth: 98,
            qty: 1,
            unitPrice: 53000,
            buyPrice: 53000,
            total: 53000
          }
        ],
        subtotal: 53000,
        discount: 0,
        discountType: "fixed",
        total: 53000,
        profit: 0,
        paymentMethod: "cash",
        paidAmount: 53000,
        remainingAmount: 0,
        dueAmount: 0,
        date: d3,
        createdAt: `${d3}T11:20:00.000Z`
      }
    ],
    serialQueue: [
      {
        id: "sq_1",
        code: "354892104829104",
        codeType: "IMEI",
        label: "iPhone 15 Pro Max 256GB",
        copies: 1,
        createdAt: `${d0}T09:00:00.000Z`
      },
      {
        id: "sq_2",
        code: "F2LZN892Q19A",
        codeType: "Serial",
        label: "iPhone 15 Pro Max 256GB",
        copies: 1,
        createdAt: `${d0}T09:01:00.000Z`
      }
    ]
  };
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
        if (!cur.v2Clean) {
          // Remove old v1 demo seed records if present & fix store name typo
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
            address: String(cur.address || DEFAULT_SETTINGS.address).replace(/الشربنوبي/g, "الشرنوبي"),
            v2Clean: true,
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
            this.state.settings = { ...DEFAULT_SETTINGS, ...data, storeName: fixedName };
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

  async seedDemoData(silent = false) {
    const seed = getDemoSeedData();
    // Apply locally immediately
    this.state.settings = seed.settings;
    this.state.iphones = seed.iphones;
    this.state.accessories = seed.accessories;
    this.state.invoices = seed.invoices;
    this.state.contacts = seed.contacts;
    this.state.serialQueue = seed.serialQueue;
    this._notify();

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, "settings", "store"), seed.settings);
      seed.iphones.forEach((item) => batch.set(doc(db, "iphones", item.id), item));
      seed.accessories.forEach((item) => batch.set(doc(db, "accessories", item.id), item));
      seed.contacts.forEach((item) => batch.set(doc(db, "contacts", item.id), item));
      seed.invoices.forEach((item) => batch.set(doc(db, "invoices", item.id), item));
      seed.serialQueue.forEach((item) => batch.set(doc(db, "serialQueue", item.id), item));
      await batch.commit();
      this.state.firebaseStatus = "connected";
      this._notify();
      return true;
    } catch (err) {
      if (!silent) throw err;
      console.warn("Seed to Firestore failed (using local cache):", err);
      return false;
    }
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
    const actor = this.state.settings.cashierName || "أحمد محمود";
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
    const actor = this.state.settings.cashierName || "أحمد محمود";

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
    const actor = this.state.settings.cashierName || "أحمد محمود";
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
