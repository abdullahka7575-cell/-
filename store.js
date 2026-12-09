const STORAGE_KEY = 'ALREWAQ_STORE_V1';

const DEFAULT_MENU = [
  {
    "id": "box-alrewaq",
    "category": "بوكسات الجمعات",
    "name": "بوكس الرواق",
    "description": "30 ورق عنب - 10 ملفوف - 8 كبة - 6 منتو",
    "price": 58,
    "calories": 2080,
    "available": true
  },
  {
    "id": "box-family",
    "category": "بوكسات الجمعات",
    "name": "بوكس العائلة",
    "description": "14 ورق عنب - 14 ملفوف - 8 كبة - 5 منتو - 20 سمبوسة",
    "price": 59,
    "calories": 2760,
    "available": true
  },
  {
    "id": "box-lamma",
    "category": "بوكسات الجمعات",
    "name": "بوكس اللمة",
    "description": "30 ورق عنب - 10 ملفوف - 30 سمبوسة",
    "price": 67,
    "calories": 2800,
    "available": true
  },
  {
    "id": "box-jamaat",
    "category": "بوكسات الجمعات",
    "name": "بوكس الجمعات",
    "description": "30 ورق عنب - 10 ملفوف - 8 كبة - 15 سمبوسة",
    "price": 64,
    "calories": 2500,
    "available": true
  },
  {
    "id": "box-ennaby",
    "category": "بوكسات الجمعات",
    "name": "بوكس العنابي",
    "description": "10 ورق عنب - 10 ملفوف - 8 كبة - 8 سمبوسة - 5 منتو",
    "price": 45,
    "calories": 1820,
    "available": true
  },
  {
    "id": "wm-50",
    "category": "بوكسات ورق عنب وملفوف",
    "name": "بوكس ورق عنب وملفوف (50 قطعة)",
    "description": "تشكيلة ورق عنب وملفوف 50 قطعة",
    "price": 53,
    "calories": 1750,
    "available": true
  },
  {
    "id": "wm-60",
    "category": "بوكسات ورق عنب وملفوف",
    "name": "بوكس ورق عنب وملفوف (60 قطعة)",
    "description": "تشكيلة ورق عنب وملفوف 60 قطعة",
    "price": 63,
    "calories": 2100,
    "available": true
  },
  {
    "id": "wm-70",
    "category": "بوكسات ورق عنب وملفوف",
    "name": "بوكس ورق عنب وملفوف (70 قطعة)",
    "description": "تشكيلة ورق عنب وملفوف 70 قطعة",
    "price": 73,
    "calories": 2450,
    "available": true
  },
  {
    "id": "wm-80",
    "category": "بوكسات ورق عنب وملفوف",
    "name": "بوكس ورق عنب وملفوف (80 قطعة)",
    "description": "تشكيلة ورق عنب وملفوف 80 قطعة",
    "price": 83,
    "calories": 2800,
    "available": true
  },
  {
    "id": "wm-30",
    "category": "بوكسات ورق عنب وملفوف",
    "name": "بوكس ورق عنب وملفوف (30 قطعة)",
    "description": "تشكيلة ورق عنب وملفوف 30 قطعة",
    "price": 33,
    "calories": 800,
    "available": true
  },
  {
    "id": "wm-25",
    "category": "بوكسات ورق عنب وملفوف",
    "name": "بوكس ورق عنب وملفوف (25 قطعة)",
    "description": "تشكيلة ورق عنب وملفوف 25 قطعة",
    "price": 28,
    "calories": 650,
    "available": true
  },
  {
    "id": "wm-10",
    "category": "بوكسات ورق عنب وملفوف",
    "name": "بوكس ورق عنب وملفوف (10 قطع)",
    "description": "تشكيلة ورق عنب وملفوف 10 قطع",
    "price": 12,
    "calories": 260,
    "available": true
  },
  {
    "id": "samb-meat",
    "category": "السمبوسة",
    "name": "سمبوسة لحم (6 حبات)",
    "description": "6 حبات سمبوسة محشوة باللحم",
    "price": 5,
    "calories": 232,
    "available": true
  },
  {
    "id": "samb-chicken",
    "category": "السمبوسة",
    "name": "سمبوسة دجاج (6 حبات)",
    "description": "6 حبات سمبوسة محشوة بالدجاج",
    "price": 5,
    "calories": 261,
    "available": true
  },
  {
    "id": "samb-white-cheese",
    "category": "السمبوسة",
    "name": "سمبوسة جبنة بيضاء (6 حبات)",
    "description": "6 حبات سمبوسة محشوة بالجبنة البيضاء",
    "price": 5,
    "calories": 250,
    "available": true
  },
  {
    "id": "samb-cheddar",
    "category": "السمبوسة",
    "name": "سمبوسة جبنة شدر (6 حبات)",
    "description": "6 حبات سمبوسة محشوة بجبنة الشدر",
    "price": 5,
    "calories": 231,
    "available": true
  },
  {
    "id": "samb-liquid-cheese",
    "category": "السمبوسة",
    "name": "سمبوسة جبنة سائل (6 حبات)",
    "description": "6 حبات سمبوسة محشوة بالجبنة السائلة",
    "price": 5,
    "calories": 172,
    "available": true
  },
  {
    "id": "samb-12",
    "category": "السمبوسة",
    "name": "سمبوسة (12 حبة)",
    "description": "12 حبة سمبوسة مشكلة",
    "price": 10,
    "calories": 513,
    "available": true
  },
  {
    "id": "extra-grape",
    "category": "أصناف إضافية",
    "name": "فئة ورق عنب",
    "description": "صحن ورق عنب طازج",
    "price": 15,
    "calories": 210,
    "available": true
  },
  {
    "id": "extra-kubba",
    "category": "أصناف إضافية",
    "name": "كبة 4 حبات (لحم | دجاج)",
    "description": "4 حبات كبة متوفرة باللحم أو الدجاج",
    "price": 5,
    "calories": 200,
    "available": true
  },
  {
    "id": "extra-manto",
    "category": "أصناف إضافية",
    "name": "منتو 10 قطع",
    "description": "10 قطع منتو مطهو على البخار",
    "price": 10,
    "calories": 480,
    "available": true
  }
];

