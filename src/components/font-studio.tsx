import {
  Check,
  ChevronDown,
  ChevronUp,
  FileUp,
  Globe,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  Type,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  BUILTIN_HINDI_FONTS,
  ensureCustomFontLoaded,
  HINDI_SAMPLE_TEXT,
  loadAllBuiltinGoogleFonts,
  resolveFontFamily,
  type CustomHindiFont,
} from "@/lib/fonts";
import { useHydrated, useVault } from "@/lib/store";
import { verseSizeClass } from "@/lib/verse";

const SUGGESTED_GOOGLE_HINDI = ["Amita", "Gotu", "Hind", "Laila", "Martel", "Modak", "Sumana"];

export function FontStudio({ embedded = false }: { embedded?: boolean }) {
  const scale = useVault((s) => s.fontScale);
  const setFontScale = useVault((s) => s.setFontScale);
  const activeFontId = useVault((s) => s.activeFontId);
  const setActiveFontId = useVault((s) => s.setActiveFontId);
  const fontScope = useVault((s) => s.fontScope);
  const setFontScope = useVault((s) => s.setFontScope);
  const customFonts = useVault((s) => s.customFonts);
  const addCustomFont = useVault((s) => s.addCustomFont);
  const removeCustomFont = useVault((s) => s.removeCustomFont);
  const hydrated = useHydrated();

  const [expanded, setExpanded] = useState(!embedded);
  useEffect(() => {
    if (expanded) loadAllBuiltinGoogleFonts();
  }, [expanded]);
  const [showAdd, setShowAdd] = useState(false);
  const [addMode, setAddMode] = useState<"google" | "file" | "css_url">("google");
  const [fontName, setFontName] = useState("");
  const [fontFamilyInput, setFontFamilyInput] = useState("");
  const [cssUrlInput, setCssUrlInput] = useState("");
  const [fileError, setFileError] = useState("");

  const curScale = hydrated ? scale : 1;
  const currentId = hydrated ? activeFontId : "tiro";
  const currentScope = hydrated ? fontScope : "all";
  const userFonts = hydrated ? customFonts : [];
  const activeResolved = resolveFontFamily(currentId, userFonts);

  const handleAddGoogle = (e: React.FormEvent) => {
    e.preventDefault();
    const rawFamily = fontFamilyInput.trim();
    if (!rawFamily) return;
    const font: CustomHindiFont = {
      id: `gf-${Date.now()}`,
      name: fontName.trim() || rawFamily,
      family: rawFamily,
      sourceType: "google",
    };
    ensureCustomFontLoaded(font);
    addCustomFont(font);
    setFontName("");
    setFontFamilyInput("");
    setShowAdd(false);
  };

  const handleAddUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = cssUrlInput.trim();
    const rawFamily = fontFamilyInput.trim();
    if (!rawUrl || !rawFamily) return;
    const font: CustomHindiFont = {
      id: `url-${Date.now()}`,
      name: fontName.trim() || rawFamily,
      family: rawFamily,
      sourceType: "css_url",
      sourceUrl: rawUrl,
    };
    ensureCustomFontLoaded(font);
    addCustomFont(font);
    setFontName("");
    setFontFamilyInput("");
    setCssUrlInput("");
    setShowAdd(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError("");
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      setFileError("कृपया 2.5 MB से छोटी फ़ॉन्ट फ़ाइल चुनें (.woff2 / .ttf / .otf)");
      return;
    }
    const cleanTitle = fontName.trim() || file.name.replace(/\.(ttf|otf|woff2|woff)$/i, "");
    const safeFamily = `UserHindi_${Date.now()}`;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) {
        setFileError("फ़ॉन्ट फ़ाइल पढ़ी नहीं जा सकी।");
        return;
      }
      const font: CustomHindiFont = {
        id: `file-${Date.now()}`,
        name: cleanTitle,
        family: safeFamily,
        sourceType: "file",
        dataUrl,
      };
      ensureCustomFontLoaded(font);
      addCustomFont(font);
      setFontName("");
      setShowAdd(false);
    };
    reader.onerror = () => setFileError("फ़ाइल लोड करने में त्रुटि हुई।");
    reader.readAsDataURL(file);
  };

  return (
    <div
      className={
        embedded
          ? "space-y-3 rounded-2xl bg-surface-2/55 p-3.5 sm:p-4"
          : "card-elevated space-y-4 p-5"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-accent/25 to-gold/20 text-accent ring-1 ring-accent/25">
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

        <div className="flex shrink-0 items-center gap-1.5">
          {expanded ? (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex min-h-8 items-center gap-1 rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-fg shadow-xs transition-transform active:scale-95"
            >
              <Plus className="size-3.5" />
              <span>{showAdd ? "बंद" : "नया जोड़ें"}</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="inline-flex min-h-8 items-center gap-1 rounded-full bg-surface px-3 py-1 text-xs font-medium text-fg shadow-[0_0_0_1px_var(--color-line)] hover:bg-surface-2"
          >
            <span>{expanded ? "छुपाएँ" : "सभी फ़ॉन्ट"}</span>
            {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
        </div>
      </div>

      {/* Compact Text Size Control */}
      <div className="rounded-2xl bg-surface/85 px-3 py-2.5 shadow-[0_0_0_1px_var(--color-line)]">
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

      {/* Add Custom Hindi Font Panel */}
      {showAdd ? (
        <div className="rounded-2xl bg-surface/90 p-3.5 shadow-[inset_0_0_0_1px_var(--color-line)]">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setAddMode("google")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium ${
                addMode === "google" ? "bg-accent text-accent-fg" : "bg-surface-2 text-muted"
              }`}
            >
              <Sparkles className="size-3.5" />
              <span>Google फ़ॉन्ट</span>
            </button>
            <button
              type="button"
              onClick={() => setAddMode("file")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium ${
                addMode === "file" ? "bg-accent text-accent-fg" : "bg-surface-2 text-muted"
              }`}
            >
              <FileUp className="size-3.5" />
              <span>फ़ाइल (.ttf / .otf / .woff2)</span>
            </button>
            <button
              type="button"
              onClick={() => setAddMode("css_url")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium ${
                addMode === "css_url" ? "bg-accent text-accent-fg" : "bg-surface-2 text-muted"
              }`}
            >
              <Globe className="size-3.5" />
              <span>CSS लिंक</span>
            </button>
          </div>

          {addMode === "google" ? (
            <form onSubmit={(e) => handleAddGoogle(e)} className="mt-3 space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_GOOGLE_HINDI.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setFontFamilyInput(name);
                      if (!fontName.trim()) setFontName(name);
                    }}
                    className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-accent shadow-[0_0_0_1px_var(--color-line)] hover:bg-line"
                  >
                    + {name}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  value={fontFamilyInput}
                  onChange={(e) => setFontFamilyInput(e.target.value)}
                  placeholder="Google Font नाम (जैसे: Amita, Hind)"
                  required
                  className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
                <input
                  value={fontName}
                  onChange={(e) => setFontName(e.target.value)}
                  placeholder="दिखने वाला नाम (वैकल्पिक)"
                  className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-full bg-accent px-4 py-1.5 text-xs font-medium text-accent-fg"
                >
                  जोड़ें और लागू करें
                </button>
              </div>
            </form>
          ) : null}

          {addMode === "file" ? (
            <div className="mt-3 space-y-2.5">
              <input
                value={fontName}
                onChange={(e) => setFontName(e.target.value)}
                placeholder="फ़ॉन्ट का नाम (वैकल्पिक, जैसे: मेरी लेखनी)"
                className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
              />
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-accent/45 bg-surface-2/60 px-4 py-3 text-xs font-medium text-accent hover:bg-surface-2">
                <FileUp className="size-4" />
                <span>डिवाइस से .ttf / .otf / .woff2 फ़ाइल चुनें (ऑफ़लाइन सेव होगी)</span>
                <input
                  type="file"
                  accept=".ttf,.otf,.woff2,.woff"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              {fileError ? <p className="text-xs text-bad">{fileError}</p> : null}
            </div>
          ) : null}

          {addMode === "css_url" ? (
            <form onSubmit={(e) => handleAddUrl(e)} className="mt-3 space-y-2.5">
              <input
                value={cssUrlInput}
                onChange={(e) => setCssUrlInput(e.target.value)}
                placeholder="CSS Stylesheet URL (https://...)"
                required
                className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  value={fontFamilyInput}
                  onChange={(e) => setFontFamilyInput(e.target.value)}
                  placeholder="CSS font-family नाम"
                  required
                  className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
                <input
                  value={fontName}
                  onChange={(e) => setFontName(e.target.value)}
                  placeholder="दिखने वाला नाम (वैकल्पिक)"
                  className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-full bg-accent px-4 py-1.5 text-xs font-medium text-accent-fg"
                >
                  जोड़ें और लागू करें
                </button>
              </div>
            </form>
          ) : null}
        </div>
      ) : null}

      {/* Custom User-Added Fonts */}
      {userFonts.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-gold">आपके जोड़े गए फ़ॉन्ट ({userFonts.length})</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {userFonts.map((f) => {
              const on = currentId === f.id;
              return (
                <div
                  key={f.id}
                  className={`relative rounded-2xl p-3 transition-all ${
                    on
                      ? "bg-accent/14 ring-1 ring-accent"
                      : "bg-surface/80 ring-1 ring-line/70 hover:bg-surface"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveFontId(f.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-fg">{f.name}</span>
                        {on ? <Check className="size-3.5 text-accent" /> : null}
                      </div>
                      <p
                        className="mt-1 line-clamp-1 text-sm text-fg/95"
                        style={{ fontFamily: `"${f.family}", "Tiro Devanagari Hindi", serif` }}
                      >
                        {HINDI_SAMPLE_TEXT}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCustomFont(f.id)}
                      aria-label="फ़ॉन्ट हटाएँ"
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-bad/80 hover:bg-bad/10"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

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
