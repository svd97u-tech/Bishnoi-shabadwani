import { mantras, type Mantra } from "@/data/content";
import type { MantraOverride, SharedText } from "@/lib/shared-texts";

export const DEFAULT_MANTRA_CATEGORIES = [
  "हवन मंत्र",
  "संध्या व पूजा",
  "नित्य नियम",
  "गुरु वंदना",
] as const;

export type UnifiedMantra = Mantra & {
  source: "builtin" | "custom";
  sharedId?: number;
  hidden?: boolean;
};

export function customMantraRouteId(sharedId: number): string {
  return `custom-${sharedId}`;
}

export function parseCustomMantraId(routeId: string): number | null {
  if (!routeId.startsWith("custom-")) return null;
  const n = Number(routeId.slice("custom-".length));
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function buildUnifiedMantras(
  overrides: Record<string, MantraOverride>,
  customRows: SharedText[],
  includeHiddenId?: string,
): UnifiedMantra[] {
  const builtinList: UnifiedMantra[] = mantras.flatMap((m) => {
    const ov = overrides[m.id];
    if (!ov) return [{ ...m, source: "builtin" as const }];
    if (ov.hidden && m.id !== includeHiddenId) return [];
    return [
      {
        id: m.id,
        title: ov.title,
        category: ov.category,
        note: ov.note,
        text: ov.text,
        source: "builtin" as const,
        hidden: ov.hidden,
      },
    ];
  });

  const customList: UnifiedMantra[] = [...customRows]
    .sort((a, b) => a.id - b.id)
    .map((r) => ({
      id: customMantraRouteId(r.id),
      title: r.title,
      category: r.subCategory.trim() || "नित्य नियम",
      note: r.note.trim(),
      text: r.text,
      source: "custom" as const,
      sharedId: r.id,
    }));

  return [...builtinList, ...customList];
}