const DEFAULT_DISTRICTS = [
  {
    "id": "safa",
    "name": "الصفا",
    "code": "JDSAFA",
    "deliveryFee": 10,
    "minOrder": 10,
    "active": true
  },
  {
    "id": "marwah",
    "name": "المروة",
    "code": "JDMARW",
    "deliveryFee": 15,
    "minOrder": 15,
    "active": true
  },
  {
    "id": "rayyan",
    "name": "الريان",
    "code": "JDRAYY",
    "deliveryFee": 15,
    "minOrder": 20,
    "active": true
  },
  {
    "id": "samer",
    "name": "حي السامر",
    "code": "JDSAMR",
    "deliveryFee": 18,
    "minOrder": 25,
    "active": true
  },
  {
    "id": "abraq-al-rughamah",
    "name": "حي أبرق الرغامة",
    "code": "JDABRQ",
    "deliveryFee": 20,
    "minOrder": 30,
    "active": true
  },
  {
    "id": "faisaliyah",
    "name": "الفيصلية",
    "code": "JDFAIS",
    "deliveryFee": 15,
    "minOrder": 20,
    "active": true
  },
  {
    "id": "rawdah",
    "name": "الروضة",
    "code": "JDRAWD",
    "deliveryFee": 20,
    "minOrder": 30,
    "active": true
  },
  {
    "id": "salamah",
    "name": "السلامة",
    "code": "JDSALM",
    "deliveryFee": 18,
    "minOrder": 25,
    "active": true
  },
  {
    "id": "nahdah",
    "name": "النهضة",
    "code": "JDNAHD",
    "deliveryFee": 22,
    "minOrder": 35,
    "active": true
  },
  {
    "id": "hamra",
    "name": "الحمراء",
    "code": "JDHAMR",
    "deliveryFee": 22,
    "minOrder": 35,
    "active": true
  },
  {
    "id": "shati",
    "name": "الشاطئ",
    "code": "JDSHAT",
    "deliveryFee": 25,
    "minOrder": 40,
    "active": true
  },
  {
    "id": "aziziyah",
    "name": "العزيزية",
    "code": "JDAZIZ",
    "deliveryFee": 15,
    "minOrder": 20,
    "active": true
  },
  {
    "id": "rehab",
    "name": "الرحاب",
    "code": "JDREHB",
    "deliveryFee": 15,
    "minOrder": 20,
    "active": true
  },
  {
    "id": "bawadi",
    "name": "البوادي",
    "code": "JDBAWD",
    "deliveryFee": 18,
    "minOrder": 25,
    "active": true
  },
  {
    "id": "rabwah",
    "name": "الربوة",
    "code": "JDRABW",
    "deliveryFee": 15,
    "minOrder": 20,
    "active": true
  },
  {
    "id": "muhammadiyah",
    "name": "المحمدية",
    "code": "JDMUHM",
    "deliveryFee": 25,
    "minOrder": 40,
    "active": true
  },
  {
    "id": "naeem",
    "name": "النعيم",
    "code": "JDNAEM",
    "deliveryFee": 22,
    "minOrder": 35,
    "active": true
  },
  {
    "id": "basateen",
    "name": "البساتين",
    "code": "JDBSAT",
    "deliveryFee": 25,
    "minOrder": 40,
    "active": true
  },
  {
    "id": "university",
    "name": "الجامعة",
    "code": "JDJAME",
    "deliveryFee": 18,
    "minOrder": 25,
    "active": true
  },
  {
    "id": "thagr",
    "name": "الثغر",
    "code": "JDTHGR",
    "deliveryFee": 20,
    "minOrder": 30,
    "active": true
  },
  {
    "id": "kandarah",
    "name": "الكندرة",
    "code": "JDKAND",
    "deliveryFee": 22,
    "minOrder": 35,
    "active": true
  },
  {
    "id": "balad",
    "name": "البلد",
    "code": "JDBALD",
    "deliveryFee": 25,
    "minOrder": 40,
    "active": true
  },
  {
    "id": "qurayyah",
    "name": "القرينية",
    "code": "JDQURA",
    "deliveryFee": 25,
    "minOrder": 40,
    "active": true
  },
  {
    "id": "sanabel",
    "name": "السنابل",
    "code": "JDSANB",
    "deliveryFee": 25,
    "minOrder": 40,
    "active": true
  },
  {
    "id": "ajwad",
    "name": "الأجواد",
    "code": "JDAJWD",
    "deliveryFee": 18,
    "minOrder": 25,
    "active": true
  },
  {
    "id": "manar",
    "name": "المنار",
    "code": "JDMANA",
    "deliveryFee": 18,
    "minOrder": 25,
    "active": true
  },
  {
    "id": "qadisiyah",
    "name": "القادسية",
    "code": "JDQADS",
    "deliveryFee": 25,
    "minOrder": 40,
    "active": true
  },
  {
    "id": "mursalat",
    "name": "المرسلات",
    "code": "JDMURS",
    "deliveryFee": 22,
    "minOrder": 35,
    "active": true
  },
  {
    "id": "zahra",
    "name": "الزهراء",
    "code": "JDZAHR",
    "deliveryFee": 22,
    "minOrder": 35,
    "active": true
  },
  {
    "id": "marjan",
    "name": "المرجان",
    "code": "JDMARJ",
    "deliveryFee": 28,
    "minOrder": 45,
    "active": true
  }
];

