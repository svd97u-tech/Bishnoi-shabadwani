export type FontPreset = {
  id: string;
  name: string;
  label: string;
  styleTag: string;
  family: string;
};

export type CustomHindiFont = {
  id: string;
  name: string;
  family: string;
  sourceType: "google" | "css_url" | "file" | "system";
  sourceUrl?: string;
  dataUrl?: string;
};

export type FontScope = "all" | "reading";

export const BUILTIN_HINDI_FONTS: FontPreset[] = [
  {
    id: "tiro",
    name: "तिरो देवनागरी",
    label: "Tiro Devanagari Hindi",
    styleTag: "पोथी · पारंपरिक",
    family: '"Tiro Devanagari Hindi", "Noto Serif Devanagari", serif',
  },
  {
    id: "noto_serif",
    name: "नोटो सेरिफ़",
    label: "Noto Serif Devanagari",
    styleTag: "शास्त्रीय · स्पष्ट",
    family: '"Noto Serif Devanagari", "Tiro Devanagari Hindi", serif',
  },
  {
    id: "mukta",
    name: "मुक्ता",
    label: "Mukta",
    styleTag: "आधुनिक · सरल",
    family: '"Mukta", "Noto Sans Devanagari", sans-serif',
  },
  {
    id: "kalam",
    name: "कलम",
    label: "Kalam",
    styleTag: "हस्तलिखित लेखनी",
    family: '"Kalam", "Tiro Devanagari Hindi", cursive',
  },
  {
    id: "eczar",
    name: "एकज़ार",
    label: "Eczar",
    styleTag: "कलात्मक शिल्प",
    family: '"Eczar", "Tiro Devanagari Hindi", serif',
  },
  {
    id: "yatra",
    name: "यात्रा वन",
    label: "Yatra One",
    styleTag: "लोक-कला · भव्य",
    family: '"Yatra One", "Tiro Devanagari Hindi", serif',
  },
  {
    id: "baloo",
    name: "बालू २",
    label: "Baloo 2",
    styleTag: "कोमल · गोल अक्षर",
    family: '"Baloo 2", "Mukta", sans-serif',
  },
  {
    id: "rozha",
    name: "रोज़ा वन",
    label: "Rozha One",
    styleTag: "राजसी शीर्षक",
    family: '"Rozha One", "Tiro Devanagari Hindi", serif',
  },
];

export const DEFAULT_FONT_ID = "tiro";

export const HINDI_SAMPLE_TEXT = "ॐ निवण प्रणाम · गुरु चीन्हों गुरु चीन्ह पुरोहित";

export function googleFontCssUrl(familyName: string): string {
  const clean = familyName.trim().replace(/\s+/g, "+");
  return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(clean).replace(/%2B/g, "+")}:wght@400;500;600;700&display=swap`;
}

export function resolveFontFamily(
  activeFontId: string,
  customFonts: CustomHindiFont[],
): { serif: string; sans: string; displayName: string } {
  const custom = customFonts.find((f) => f.id === activeFontId);
  if (custom) {
    const safeName = custom.family.replace(/"/g, "");
    return {
      serif: `"${safeName}", "Tiro Devanagari Hindi", serif`,
      sans: `"${safeName}", "Mukta", sans-serif`,
      displayName: custom.name,
    };
  }
  const preset =
    BUILTIN_HINDI_FONTS.find((f) => f.id === activeFontId) ?? BUILTIN_HINDI_FONTS[0];
  return {
    serif: preset.family,
    sans:
      preset.id === "mukta" || preset.id === "baloo"
        ? preset.family
        : `"Mukta", "Noto Sans Devanagari", sans-serif`,
    displayName: preset.name,
  };
}

const loadedLinks = new Set<string>();
const loadedFaces = new Set<string>();
let allBuiltinLoaded = false;

export function loadAllBuiltinGoogleFonts(): void {
  if (typeof document === "undefined" || allBuiltinLoaded) return;
  allBuiltinLoaded = true;
  const href =
    "https://fonts.googleapis.com/css2?family=Baloo+2:wght@400;500;600;700&family=Eczar:wght@400;500;600;700&family=Kalam:wght@400;700&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Serif+Devanagari:wght@400;500;600;700&family=Rozha+One&family=Yatra+One&display=swap";
  if (loadedLinks.has(href)) return;
  loadedLinks.add(href);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

export function ensureCustomFontLoaded(font: CustomHindiFont): void {
  if (typeof document === "undefined") return;

  if (font.sourceType === "google" || font.sourceType === "css_url") {
    const href =
      font.sourceType === "google"
        ? googleFontCssUrl(font.family)
        : (font.sourceUrl ?? "").trim();
    if (!href || loadedLinks.has(href)) return;
    loadedLinks.add(href);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    document.head.appendChild(link);
    return;
  }

  if (font.sourceType === "file" && font.dataUrl && !loadedFaces.has(font.id)) {
    loadedFaces.add(font.id);
    try {
      const face = new FontFace(font.family, `url("${font.dataUrl}")`);
      void face
        .load()
        .then((loaded) => {
          document.fonts.add(loaded);
        })
        .catch(() => {
          loadedFaces.delete(font.id);
        });
    } catch {
      loadedFaces.delete(font.id);
    }
  }
}

export function applyActiveFonts(
  activeFontId: string,
  fontScope: FontScope,
  customFonts: CustomHindiFont[],
): void {
  if (typeof document === "undefined") return;
  for (const cf of customFonts) {
    ensureCustomFontLoaded(cf);
  }
  const activePreset = BUILTIN_HINDI_FONTS.find((f) => f.id === activeFontId);
  if (activePreset && activePreset.id !== "tiro" && activePreset.id !== "mukta") {
    const href = googleFontCssUrl(activePreset.label);
    if (!loadedLinks.has(href)) {
      loadedLinks.add(href);
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      document.head.appendChild(link);
    }
  }
  const resolved = resolveFontFamily(activeFontId, customFonts);
  const root = document.documentElement;
  root.style.setProperty("--font-serif", resolved.serif);
  if (fontScope === "all") {
    const activeCustom = customFonts.find((f) => f.id === activeFontId);
    const preset = BUILTIN_HINDI_FONTS.find((f) => f.id === activeFontId);
    root.style.setProperty(
      "--font-sans",
      activeCustom ? resolved.sans : (preset?.family ?? resolved.sans),
    );
  } else {
    root.style.setProperty("--font-sans", '"Mukta", "Noto Sans Devanagari", sans-serif');
  }
}
