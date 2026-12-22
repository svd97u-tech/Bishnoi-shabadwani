const DEG = Math.PI / 180;

export type CityId = string;

export type City = {
  id: CityId;
  name: string;
  state: string;
  lat: number;
  lon: number;
  timeZone?: string;
  isCustom?: boolean;
};

export const cities: City[] = [
  { id: "jaipur", name: "जयपुर", state: "राजस्थान", lat: 26.9124, lon: 75.7873 },
  { id: "mukam", name: "मुकाम (मुक्तिधाम)", state: "राजस्थान", lat: 27.5815, lon: 73.5048 },
  { id: "pipasar", name: "पीपासर", state: "राजस्थान", lat: 27.3267, lon: 73.9293 },
  { id: "samrathal", name: "समराथल धोरा", state: "राजस्थान", lat: 27.5892, lon: 73.5242 },
  { id: "bikaner", name: "बीकानेर", state: "राजस्थान", lat: 28.0229, lon: 73.3119 },
  { id: "jodhpur", name: "जोधपुर", state: "राजस्थान", lat: 26.2389, lon: 73.0243 },
  { id: "nagaur", name: "नागौर", state: "राजस्थान", lat: 27.202, lon: 73.734 },
  { id: "nokha", name: "नोखा", state: "राजस्थान", lat: 27.5608, lon: 73.4706 },
  { id: "phalodi", name: "फलोदी", state: "राजस्थान", lat: 27.131, lon: 72.3683 },
  { id: "jambha", name: "जाम्भा", state: "राजस्थान", lat: 27.4342, lon: 72.5236 },
  { id: "jalore", name: "जालौर", state: "राजस्थान", lat: 25.3455, lon: 72.6186 },
  { id: "barmer", name: "बाड़मेर", state: "राजस्थान", lat: 25.7521, lon: 71.3967 },
  { id: "jaisalmer", name: "जैसलमेर", state: "राजस्थान", lat: 26.9157, lon: 70.9083 },
  { id: "sriganganagar", name: "श्रीगंगानगर", state: "राजस्थान", lat: 29.9094, lon: 73.88 },
  { id: "hanumangarh", name: "हनुमानगढ़", state: "राजस्थान", lat: 29.5815, lon: 74.3294 },
  { id: "ajmer", name: "अजमेर", state: "राजस्थान", lat: 26.4499, lon: 74.6399 },
  { id: "udaipur", name: "उदयपुर", state: "राजस्थान", lat: 24.5854, lon: 73.7125 },
  { id: "kota", name: "कोटा", state: "राजस्थान", lat: 25.2138, lon: 75.8648 },
  { id: "hisar", name: "हिसार", state: "हरियाणा", lat: 29.1492, lon: 75.7217 },
  { id: "sirsa", name: "सिरसा", state: "हरियाणा", lat: 29.5321, lon: 75.0318 },
  { id: "fatehabad", name: "फतेहाबाद", state: "हरियाणा", lat: 29.5153, lon: 75.4556 },
  { id: "abohar", name: "अबोहर", state: "पंजाब", lat: 30.1469, lon: 74.1995 },
  { id: "delhi", name: "दिल्ली", state: "दिल्ली", lat: 28.6139, lon: 77.209 },
  { id: "dehradun", name: "देहरादून", state: "उत्तराखंड", lat: 30.3165, lon: 78.0322 },
  { id: "haridwar", name: "हरिद्वार", state: "उत्तराखंड", lat: 29.9457, lon: 78.1642 },
  { id: "lucknow", name: "लखनऊ", state: "उत्तर प्रदेश", lat: 26.8467, lon: 80.9462 },
  { id: "moradabad", name: "मुरादाबाद", state: "उत्तर प्रदेश", lat: 28.8386, lon: 78.7733 },
  { id: "bhopal", name: "भोपाल", state: "मध्य प्रदेश", lat: 23.2599, lon: 77.4126 },
  { id: "indore", name: "इंदौर", state: "मध्य प्रदेश", lat: 22.7196, lon: 75.8577 },
  { id: "ahmedabad", name: "अहमदाबाद", state: "गुजरात", lat: 23.0225, lon: 72.5714 },
  { id: "mumbai", name: "मुम्बई", state: "महाराष्ट्र", lat: 19.076, lon: 72.8777 },
];

export type ChoghaKey = "amrit" | "shubh" | "labh" | "char" | "rog" | "kaal" | "udveg";
export type ChoghaKind = "shubh" | "madhyam" | "tyajya";

export const choghaMeta: Record<ChoghaKey, { name: string; kind: ChoghaKind }> = {
  amrit: { name: "अमृत", kind: "shubh" },
  shubh: { name: "शुभ", kind: "shubh" },
  labh: { name: "लाभ", kind: "shubh" },
  char: { name: "चर", kind: "madhyam" },
  rog: { name: "रोग", kind: "tyajya" },
  kaal: { name: "काल", kind: "tyajya" },
  udveg: { name: "उद्वेग", kind: "tyajya" },
};

const DAY: Record<number, ChoghaKey[]> = {
  0: ["udveg", "char", "labh", "amrit", "kaal", "shubh", "rog", "udveg"],
  1: ["amrit", "kaal", "shubh", "rog", "udveg", "char", "labh", "amrit"],
  2: ["rog", "udveg", "char", "labh", "amrit", "kaal", "shubh", "rog"],
  3: ["labh", "amrit", "kaal", "shubh", "rog", "udveg", "char", "labh"],
  4: ["shubh", "rog", "udveg", "char", "labh", "amrit", "kaal", "shubh"],
  5: ["char", "labh", "amrit", "kaal", "shubh", "rog", "udveg", "char"],
  6: ["kaal", "shubh", "rog", "udveg", "char", "labh", "amrit", "kaal"],
};

const NIGHT: Record<number, ChoghaKey[]> = {
  0: ["shubh", "amrit", "char", "rog", "kaal", "labh", "udveg", "shubh"],
  1: ["char", "rog", "kaal", "labh", "udveg", "shubh", "amrit", "char"],
  2: ["kaal", "labh", "udveg", "shubh", "amrit", "char", "rog", "kaal"],
  3: ["udveg", "shubh", "amrit", "char", "rog", "kaal", "labh", "udveg"],
  4: ["amrit", "char", "rog", "kaal", "labh", "udveg", "shubh", "amrit"],
  5: ["rog", "kaal", "labh", "udveg", "shubh", "amrit", "char", "rog"],
  6: ["labh", "udveg", "shubh", "amrit", "char", "rog", "kaal", "labh"],
};