const DEFAULT_ORDERS = [
  {
    id: "9267",
    time: "02:06 ص",
    customerName: "محمد",
    phone: "0565871686",
    orderType: "pickup",
    paymentMethod: "شبكة (مدى) عند الاستلام",
    nationalAddress: "",
    locationLink: "",
    districtName: "",
    deliveryFee: 0,
    subtotal: 99,
    total: 99,
    status: "delivered",
    items: [
      { name: "بوكس الرواق المشكل (كبير 60 قطعة) [حامض بالليمون والزيت]", price: 89, qty: 1 },
      { name: "كبة لحم مقلية (4 حبات)", price: 10, qty: 1 }
    ]
  },
  {
    id: "9268",
    time: "02:14 ص",
    customerName: "سارة العتيبي",
    phone: "0501234567",
    orderType: "delivery",
    paymentMethod: "تحويل بنكي / مدى",
    nationalAddress: "JEMB2274",
    locationLink: "https://maps.google.com/?q=21.5882,39.1844",
    districtName: "الصفا",
    deliveryFee: 10,
    subtotal: 68,
    total: 78,
    status: "new",
    items: [
      { name: "بوكس الرواق", price: 58, qty: 1 },
      { name: "منتو 10 قطع", price: 10, qty: 1 }
    ]
  }
];

