import {
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Type,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  BUILTIN_HINDI_FONTS,
  HINDI_SAMPLE_TEXT,
  loadAllBuiltinGoogleFonts,
  resolveFontFamily,
} from "@/lib/fonts";
import { useHydrated, useVault } from "@/lib/store";
import { verseSizeClass } from "@/lib/verse";

export function FontStudio({ embedded = false }: { embedded?: boolean }) {
  const scale = useVault((s) => s.fontScale);
  const setFontScale = useVault((s) => s.setFontScale);
  const activeFontId = useVault((s) => s.activeFontId);
  const setActiveFontId = useVault((s) => s.setActiveFontId);
  const fontScope = useVault((s) => s.fontScope);
  const setFontScope = useVault((s) => s.setFontScope);
  const hydrated = useHydrated();

  const [expanded, setExpanded] = useState(!embedded);
  useEffect(() => {
    if (expanded) loadAllBuiltinGoogleFonts();
  }, [expanded]);

  const curScale = hydrated ? scale : 1;
  const currentId = hydrated ? activeFontId : "tiro";
  const currentScope = hydrated ? fontScope : "all";
  const activeResolved = resolveFontFamily(currentId, []);

  return (
    <div
      className={
        embedded
          ? "space-y-2 rounded-xl bg-surface-2/55 p-3"
          : "card-elevated space-y-4 p-5"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-accent/25 to-gold/20 text-accent ring-1 ring-accent/25">
            <Type className="size-4" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-fg">
              अक्षर आकार व हिंदी फ़ॉन्ट
            </h3>
            <p className="truncate text-xs text-muted">
              सक्रिय: <span className="font-medium text-accent">{activeResolved.displayName}</span>
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-fg shadow-[0_0_0_1px_var(--color-line)] hover:bg-surface-2"
        >
          <span>{expanded ? "छुपाएँ" : "सभी फ़ॉन्ट"}</span>
          {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </button>
      </div>

      {/* Compact Text Size Control */}
      <div className="rounded-xl bg-surface/85 px-3 py-2 shadow-[0_0_0_1px_var(--color-line)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted">अक्षर आकार:</span>
          <div className="inline-flex items-center gap-0.5 rounded-full bg-surface-2 p-0.5 shadow-[0_0_0_1px_var(--color-line)]">
            <button
              type="button"
              className="grid size-8 place-items-center rounded-full text-fg transition-colors hover:bg-surface active:scale-95 disabled:opacity-35"
              aria-label="अक्षर छोटा करें"
              disabled={curScale <= 0}
              onClick={() => setFontScale(curScale - 1)}
            >
              <Minus className="size-3.5" />
            </button>
            <div className="flex items-center gap-1 px-1.5" aria-hidden="true">
              {[0, 1, 2, 3].map((step) => (
                <span
                  key={step}
                  className={`size-1.5 rounded-full transition-colors ${
                    step <= curScale ? "bg-accent" : "bg-line"
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              className="grid size-8 place-items-center rounded-full text-fg transition-colors hover:bg-surface active:scale-95 disabled:opacity-35"
              aria-label="अक्षर बड़ा करें"
              disabled={curScale >= 3}
              onClick={() => setFontScale(curScale + 1)}
            >
              <Plus className="size-3.5" />
            </button>
          </div>
        </div>
        {expanded ? (
          <p
            className={`mt-2.5 border-t border-line/60 pt-2 text-fg ${verseSizeClass(curScale)}`}
            style={{ fontFamily: activeResolved.serif }}
          >
            {HINDI_SAMPLE_TEXT}
          </p>
        ) : null}
      </div>

      {expanded ? (
        <>
          {/* Font Scope Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface/70 p-2 shadow-[0_0_0_1px_var(--color-line)]">
            <span className="px-2 text-xs font-medium text-muted">फ़ॉन्ट लागू दायरा:</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setFontScope("all")}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                  currentScope === "all"
                    ? "bg-accent text-accent-fg shadow-xs"
                    : "bg-surface-2 text-muted hover:text-fg"
                }`}
              >
                पूरे ऐप पर
              </button>
              <button
                type="button"
                onClick={() => setFontScope("reading")}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                  currentScope === "reading"
                    ? "bg-accent text-accent-fg shadow-xs"
                    : "bg-surface-2 text-muted hover:text-fg"
                }`}
              >
                केवल वाणी व शीर्षक
              </button>
            </div>
          </div>

          {/* Built-in Curated Devanagari Fonts */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {BUILTIN_HINDI_FONTS.map((f) => {
              const on = currentId === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveFontId(f.id)}
                  className={`rounded-2xl p-3 text-left transition-all active:scale-99 ${
                    on
                      ? "bg-gradient-to-br from-accent/18 to-gold/10 ring-1 ring-accent shadow-xs"
                      : "bg-surface/80 ring-1 ring-line/60 hover:bg-surface"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-fg">{f.name}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-muted">
                      {f.styleTag}
                      {on ? <Check className="size-3 text-accent" /> : null}
                    </span>
                  </div>
                  <p
                    className="mt-1.5 line-clamp-1 text-sm text-fg/95"
                    style={{ fontFamily: f.family }}
                  >
                    {HINDI_SAMPLE_TEXT}
                  </p>
                </button>
              );
            })}
          </div>
        </>
      ) : null}
    </div>
  );
}
