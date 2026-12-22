import { aartis, bhajans, kritiyan, mantras, sakhis, type Piece } from "@/data/content";
import type { PieceOverride } from "@/lib/developer";
import type { SharedCategory, SharedText } from "@/lib/shared-texts";

export type UnifiedPiece = {
  id: string;
  source: "builtin" | "custom";
  sharedId?: number;
  title: string;
  category: string;
  note: string;
  text: string;
  hidden?: boolean;
};

export type CollectionMeta = {
  kind: SharedCategory;
  title: string;
  singular: string;
  subtitleSuffix: string;
  listTo: "/mantra" | "/aarti" | "/bhajan" | "/sakhi" | "/kritiyan";
  detailTo: "/mantra/$id" | "/aarti/$id" | "/bhajan/$id" | "/sakhi/$id" | "/kritiyan/$id";
  defaultCategory: string;
  presetCategories: readonly string[];
  hasCategories: boolean;
  hasNote: boolean;
  prevLabel: string;
  nextLabel: string;
  notFoundText: string;
  allLabel: string;
  badgeMode: "category" | "index" | "fixed";
  iconStyle: "om" | "index" | "music";
};

export const COLLECTION_META: Record<SharedCategory, CollectionMeta> = {
  mantra: {
    kind: "mantra",
    title: "मंत्र",
    singular: "मंत्र",
    subtitleSuffix: "पवित्र मंत्र · हवन, संध्या व नित्य नियम",
    listTo: "/mantra",
    detailTo: "/mantra/$id",
    defaultCategory: "नित्य नियम",
    presetCategories: [
      "हवन मंत्र",
      "संध्या व उपासना",
      "वैदिक मंत्र",
      "संस्कार व दीक्षा",
      "नित्य नियम",
      "गुरु वंदना",
    ],
    hasCategories: true,
    hasNote: false,
    prevLabel: "पिछला",
    nextLabel: "अगला",
    notFoundText: "यह मंत्र नहीं मिला",
    allLabel: "सभी मंत्र",
    badgeMode: "category",
    iconStyle: "om",
  },
  aarti: {
    kind: "aarti",
    title: "आरती",
    singular: "आरती",
    subtitleSuffix: "पाठ",
    listTo: "/aarti",
    detailTo: "/aarti/$id",
    defaultCategory: "आरती",
    presetCategories: ["आरती", "संध्या आरती", "स्तुति"],
    hasCategories: false,
    hasNote: false,
    prevLabel: "पिछली",
    nextLabel: "अगली",
    notFoundText: "यह आरती नहीं मिली",
    allLabel: "सभी आरती",
    badgeMode: "fixed",
    iconStyle: "index",
  },
  bhajan: {
    kind: "bhajan",
    title: "भजन",
    singular: "भजन",
    subtitleSuffix: "भजन",
    listTo: "/bhajan",
    detailTo: "/bhajan/$id",
    defaultCategory: "भजन",
    presetCategories: ["भजन", "हरिजस", "प्रभाती"],
    hasCategories: false,
    hasNote: false,
    prevLabel: "पिछला",
    nextLabel: "अगला",
    notFoundText: "यह भजन नहीं मिला",
    allLabel: "सभी भजन",
    badgeMode: "fixed",
    iconStyle: "music",
  },
  sakhi: {
    kind: "sakhi",
    title: "साखियाँ",
    singular: "साखी",
    subtitleSuffix: "प्रमुख जम्भेश्वर साखियाँ",
    listTo: "/sakhi",
    detailTo: "/sakhi/$id",
    defaultCategory: "साखी",
    presetCategories: ["साखी", "उपदेश साखी"],
    hasCategories: false,
    hasNote: false,
    prevLabel: "पिछली",
    nextLabel: "अगली",
    notFoundText: "यह साखी नहीं मिली",
    allLabel: "सभी साखियाँ",
    badgeMode: "index",
    iconStyle: "index",
  },
  kritiyan: {
    kind: "kritiyan",
    title: "व्याख्या व कृतियाँ",
    singular: "रचना",
    subtitleSuffix: "दोहा, चौपाई, कवित्त, आखड़ी, छप्पय व छंद",
    listTo: "/kritiyan",
    detailTo: "/kritiyan/$id",
    defaultCategory: "दोहा व छन्द",
    presetCategories: [
      "चौपाई",
      "दोहा व छन्द",
      "कवित्त व छप्पय",
      "बत्तीस आखड़ी",
      "भूमिका व उपदेश",
    ],
    hasCategories: true,
    hasNote: false,
    prevLabel: "पिछली",
    nextLabel: "अगली",
    notFoundText: "यह रचना नहीं मिली",
    allLabel: "सभी रचनाएँ",
    badgeMode: "category",
    iconStyle: "index",
  },
};

export function basePiecesForKind(kind: SharedCategory): UnifiedPiece[] {
  if (kind === "mantra" || kind === "kritiyan") {
    const src = kind === "mantra" ? mantras : kritiyan;
    return src.map((m) => ({
      id: m.id,
      source: "builtin",
      title: m.title,
      category: m.category,
      note: m.note,
      text: m.text,
    }));
  }
  const sourceList: readonly Piece[] =
    kind === "aarti" ? aartis : kind === "bhajan" ? bhajans : sakhis;
  const fallbackCategory = COLLECTION_META[kind].defaultCategory;
  return sourceList.map((p) => ({
    id: p.id,
    source: "builtin",
    title: p.title,
    category: fallbackCategory,
    note: "",
    text: p.text,
  }));
}

export function customRouteId(sharedId: number): string {
  return `custom-${sharedId}`;
}

export function parseCustomRouteId(routeId: string): number | null {
  if (!routeId.startsWith("custom-")) return null;
  const n = Number(routeId.slice("custom-".length));
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function parseOrderConfig(raw: unknown): string[] | null {
  const val = typeof raw === "string" ? safeJsonParse(raw) : raw;
  if (!Array.isArray(val)) return null;
  return val.filter((x): x is string => typeof x === "string" && x.length > 0);
}

function safeJsonParse(str: string): unknown {
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

export function buildUnifiedCollection(
  kind: SharedCategory,
  overrides: Record<string, PieceOverride>,
  customRows: SharedText[],
  savedOrder: string[] | null,
  includeHiddenId?: string,
): UnifiedPiece[] {
  const meta = COLLECTION_META[kind];
  const baseList = basePiecesForKind(kind).flatMap((item): UnifiedPiece[] => {
    const ov = overrides[item.id];
    if (!ov) return [item];
    if (ov.hidden && item.id !== includeHiddenId) return [];
    return [
      {
        id: item.id,
        source: "builtin",
        title: ov.title,
        category: ov.category || item.category,
        note: ov.note,
        text: ov.text,
        hidden: ov.hidden,
      },
    ];
  });

  const customList: UnifiedPiece[] = [...customRows]
    .sort((a, b) => a.id - b.id)
    .map((r) => ({
      id: customRouteId(r.id),
      source: "custom" as const,
      sharedId: r.id,
      title: r.title,
      category: r.subCategory.trim() || meta.defaultCategory,
      note: r.note.trim(),
      text: r.text,
    }));

  const combined = [...baseList, ...customList];
  if (!savedOrder || savedOrder.length === 0) return combined;

  const byId = new Map(combined.map((item) => [item.id, item]));
  const ordered: UnifiedPiece[] = [];
  for (const id of savedOrder) {
    const item = byId.get(id);
    if (item) {
      ordered.push(item);
      byId.delete(id);
    }
  }
  for (const item of byId.values()) {
    ordered.push(item);
  }
  return ordered;
}