function getDefaultState() {
  return {
    branch: {
      name: "فرع حي الصفا - جدة",
      addressDesc: "جدة، حي الصفا - شارع الذاكرين",
      phone: "0563040470",
      mapUrl: "https://maps.google.com/?q=21.5882,39.1844",
      isOpen: true,
      deliveryEnabled: true,
      pickupEnabled: true,
      etaText: "35 - 45 دقيقة",
      pinCode: "1234"
    },
    menu: DEFAULT_MENU,
    districts: DEFAULT_DISTRICTS,
    orders: DEFAULT_ORDERS,
    lastUpdated: new Date().toISOString()
  };
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = getDefaultState();
      saveStore(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    const base = getDefaultState();
    return {
      ...base,
      ...parsed,
      branch: { ...base.branch, ...(parsed.branch || {}) },
      menu: Array.isArray(parsed.menu) ? parsed.menu : base.menu,
      districts: Array.isArray(parsed.districts) ? parsed.districts : base.districts,
      orders: Array.isArray(parsed.orders) ? parsed.orders : base.orders
    };
  } catch (e) {
    return getDefaultState();
  }
}

function saveStore(state) {
  state.lastUpdated = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  window.dispatchEvent(new CustomEvent('alrewaq:updated', { detail: state }));
}

function normalizeText(str = "") {
  return String(str)
    .toLowerCase()
    .replace(/[أإآا]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/حي\s+/g, "")
    .trim();
}

function detectDistrictFromInputs(nationalAddress = "", locationLink = "", districts = []) {
  const activeDistricts = districts.filter(d => d.active !== false);
  const addrClean = String(nationalAddress || "").trim().toUpperCase();
  const linkClean = normalizeText(locationLink || "");

  for (const d of activeDistricts) {
    const code = String(d.code || "").trim().toUpperCase();
    if (code && addrClean.includes(code)) {
      return { matched: true, district: d, reason: "مطابقة رمز العنوان الوطني" };
    }
  }

  for (const d of activeDistricts) {
    const normName = normalizeText(d.name);
    if (normName && (linkClean.includes(normName) || normalizeText(addrClean).includes(normName))) {
      return { matched: true, district: d, reason: "مطابقة اسم الحي من الموقع" };
    }
  }

  const validNationalCode = /^[A-Z]{4}\d{4}$/.test(addrClean);
  const hasMapUrl = /(maps\.google|goo\.gl|maps\.app\.goo\.gl|waze\.com|apple\.com\/maps|lat=|q=)/i.test(String(locationLink || ""));

  if (validNationalCode || hasMapUrl) {
    const latMatch = String(locationLink || "").match(/(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)/);
    if (latMatch) {
      const lat = parseFloat(latMatch[1]);
      const lng = parseFloat(latMatch[2]);
      if (lat >= 21.56 && lat <= 21.62 && lng >= 39.15 && lng <= 39.21) {
        const safa = activeDistricts.find(d => d.id === "safa") || activeDistricts[0];
        if (safa) return { matched: true, district: safa, reason: "تحديد الموقع الجغرافي في نطاق الصفا" };
      }
      if (lat >= 21.60 && lat <= 21.66 && lng >= 39.14 && lng <= 39.21) {
        const marwah = activeDistricts.find(d => d.id === "marwah") || activeDistricts[0];
        if (marwah) return { matched: true, district: marwah, reason: "تحديد الموقع الجغرافي في نطاق المروة" };
      }
    }
    return {
      matched: false,
      district: null,
      reason: "يرجى تضمين اسم الحي أو إحداثيات الموقع لمطابقته مع قائمة الأحياء المعتمدة في لوحة التحكم."
    };
  }

  return {
    matched: false,
    district: null,
    reason: "أدخل العنوان الوطني (4 أحرف + 4 أرقام) ورابط الموقع (Google Maps) ثم اضغط تحقق من سعر التوصيل."
  };
}