const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export const VAARS = [
  "रविवार",
  "सोमवार",
  "मंगलवार",
  "बुधवार",
  "गुरुवार",
  "शुक्रवार",
  "शनिवार",
] as const;

export const VAAR_SHORT = ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"] as const;

export const GREGORIAN_MONTHS_HI = [
  "जनवरी",
  "फ़रवरी",
  "मार्च",
  "अप्रैल",
  "मई",
  "जून",
  "जुलाई",
  "अगस्त",
  "सितम्बर",
  "अक्टूबर",
  "नवम्बर",
  "दिसम्बर",
] as const;

export const HINDU_MASAS = [
  "चैत्र",
  "वैशाख",
  "ज्येष्ठ",
  "आषाढ़",
  "श्रावण",
  "भाद्रपद",
  "आश्विन",
  "कार्तिक",
  "मार्गशीर्ष",
  "पौष",
  "माघ",
  "फाल्गुन",
] as const;

const TITHI_NAMES = [
  "प्रतिपदा",
  "द्वितीया",
  "तृतीया",
  "चतुर्थी",
  "पंचमी",
  "षष्ठी",
  "सप्तमी",
  "अष्टमी",
  "नवमी",
  "दशमी",
  "एकादशी",
  "द्वादशी",
  "त्रयोदशी",
  "चतुर्दशी",
  "पूर्णिमा",
  "प्रतिपदा",
  "द्वितीया",
  "तृतीया",
  "चतुर्थी",
  "पंचमी",
  "षष्ठी",
  "सप्तमी",
  "अष्टमी",
  "नवमी",
  "दशमी",
  "एकादशी",
  "द्वादशी",
  "त्रयोदशी",
  "चतुर्दशी",
  "अमावस्या",
] as const;

const TITHI_SHORT = [
  "१",
  "२",
  "३",
  "४",
  "५",
  "६",
  "७",
  "८",
  "९",
  "१०",
  "११",
  "१२",
  "१३",
  "१४",
  "पू.",
  "१",
  "२",
  "३",
  "४",
  "५",
  "६",
  "७",
  "८",
  "९",
  "१०",
  "११",
  "१२",
  "१३",
  "१४",
  "अमा.",
] as const;

const NAKSHATRAS = [
  "अश्विनी",
  "भरणी",
  "कृत्तिका",
  "रोहिणी",
  "मृगशिरा",
  "आर्द्रा",
  "पुनर्वसु",
  "पुष्य",
  "आश्लेषा",
  "मघा",
  "पूर्वाफाल्गुनी",
  "उत्तराफाल्गुनी",
  "हस्त",
  "चित्रा",
  "स्वाति",
  "विशाखा",
  "अनुराधा",
  "ज्येष्ठा",
  "मूल",
  "पूर्वाषाढ़ा",
  "उत्तराषाढ़ा",
  "श्रवण",
  "धनिष्ठा",
  "शतभिषा",
  "पूर्वभाद्रपद",
  "उत्तरभाद्रपद",
  "रेवती",
] as const;

const YOGAS = [
  "विष्कुम्भ",
  "प्रीति",
  "आयुष्मान",
  "सौभाग्य",
  "शोभन",
  "अतिगण्ड",
  "सुकर्मा",
  "धृति",
  "शूल",
  "गण्ड",
  "वृद्धि",
  "ध्रुव",
  "व्याघात",
  "हर्षण",
  "वज्र",
  "सिद्धि",
  "व्यतीपात",
  "वरीयान",
  "परिघ",
  "शिव",
  "सिद्ध",
  "साध्य",
  "शुभ",
  "शुक्ल",
  "ब्रह्म",
  "ऐन्द्र",
  "वैधृति",
] as const;

const MOVABLE_KARANAS = [
  "बव",
  "बालव",
  "कौलव",
  "तैतिल",
  "गर",
  "वणिज",
  "विष्टि (भद्रा)",
] as const;

const RASHIS = [
  "मेष",
  "वृषभ",
  "मिथुन",
  "कर्क",
  "सिंह",
  "कन्या",
  "तुला",
  "वृश्चिक",
  "धनु",
  "मकर",
  "कुम्भ",
  "मीन",
] as const;

// Weekday index -> Rahu Kaal 8th segment index (0..7)
const RAHU_INDEX = [7, 1, 6, 4, 5, 3, 2] as const;

export type IstParts = { y: number; m: number; d: number; weekday: number };

export function istParts(date: Date): IstParts {
  const key = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const [y, m, d] = key.split("-").map(Number);
  const wd = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
  }).format(date);
  const weekday = WEEK.indexOf(wd as (typeof WEEK)[number]);
  return { y: y ?? 2026, m: (m ?? 1) - 1, d: d ?? 1, weekday: weekday < 0 ? 0 : weekday };
}

export function istDateKey(date: Date): string {
  const p = istParts(date);
  return `${p.y}-${String(p.m + 1).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

export function istMidnight(date: Date): Date {
  return new Date(`${istDateKey(date)}T00:00:00+05:30`);
}

export function dateFromIstYmd(y: number, m: number, d: number, hour = 12, minute = 0): Date {
  const mm = String(m + 1).padStart(2, "0");
  const dd = String(d).padStart(2, "0");
  const hh = String(hour).padStart(2, "0");
  const mi = String(minute).padStart(2, "0");
  return new Date(`${y}-${mm}-${dd}T${hh}:${mi}:00+05:30`);
}

function dayOfYear(y: number, m: number, d: number): number {
  const start = Date.UTC(y, 0, 0);
  const cur = Date.UTC(y, m, d);
  return Math.round((cur - start) / 86400000);
}

function dateAtUT(y: number, m: number, d: number, utHours: number): Date {
  const base = Date.UTC(y, m, d);
  return new Date(base + utHours * 3600000);
}

/** Sunrise/sunset UT hours. Meeus-style approximation, accurate to a few minutes. */
function sunUT(y: number, m: number, d: number, lat: number, lon: number, rise: boolean): number {
  const rad = DEG;
  const n = dayOfYear(y, m, d);
  const lngHour = lon / 15;
  const t = n + ((rise ? 6 : 18) - lngHour) / 24;
  const M = 0.9856 * t - 3.289;
  let L = M + 1.916 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 282.634;
  L = (L + 360) % 360;
  let RA = Math.atan(0.91764 * Math.tan(L * rad)) / rad;
  RA = (RA + 360) % 360;
  const Lq = Math.floor(L / 90) * 90;
  const RAq = Math.floor(RA / 90) * 90;
  RA = (RA + (Lq - RAq)) / 15;
  const sinDec = 0.39782 * Math.sin(L * rad);
  const cosDec = Math.cos(Math.asin(sinDec));
  const zenith = 90.833 * rad;
  const cosH =
    (Math.cos(zenith) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad));
  const clamped = Math.min(1, Math.max(-1, cosH));
  let H = Math.acos(clamped) / rad;
  if (rise) H = 360 - H;
  H /= 15;
  let UT = H + RA - 0.06571 * t - 6.622 - lngHour;
  UT = ((UT % 24) + 24) % 24;
  return UT;
}

export function sunInstant(parts: IstParts, lat: number, lon: number, rise: boolean): Date {
  return dateAtUT(parts.y, parts.m, parts.d, sunUT(parts.y, parts.m, parts.d, lat, lon, rise));
}

export function addIstDays(parts: IstParts, days: number): IstParts {
  const noon = new Date(Date.UTC(parts.y, parts.m, parts.d, 6, 30) + days * 86400000);
  return istParts(noon);
}

function norm360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function toJD(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

function sunTropicalLon(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * DEG;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M) +
    0.000289 * Math.sin(3 * M);
  return norm360(L0 + C);
}

function moonTropicalLon(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;

  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000;
  const D = (297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000) * DEG;
  const M = (357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000) * DEG;
  const Mp = (134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000) * DEG;
  const F = (93.272095 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000) * DEG;

  const sigmaL =
    6.288774 * Math.sin(Mp) +
    1.274027 * Math.sin(2 * D - Mp) +
    0.658314 * Math.sin(2 * D) +
    0.213618 * Math.sin(2 * Mp) -
    0.185116 * Math.sin(M) -
    0.114332 * Math.sin(2 * F) +
    0.058793 * Math.sin(2 * D - 2 * Mp) +
    0.057066 * Math.sin(2 * D - M - Mp) +
    0.053322 * Math.sin(2 * D + Mp) +
    0.045758 * Math.sin(2 * D - M) -
    0.040923 * Math.sin(M - Mp) -
    0.03472 * Math.sin(D) -
    0.030383 * Math.sin(M + Mp) +
    0.015327 * Math.sin(2 * D - 2 * F) -
    0.012528 * Math.sin(Mp + 2 * F) +
    0.01098 * Math.sin(Mp - 2 * F) +
    0.010675 * Math.sin(4 * D - Mp) +
    0.010034 * Math.sin(3 * Mp) +
    0.008548 * Math.sin(4 * D - 2 * Mp) -
    0.007888 * Math.sin(2 * D + M - Mp) -
    0.006766 * Math.sin(2 * D + M) -
    0.005163 * Math.sin(D - Mp) +
    0.004987 * Math.sin(D + M) +
    0.004036 * Math.sin(2 * D - M + Mp);

  return norm360(Lp + sigmaL);
}

function lahiriAyanamsa(jd: number): number {
  return 23.85709 + ((jd - 2451545.0) / 365.25) * (50.290966 / 3600);
}

function siderealSunLon(date: Date): number {
  const jd = toJD(date);
  return norm360(sunTropicalLon(jd) - lahiriAyanamsa(jd));
}

function siderealMoonLon(date: Date): number {
  const jd = toJD(date);
  return norm360(moonTropicalLon(jd) - lahiriAyanamsa(jd));
}

function tithiAngle(date: Date): number {
  const jd = toJD(date);
  return norm360(moonTropicalLon(jd) - sunTropicalLon(jd));
}

/** Binary search within [from, from + maxHours] for when `fn(d)` crosses `targetDeg`. */
function findTransitionAfter(
  from: Date,
  maxHours: number,
  fn: (d: Date) => number,
  stepDeg: number,
): Date | null {
  const baseVal = fn(from);
  const idx = Math.floor(baseVal / stepDeg);
  const target = (idx + 1) * stepDeg;

  const progress = (d: Date) => {
    const v = fn(d);
    let diff = v - baseVal;
    if (diff < -180) diff += 360;
    return baseVal + diff;
  };

  let lo = from.getTime();
  let hi = lo + maxHours * 3600000;
  if (progress(new Date(hi)) < target) return null;

  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (progress(new Date(mid)) >= target) hi = mid;
    else lo = mid;
  }
  return new Date(hi);
}

function findTransitionBefore(
  from: Date,
  maxHours: number,
  fn: (d: Date) => number,
  stepDeg: number,
): Date | null {
  const baseVal = fn(from);
  const idx = Math.floor(baseVal / stepDeg);
  const target = idx * stepDeg;

  const progress = (d: Date) => {
    const v = fn(d);
    let diff = v - baseVal;
    if (diff > 180) diff -= 360;
    return baseVal + diff;
  };

  let hi = from.getTime();
  let lo = hi - maxHours * 3600000;
  if (progress(new Date(lo)) >= target) return null;

  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (progress(new Date(mid)) < target) lo = mid;
    else hi = mid;
  }
  return new Date(hi);
}

function karanaName(deltaDeg: number): string {
  const halfIndex = Math.floor(deltaDeg / 6);
  if (halfIndex === 0) return "किन्स्तुघ्न";
  if (halfIndex === 57) return "शकुनि";
  if (halfIndex === 58) return "चतुष्पाद";
  if (halfIndex === 59) return "नाग";
  return MOVABLE_KARANAS[(halfIndex - 1) % 7] ?? "बव";
}

function purnimantaMasa(
  instant: Date,
  tithiNumber: number,
): { name: string; index: number; isAdhik: boolean } {
  const jd = toJD(instant);
  let k = Math.floor((jd - 2451550.09766) / 29.530588861);
  while (newMoon(k).getTime() > instant.getTime()) k--;
  while (newMoon(k + 1).getTime() <= instant.getTime()) k++;

  const nmStart = newMoon(k);
  const nmEnd = newMoon(k + 1);
  const rashiStart = Math.floor(siderealSunLon(nmStart) / 30);
  const rashiEnd = Math.floor(siderealSunLon(nmEnd) / 30);
  const amantaIndex = (rashiStart + 1) % 12;
  const isAdhik = rashiStart === rashiEnd;

  // In Purnimanta, Krishna Paksha (tithi 16..30) belongs to the next lunar month,
  // unless the current or next month is Adhik (both retain the base Masa name appropriately).
  if (tithiNumber <= 15) {
    const name = `${isAdhik ? "अधिक " : ""}${HINDU_MASAS[amantaIndex]}`;
    return { name, index: amantaIndex, isAdhik };
  }

  const nmAfter = newMoon(k + 2);
  const rashiAfter = Math.floor(siderealSunLon(nmAfter) / 30);
  const nextIsAdhik = rashiEnd === rashiAfter;
  const purnimantaIndex = isAdhik ? amantaIndex : (amantaIndex + 1) % 12;
  const prefix = isAdhik || nextIsAdhik ? "अधिक " : "";
  return {
    name: `${prefix}${HINDU_MASAS[purnimantaIndex]}`,
    index: purnimantaIndex,
    isAdhik: isAdhik || nextIsAdhik,
  };
}

function detectFestival(
  masaIndex: number,
  isAdhik: boolean,
  tithiNumber: number,
  sunLon: number,
  prevSunLon: number,
): string | null {
  if (!isAdhik) {
    // Major Hindu & Bishnoi festivals (Purnimanta Masa indices: 0=Chaitra .. 11=Phalguna)
    if (masaIndex === 0 && tithiNumber === 1) return "हिन्दू नववर्ष · चैत्र नवरात्रि";
    if (masaIndex === 0 && tithiNumber === 9) return "रामनवमी";
    if (masaIndex === 0 && tithiNumber === 15) return "हनुमान जयंती";
    if (masaIndex === 1 && tithiNumber === 3) return "अक्षय तृतीया";
    if (masaIndex === 1 && tithiNumber === 15) return "बुद्ध पूर्णिमा";
    if (masaIndex === 3 && tithiNumber === 11) return "देवशयनी एकादशी";
    if (masaIndex === 3 && tithiNumber === 15) return "गुरु पूर्णिमा";
    if (masaIndex === 4 && tithiNumber === 15) return "रक्षाबंधन";
    if (masaIndex === 5 && tithiNumber === 23) return "कृष्ण जन्माष्टमी · पीपासर";
    if (masaIndex === 5 && tithiNumber === 4) return "गणेश चतुर्थी";
    if (masaIndex === 5 && tithiNumber === 10) return "खेजड़ली बलिदान दिवस";
    if (masaIndex === 6 && tithiNumber === 1) return "शारदीय नवरात्रि";
    if (masaIndex === 6 && tithiNumber === 10) return "विजयादशमी (दशहरा)";
    if (masaIndex === 7 && tithiNumber === 19) return "करवा चौथ";
    if (masaIndex === 7 && tithiNumber === 23) return "समराथल स्थापना दिवस";
    if (masaIndex === 7 && tithiNumber === 28) return "धनतेरस";
    if (masaIndex === 7 && tithiNumber === 30) return "दीपावली · कार्तिक अमावस्या";
    if (masaIndex === 7 && tithiNumber === 1) return "गोवर्धन पूजा";
    if (masaIndex === 7 && tithiNumber === 11) return "देवउठनी एकादशी";
    if (masaIndex === 7 && tithiNumber === 15) return "कार्तिक पूर्णिमा · गुरु नानक जयंती";
    if (masaIndex === 10 && tithiNumber === 5) return "वसंत पंचमी";
    if (masaIndex === 10 && tithiNumber === 30) return "माघ अमावस्या · मुकाम मेला";
    if (masaIndex === 11 && tithiNumber === 29) return "महाशिवरात्रि";
    if (masaIndex === 11 && tithiNumber === 15) return "होलिका दहन";
    if (masaIndex === 11 && tithiNumber === 16) return "धुलंडी (होली)";
  }

  // Makar Sankranti (Sun enters Makara 270 deg)
  if (prevSunLon < 270 && sunLon >= 270) return "मकर संक्रांति";

  if (tithiNumber === 30) return "अमावस्या व्रत";
  if (tithiNumber === 15) return "पूर्णिमा";
  if (tithiNumber === 11 || tithiNumber === 26) return "एकादशी व्रत";
  if (tithiNumber === 13 || tithiNumber === 28) return "प्रदोष व्रत";
  if (tithiNumber === 19) return "संकष्टी चतुर्थी";
  return null;
}

function detectGovtHoliday(
  parts: IstParts,
  masaIndex: number,
  isAdhik: boolean,
  tithiNumber: number,
  sunLon: number,
  prevSunLon: number,
): string | null {
  const m = parts.m + 1; // 1..12
  const d = parts.d;
  // Fixed National & Major Indian Government Holidays
  if (m === 1 && d === 26) return "गणतंत्र दिवस (सरकारी अवकाश)";
  if (m === 4 && d === 14) return "अम्बेडकर जयंती (सरकारी अवकाश)";
  if (m === 5 && d === 1) return "मजदूर दिवस (अवकाश)";
  if (m === 8 && d === 15) return "स्वतंत्रता दिवस (सरकारी अवकाश)";
  if (m === 10 && d === 2) return "गांधी जयंती (सरकारी अवकाश)";
  if (m === 12 && d === 25) return "क्रिसमस (सरकारी अवकाश)";

  // Solar / Lunar Gazetted Holidays
  if (prevSunLon < 270 && sunLon >= 270) return "मकर संक्रांति (अवकाश)";
  if (!isAdhik) {
    if (masaIndex === 0 && tithiNumber === 9) return "रामनवमी (सरकारी अवकाश)";
    if (masaIndex === 0 && tithiNumber === 13) return "महावीर जयंती (सरकारी अवकाश)";
    if (masaIndex === 1 && tithiNumber === 15) return "बुद्ध पूर्णिमा (सरकारी अवकाश)";
    if (masaIndex === 4 && tithiNumber === 15) return "रक्षाबंधन (अवकाश)";
    if (masaIndex === 5 && tithiNumber === 23) return "कृष्ण जन्माष्टमी (सरकारी अवकाश)";
    if (masaIndex === 6 && tithiNumber === 10) return "दशहरा / विजयादशमी (सरकारी अवकाश)";
    if (masaIndex === 7 && tithiNumber === 30) return "दीपावली (सरकारी अवकाश)";
    if (masaIndex === 7 && tithiNumber === 15) return "गुरु नानक जयंती (सरकारी अवकाश)";
    if (masaIndex === 11 && tithiNumber === 29) return "महाशिवरात्रि (सरकारी अवकाश)";
    if (masaIndex === 11 && tithiNumber === 16) return "धुलंडी / होली (सरकारी अवकाश)";
  }
  return null;
}

export type HinduDayInfo = {
  dateKey: string;
  sunrise: Date;
  sunset: Date;
  vaar: string;
  weekday: number;
  tithiNumber: number;
  tithiName: string;
  tithiShort: string;
  tithiInPaksha: number;
  paksha: "शुक्ल पक्ष" | "कृष्ण पक्ष";
  pakshaShort: "शु." | "कृ.";
  tithiStart: Date | null;
  tithiEnd: Date | null;
  nakshatra: string;
  nakshatraEnd: Date | null;
  yoga: string;
  karana: string;
  rashiMoon: string;
  rashiSun: string;
  masa: string;
  masaIndex: number;
  isAdhik: boolean;
  vikramSamvat: number;
  shakaSamvat: number;
  rahuKaal: { start: Date; end: Date };
  abhijitMuhurat: { start: Date; end: Date } | null;
  specialTag: string | null;
  govtHoliday: string | null;
  isVichhudo: boolean;
  vichhudoWindow: { start: Date | null; end: Date | null } | null;
};

export function vichhudoStatusAt(date: Date): {
  active: boolean;
  start: Date | null;
  end: Date | null;
} {
  const lon = siderealMoonLon(date);
  const active = Math.floor(lon / 30) % 12 === 7;
  if (!active) return { active: false, start: null, end: null };
  return {
    active: true,
    start: findTransitionBefore(date, 72, siderealMoonLon, 30),
    end: findTransitionAfter(date, 72, siderealMoonLon, 30),
  };
}

export function hinduDayInfo(date: Date, city: City = cities[0]): HinduDayInfo {
  const parts = istParts(date);
  const sunrise = sunInstant(parts, city.lat, city.lon, true);
  const sunset = sunInstant(parts, city.lat, city.lon, false);
  const yestParts = addIstDays(parts, -1);
  const yestSunrise = sunInstant(yestParts, city.lat, city.lon, true);

  // Udaya Tithi / Panchang evaluated at Sunrise of the civil day
  const delta = tithiAngle(sunrise);
  const tithiIndex = Math.floor(delta / 12) % 30;
  const tithiNumber = tithiIndex + 1;
  const paksha: "शुक्ल पक्ष" | "कृष्ण पक्ष" = tithiNumber <= 15 ? "शुक्ल पक्ष" : "कृष्ण पक्ष";
  const pakshaShort: "शु." | "कृ." = tithiNumber <= 15 ? "शु." : "कृ.";
  const tithiInPaksha = tithiNumber <= 15 ? tithiNumber : tithiNumber - 15;

  const moonSid = siderealMoonLon(sunrise);
  const sunSid = siderealSunLon(sunrise);
  const prevSunSid = siderealSunLon(yestSunrise);
  const yogaSum = norm360(moonSid + sunSid);

  const nakIdx = Math.floor(moonSid / (360 / 27)) % 27;
  const yogaIdx = Math.floor(yogaSum / (360 / 27)) % 27;
  const moonRashiIdx = Math.floor(moonSid / 30) % 12;
  const sunRashiIdx = Math.floor(sunSid / 30) % 12;

  const masaInfo = purnimantaMasa(sunrise, tithiNumber);
  const samvat = vikramYearForMasa(parts, masaInfo.index, tithiNumber);
  const shaka = samvat - 135;

  const daySpan = sunset.getTime() - sunrise.getTime();
  const rahuSeg = RAHU_INDEX[parts.weekday] ?? 7;
  const rahuKaal = {
    start: new Date(sunrise.getTime() + (daySpan * rahuSeg) / 8),
    end: new Date(sunrise.getTime() + (daySpan * (rahuSeg + 1)) / 8),
  };

  const solarNoon = sunrise.getTime() + daySpan / 2;
  const abhijitMuhurat =
    parts.weekday === 3
      ? null
      : {
          start: new Date(solarNoon - 24 * 60000),
          end: new Date(solarNoon + 24 * 60000),
        };

  const vichhudoSample =
    moonRashiIdx === 7
      ? sunrise
      : Math.floor(siderealMoonLon(sunset) / 30) % 12 === 7
        ? sunset
        : (() => {
            const late = new Date(istMidnight(sunrise).getTime() + 22.5 * 3600000);
            return Math.floor(siderealMoonLon(late) / 30) % 12 === 7 ? late : null;
          })();
  const isVichhudo = vichhudoSample !== null;
  const vichhudoWindow = vichhudoSample
    ? {
        start: findTransitionBefore(vichhudoSample, 72, siderealMoonLon, 30),
        end: findTransitionAfter(vichhudoSample, 72, siderealMoonLon, 30),
      }
    : null;

  return {
    dateKey: istDateKey(sunrise),
    sunrise,
    sunset,
    vaar: VAARS[parts.weekday] ?? VAARS[0],
    weekday: parts.weekday,
    tithiNumber,
    tithiName: TITHI_NAMES[tithiIndex] ?? "प्रतिपदा",
    tithiShort: TITHI_SHORT[tithiIndex] ?? "१",
    tithiInPaksha,
    paksha,
    pakshaShort,
    tithiStart: findTransitionBefore(sunrise, 32, tithiAngle, 12),
    tithiEnd: findTransitionAfter(sunrise, 32, tithiAngle, 12),
    nakshatra: NAKSHATRAS[nakIdx] ?? NAKSHATRAS[0],
    nakshatraEnd: findTransitionAfter(sunrise, 32, siderealMoonLon, 360 / 27),
    yoga: YOGAS[yogaIdx] ?? YOGAS[0],
    karana: karanaName(delta),
    rashiMoon: RASHIS[moonRashiIdx] ?? RASHIS[0],
    rashiSun: RASHIS[sunRashiIdx] ?? RASHIS[0],
    masa: masaInfo.name,
    masaIndex: masaInfo.index,
    isAdhik: masaInfo.isAdhik,
    vikramSamvat: samvat,
    shakaSamvat: shaka,
    rahuKaal,
    abhijitMuhurat,
    specialTag: detectFestival(masaInfo.index, masaInfo.isAdhik, tithiNumber, sunSid, prevSunSid),
    govtHoliday: detectGovtHoliday(parts, masaInfo.index, masaInfo.isAdhik, tithiNumber, sunSid, prevSunSid),
    isVichhudo,
    vichhudoWindow,
  };
}

function vikramYearForMasa(parts: IstParts, masaIndex: number, tithiNumber: number): number {
  // Vikram Samvat increments on Chaitra Shukla Pratipada (masaIndex === 0, tithi 1..15).
  // Chaitra Krishna Paksha (tithi 16..30) and Pausha/Magha/Phalguna in Jan-Apr belong to year + 56.
  if (parts.m <= 3 && (masaIndex >= 9 || (masaIndex === 0 && tithiNumber > 15))) {
    return parts.y + 56;
  }
  return parts.y + 57;
}

export type CalendarCell = {
  day: number;
  dateKey: string;
  date: Date;
  info: HinduDayInfo;
  isToday: boolean;
  isAmavasya: boolean;
  isPurnima: boolean;
  isEkadashi: boolean;
  isFestival: boolean;
  isHoliday: boolean;
  isVichhudo: boolean;
};

export type VichhudoPeriod = {
  key: string;
  start: Date;
  end: Date;
  startDateKey: string;
  endDateKey: string;
  isActiveToday: boolean;
  daysUntilStart: number;
};

export type HinduMonthCalendar = {
  year: number;
  month: number;
  monthTitle: string;
  hinduSpan: string;
  firstWeekday: number;
  cells: CalendarCell[];
  events: CalendarCell[];
  vichhudoPeriods: VichhudoPeriod[];
};

export function hinduMonthCalendar(
  year: number,
  month: number,
  city: City = cities[0],
  today: Date = new Date(),
): HinduMonthCalendar {
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const todayKey = istDateKey(today);
  const firstDate = dateFromIstYmd(year, month, 1, 12, 0);
  const firstWeekday = istParts(firstDate).weekday;

  const cells: CalendarCell[] = [];
  const vichhudoMap = new Map<string, VichhudoPeriod>();
  const todayMidMs = istMidnight(today).getTime();

  for (let day = 1; day <= daysInMonth; day++) {
    const d = dateFromIstYmd(year, month, day, 12, 0);
    const info = hinduDayInfo(d, city);
    const isAmavasya = info.tithiNumber === 30;
    const isPurnima = info.tithiNumber === 15;
    const isEkadashi = info.tithiNumber === 11 || info.tithiNumber === 26;
    const isHoliday = info.govtHoliday !== null;
    const isFestival = info.specialTag !== null || isHoliday;
    const isVichhudo = info.isVichhudo;

    if (info.vichhudoWindow?.start && info.vichhudoWindow?.end) {
      const startKey = istDateKey(info.vichhudoWindow.start);
      if (!vichhudoMap.has(startKey)) {
        const nowMs = today.getTime();
        const sMs = info.vichhudoWindow.start.getTime();
        const eMs = info.vichhudoWindow.end.getTime();
        const sMid = istMidnight(info.vichhudoWindow.start).getTime();
        vichhudoMap.set(startKey, {
          key: startKey,
          start: info.vichhudoWindow.start,
          end: info.vichhudoWindow.end,
          startDateKey: startKey,
          endDateKey: istDateKey(info.vichhudoWindow.end),
          isActiveToday: nowMs >= sMs && nowMs <= eMs,
          daysUntilStart: Math.round((sMid - todayMidMs) / 86400000),
        });
      }
    }

    cells.push({
      day,
      dateKey: info.dateKey,
      date: d,
      info,
      isToday: info.dateKey === todayKey,
      isAmavasya,
      isPurnima,
      isEkadashi,
      isFestival,
      isHoliday,
      isVichhudo,
    });
  }

  const firstInfo = cells[0]?.info;
  const lastInfo = cells[cells.length - 1]?.info;
  let hinduSpan = "";
  if (firstInfo && lastInfo) {
    const samvatText =
      firstInfo.vikramSamvat === lastInfo.vikramSamvat
        ? `वि.सं. ${firstInfo.vikramSamvat}`
        : `वि.सं. ${firstInfo.vikramSamvat}–${lastInfo.vikramSamvat}`;
    const masaText =
      firstInfo.masa === lastInfo.masa
        ? firstInfo.masa
        : `${firstInfo.masa} – ${lastInfo.masa}`;
    hinduSpan = `${masaText} · ${samvatText}`;
  }

  return {
    year,
    month,
    monthTitle: `${GREGORIAN_MONTHS_HI[month] ?? ""} ${year}`,
    hinduSpan,
    firstWeekday,
    cells,
    events: cells.filter((c) => c.isFestival),
    vichhudoPeriods: Array.from(vichhudoMap.values()),
  };
}

export type Slot = {
  name: string;
  kind: ChoghaKind;
  phase: "दिन" | "रात";
  start: Date;
  end: Date;
};

function buildSlots(start: Date, end: Date, keys: ChoghaKey[], phase: "दिन" | "रात"): Slot[] {
  const span = end.getTime() - start.getTime();
  return keys.map((key, i) => ({
    ...choghaMeta[key],
    phase,
    start: new Date(start.getTime() + (span * i) / 8),
    end: new Date(start.getTime() + (span * (i + 1)) / 8),
  }));
}

export function choghadiya(now: Date, city: City): { slots: Slot[]; current: Slot | null } {
  const today = istParts(now);
  const yest = addIstDays(today, -1);
  const tom = addIstDays(today, 1);
  const rise = sunInstant(today, city.lat, city.lon, true);
  const set = sunInstant(today, city.lat, city.lon, false);
  const riseNext = sunInstant(tom, city.lat, city.lon, true);
  const setPrev = sunInstant(yest, city.lat, city.lon, false);
  const daySlots = buildSlots(rise, set, DAY[today.weekday] ?? DAY[0], "दिन");
  const nightBefore = buildSlots(setPrev, rise, NIGHT[yest.weekday] ?? NIGHT[0], "रात");
  const nightAfter = buildSlots(set, riseNext, NIGHT[today.weekday] ?? NIGHT[0], "रात");
  const slots = [...nightBefore, ...daySlots, ...nightAfter];
  const t = now.getTime();
  const current = slots.find((s) => t >= s.start.getTime() && t < s.end.getTime()) ?? null;
  return { slots, current };
}

export function choghadiyaForCivilDay(
  date: Date,
  city: City,
): { daySlots: Slot[]; nightSlots: Slot[]; sunrise: Date; sunset: Date } {
  const day = istParts(date);
  const tom = addIstDays(day, 1);
  const rise = sunInstant(day, city.lat, city.lon, true);
  const set = sunInstant(day, city.lat, city.lon, false);
  const riseNext = sunInstant(tom, city.lat, city.lon, true);
  return {
    sunrise: rise,
    sunset: set,
    daySlots: buildSlots(rise, set, DAY[day.weekday] ?? DAY[0], "दिन"),
    nightSlots: buildSlots(set, riseNext, NIGHT[day.weekday] ?? NIGHT[0], "रात"),
  };
}

export function newMoon(k: number): Date {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  let jde =
    2451550.09766 +
    29.530588861 * k +
    0.00015437 * T2 -
    0.00000015 * T3 +
    0.00000000073 * T4;
  const M = (2.5534 + 29.1053567 * k) * DEG;
  const Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T2) * DEG;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T2) * DEG;
  const Om = (124.7746 - 1.56375588 * k) * DEG;
  jde +=
    -0.4072 * Math.sin(Mp) +
    0.17241 * Math.sin(M) +
    0.01608 * Math.sin(2 * Mp) +
    0.01039 * Math.sin(2 * F) +
    0.00739 * Math.sin(Mp - M) -
    0.00514 * Math.sin(Mp + M) +
    0.00208 * Math.sin(2 * M) -
    0.00111 * Math.sin(Mp - 2 * F) -
    0.00057 * Math.sin(Mp + 2 * F) +
    0.00056 * Math.sin(2 * Mp + M) -
    0.00042 * Math.sin(3 * Mp) +
    0.00042 * Math.sin(M + 2 * F) +
    0.00038 * Math.sin(M - 2 * F) -
    0.00024 * Math.sin(2 * Mp - M) -
    0.00017 * Math.sin(Om);
  return new Date((jde - 2440587.5) * 86400000);
}

export type Amavasya = {
  at: Date;
  vratDate: Date;
  start: Date | null;
  days: number;
  nearMukam: boolean;
  masa: string;
};

function resolveAmavasyaVratDate(start: Date | null, at: Date): Date {
  const refCity = cities[0];
  if (start) {
    const startMid = istMidnight(start);
    const endMid = istMidnight(at);
    const spanDays = Math.max(0, Math.min(3, Math.round((endMid.getTime() - startMid.getTime()) / 86400000)));
    for (let d = 0; d <= spanDays; d++) {
      const candDate = new Date(startMid.getTime() + d * 86400000 + 6 * 3600000);
      const parts = istParts(candDate);
      const sunrise = sunInstant(parts, refCity.lat, refCity.lon, true);
      if (sunrise.getTime() >= start.getTime() && sunrise.getTime() <= at.getTime()) {
        return sunrise;
      }
    }
    const midTime = (start.getTime() + at.getTime()) / 2;
    return new Date(midTime);
  }
  return at;
}

function buildAmavasyaEntry(k: number, today0: number): Amavasya {
  const at = newMoon(k);
  const p = istParts(at);
  const nearMukam = (p.m === 0 && p.d >= 15) || (p.m === 1 && p.d <= 20);
  const start = findTransitionBefore(new Date(at.getTime() - 60000), 34, tithiAngle, 12);
  const vratDate = resolveAmavasyaVratDate(start, at);
  const days = Math.round((istMidnight(vratDate).getTime() - today0) / 86400000);
  const masa = purnimantaMasa(at, 30).name;
  return { at, vratDate, start, days, nearMukam, masa };
}

export function upcomingAmavasya(now: Date, count = 8): Amavasya[] {
  const today0 = istMidnight(now).getTime();
  const jd = now.getTime() / 86400000 + 2440587.5;
  let k = Math.floor((jd - 2451550.09766) / 29.530588861) - 2;
  const out: Amavasya[] = [];
  for (let i = 0; i < 24 && out.length < count; i++, k++) {
    const entry = buildAmavasyaEntry(k, today0);
    if (entry.days < 0) continue;
    out.push(entry);
  }
  return out;
}

export function recentAndUpcomingAmavasya(
  now: Date,
  pastCount = 2,
  futureCount = 6,
): Amavasya[] {
  const today0 = istMidnight(now).getTime();
  const jd = now.getTime() / 86400000 + 2440587.5;
  const kCenter = Math.floor((jd - 2451550.09766) / 29.530588861);
  const past: Amavasya[] = [];
  const future: Amavasya[] = [];
  for (let offset = -6; offset <= 12; offset++) {
    const entry = buildAmavasyaEntry(kCenter + offset, today0);
    if (entry.days < 0) past.push(entry);
    else future.push(entry);
  }
  return [...past.slice(-pastCount), ...future.slice(0, futureCount)];
}

export function amavasyaForDate(date: Date, now: Date): Amavasya {
  const today0 = istMidnight(now).getTime();
  const jd = date.getTime() / 86400000 + 2440587.5;
  const kCenter = Math.round((jd - 2451550.09766) / 29.530588861);
  let best = buildAmavasyaEntry(kCenter, today0);
  let bestDiff = Math.abs(best.at.getTime() - date.getTime());
  for (const delta of [-1, 1]) {
    const cand = buildAmavasyaEntry(kCenter + delta, today0);
    const diff = Math.abs(cand.at.getTime() - date.getTime());
    if (diff < bestDiff) {
      best = cand;
      bestDiff = diff;
    }
  }
  return best;
}

export function vikramYear(date: Date): number {
  const p = istParts(date);
  if (p.m < 2 || (p.m === 2 && p.d < 22)) return p.y + 56;
  return p.y + 57;
}

export function formatIstDate(date: Date): string {
  return date.toLocaleDateString("hi-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatIstDay(date: Date): string {
  return date.toLocaleDateString("hi-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function formatIstTime(date: Date, timeZone = "Asia/Kolkata"): string {
  try {
    return date.toLocaleTimeString("hi-IN", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return date.toLocaleTimeString("hi-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
    });
  }
}

export function kindLabel(kind: ChoghaKind): string {
  if (kind === "shubh") return "शुभ";
  if (kind === "madhyam") return "मध्यम";
  return "त्याज्य";
}

export type MelaTarget = { masaIndex: number; tithiNumber: number };

export const melas: readonly {
  name: string;
  when: string;
  place: string;
  note: string;
  targets: readonly MelaTarget[];
}[] = [
  {
    name: "मुकाम मेला",
    when: "फाल्गुन एवं आश्विन (आसोज) अमावस्या",
    place: "मुक्तिधाम मुकाम, नोखा",
    note: "सबसे बड़ा समागम। समाधि दर्शन और शब्दवाणी का पाठ।",
    targets: [
      { masaIndex: 11, tithiNumber: 30 },
      { masaIndex: 6, tithiNumber: 30 },
    ],
  },
  {
    name: "समराथल",
    when: "कार्तिक कृष्ण अष्टमी व अमावस्या",
    place: "समराथल धोरा, नोखा",
    note: "सन् 1485 (वि.सं. 1542) में यहीं समराथल धोरे पर श्री गुरु जम्भेश्वर भगवान द्वारा बिश्नोई पंथ की स्थापना हुई और उनतीस नियमों की दीक्षा दी गई।",
    targets: [
      { masaIndex: 7, tithiNumber: 23 },
      { masaIndex: 11, tithiNumber: 30 },
      { masaIndex: 6, tithiNumber: 30 },
    ],
  },
  {
    name: "खेजड़ली स्मरण (शहीद मेला)",
    when: "भाद्रपद शुक्ल दशमी",
    place: "खेजड़ली, जोधपुर",
    note: "सन् 1730 में अमृता देवी और 363 लोगों ने खेजड़ी बचाने के लिए प्राण दिए।",
    targets: [{ masaIndex: 5, tithiNumber: 10 }],
  },
  {
    name: "पीपासर (जम्भेश्वर जन्मोत्सव)",
    when: "भाद्रपद कृष्ण अष्टमी (जन्माष्टमी)",
    place: "पीपासर, नागौर",
    note: "गुरु जम्भेश्वर का पावन जन्मस्थान।",
    targets: [{ masaIndex: 5, tithiNumber: 23 }],
  },
  {
    name: "लालासर साथरी",
    when: "मार्गशीर्ष कृष्ण नवमी (चिलत नवमी)",
    place: "लालासर, नोखा",
    note: "सन् 1536 में गुरु ने यहीं महाप्रयाण किया।",
    targets: [{ masaIndex: 8, tithiNumber: 24 }],
  },
  {
    name: "जांगलू व लोदीपुर मेला",
    when: "चैत्र एवं भाद्रपद अमावस्या",
    place: "जांगलू (बीकानेर) / लोदीपुर (उ.प्र.)",
    note: "गुरु की पावन स्मृति व परंपरागत वार्षिक मेला।",
    targets: [
      { masaIndex: 0, tithiNumber: 30 },
      { masaIndex: 5, tithiNumber: 30 },
    ],
  },
  {
    name: "जाम्भोलाव मेला",
    when: "चैत्र अमावस्या एवं भाद्रपद पूर्णिमा",
    place: "जाम्भोलाव, फलौदी",
    note: "पवित्र सरोवर स्नान और माधा मेला।",
    targets: [
      { masaIndex: 0, tithiNumber: 30 },
      { masaIndex: 5, tithiNumber: 15 },
    ],
  },
  {
    name: "रोटू मेला",
    when: "चैत्र एवं आश्विन नवरात्रि स्मरण पर्व",
    place: "रोटू, जायल (नागौर)",
    note: "ऐतिहासिक पावन धाम जहाँ ऊमा का भात भरा गया।",
    targets: [
      { masaIndex: 0, tithiNumber: 1 },
      { masaIndex: 6, tithiNumber: 1 },
    ],
  },
] as const;

export function findNextMelaOccurrence(
  now: Date,
  targets: readonly MelaTarget[],
): { date: Date; daysLeft: number } | null {
  if (targets.length === 0) return null;
  const startParts = istParts(now);
  const todayMidMs = istMidnight(now).getTime();
  for (let offset = 0; offset <= 390; offset++) {
    const dayParts = addIstDays(startParts, offset);
    const probe = dateFromIstYmd(dayParts.y, dayParts.m, dayParts.d, 12, 0);
    const rise = sunInstant(dayParts, cities[0].lat, cities[0].lon, true);
    const d = tithiAngle(rise);
    const tNum = (Math.floor(d / 12) % 30) + 1;
    const masa = purnimantaMasa(rise, tNum);
    if (
      !masa.isAdhik &&
      targets.some((t) => t.masaIndex === masa.index && t.tithiNumber === tNum)
    ) {
      const mMid = istMidnight(probe).getTime();
      return {
        date: probe,
        daysLeft: Math.round((mMid - todayMidMs) / 86400000),
      };
    }
  }
  return null;
}

export function dhamMelaTargets(name: string): readonly MelaTarget[] {
  if (name.includes("मुकाम")) return melas[0]!.targets;
  if (name.includes("समराथल")) return melas[1]!.targets;
  if (name.includes("पीपासर")) return melas[3]!.targets;
  if (name.includes("लालासर")) return melas[4]!.targets;
  if (name.includes("जांगलू")) return melas[5]!.targets;
  if (name.includes("जाम्भोलाव")) return melas[6]!.targets;
  if (name.includes("रोटू")) return melas[7]!.targets;
  if (name.includes("खेजड़ली")) return melas[2]!.targets;
  if (name.includes("लोदीपुर")) return [{ masaIndex: 0, tithiNumber: 30 }];
  return [];
}

export function formatMelaCountdown(daysLeft: number): string {
  if (daysLeft === 0) return "आज";
  if (daysLeft === 1) return "कल";
  if (daysLeft === 2) return "परसों";
  return `${daysLeft} दिन बाद`;
}
