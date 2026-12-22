import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useEffect, useState } from "react";
import { DEFAULT_FONT_ID, type CustomHindiFont, type FontScope } from "@/lib/fonts";
import type { City, CityId } from "@/lib/panchang";

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [
    clampByte(a[0] + (b[0] - a[0]) * t),
    clampByte(a[1] + (b[1] - a[1]) * t),
    clampByte(a[2] + (b[2] - a[2]) * t),
  ];
}

function rgbCss(c: [number, number, number]): string {
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function rgbaCss(c: [number, number, number], alpha: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`;
}

export const DEFAULT_LIGHT_BRIGHTNESS = 65;
export const DEFAULT_DARK_BRIGHTNESS = 55;

export function applyThemeDom(theme: ThemeMode, brightness?: number): void {
  if (typeof document === "undefined") return;
  const fallback = theme === "light" ? DEFAULT_LIGHT_BRIGHTNESS : DEFAULT_DARK_BRIGHTNESS;
  const pct = Math.max(0, Math.min(100, Math.round(brightness ?? fallback)));
  const t = pct / 100;
  const root = document.documentElement;
  root.dataset.theme = theme;

  if (theme === "light") {
    const bg = lerpRgb([236, 227, 213], [251, 248, 241], t);
    const surface = lerpRgb([248, 243, 235], [255, 255, 253], t);
    const surface2 = lerpRgb([224, 214, 198], [241, 235, 224], t);
    const line = lerpRgb([200, 186, 166], [222, 210, 192], t);
    const fg = lerpRgb([31, 22, 16], [28, 20, 14], t);
    const muted = lerpRgb([100, 82, 68], [112, 93, 78], t);

    root.style.setProperty("--color-bg", rgbCss(bg));
    root.style.setProperty("--color-surface", rgbCss(surface));
    root.style.setProperty("--color-surface-2", rgbCss(surface2));
    root.style.setProperty("--color-line", rgbCss(line));
    root.style.setProperty("--color-fg", rgbCss(fg));
    root.style.setProperty("--color-muted", rgbCss(muted));
    root.style.setProperty("--glass-bg", rgbaCss(bg, 0.90));
    root.style.setProperty("--surface-glass", rgbaCss(surface, 0.94));
    root.style.setProperty("--dock-bg", "rgba(58, 34, 20, 0.88)");
  } else {
    const bg = lerpRgb([14, 11, 10], [36, 29, 25], t);
    const surface = lerpRgb([24, 19, 17], [50, 41, 35], t);
    const surface2 = lerpRgb([35, 28, 24], [66, 53, 45], t);
    const line = lerpRgb([54, 44, 39], [90, 74, 63], t);
    const fg = lerpRgb([247, 241, 231], [255, 251, 244], t);
    const muted = lerpRgb([172, 158, 146], [204, 190, 176], t);

    root.style.setProperty("--color-bg", rgbCss(bg));
    root.style.setProperty("--color-surface", rgbCss(surface));
    root.style.setProperty("--color-surface-2", rgbCss(surface2));
    root.style.setProperty("--color-line", rgbCss(line));
    root.style.setProperty("--color-fg", rgbCss(fg));
    root.style.setProperty("--color-muted", rgbCss(muted));
    root.style.setProperty("--glass-bg", rgbaCss(bg, 0.86));
    root.style.setProperty("--surface-glass", rgbaCss(surface, 0.90));
    root.style.setProperty("--dock-bg", "rgba(32, 23, 18, 0.86)");
  }

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme === "light" ? "#f4ece0" : "#171311");
  }
}

export type ThemeMode = "dark" | "light";
export type CustomCategory = "mantra" | "aarti" | "bhajan" | "sakhi";
export type CustomItem = {
  id: string;
  category: CustomCategory;
  title: string;
  text: string;
  createdAt: number;
};

type Vault = {
  favorites: number[];
  toggleFavorite: (id: number) => void;
  savedPieces: string[];
  toggleSavedPiece: (kind: string, id: string) => void;
  havanAt: number;
  setHavanAt: (n: number) => void;
  fontScale: number;
  setFontScale: (n: number) => void;
  jaap: number;
  rounds: number;
  tap: () => void;
  undoTap: () => void;
  resetJaap: () => void;
  dhyanSessions: number;
  dhyanMinutes: number;
  recordDhyan: (minutes: number) => void;
  city: CityId;
  setCity: (city: CityId) => void;
  customCities: City[];
  addCustomCity: (city: Omit<City, "id" | "isCustom"> & { id?: string }) => City;
  removeCustomCity: (id: string) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  brightness: number;
  lightBrightness: number;
  darkBrightness: number;
  setBrightness: (value: number) => void;
  query: string;
  setQuery: (query: string) => void;
  onlySaved: boolean;
  setOnlySaved: (v: boolean) => void;
  customItems: CustomItem[];
  addCustomItem: (category: CustomCategory, title: string, text: string) => void;
  removeCustomItem: (id: string) => void;
  activeFontId: string;
  setActiveFontId: (id: string) => void;
  fontScope: FontScope;
  setFontScope: (scope: FontScope) => void;
  customFonts: CustomHindiFont[];
  addCustomFont: (font: CustomHindiFont) => void;
  removeCustomFont: (id: string) => void;
};

export const useVault = create<Vault>()(
  persist(
    (set, get) => ({
      favorites: [],
      toggleFavorite: (id) => {
        const has = get().favorites.includes(id);
        set({
          favorites: has ? get().favorites.filter((x) => x !== id) : [...get().favorites, id],
        });
      },
      savedPieces: [],
      toggleSavedPiece: (kind, id) => {
        const key = `${kind}:${id}`;
        const cur = get().savedPieces;
        const has = cur.includes(key);
        set({
          savedPieces: has ? cur.filter((x) => x !== key) : [...cur, key],
        });
      },
      havanAt: 1,
      setHavanAt: (n) => set({ havanAt: Math.min(120, Math.max(1, Math.round(n))) }),
      fontScale: 1,
      setFontScale: (n) => set({ fontScale: Math.min(3, Math.max(0, Math.round(n))) }),
      jaap: 0,
      rounds: 0,
      tap: () => {
        const next = get().jaap + 1;
        if (next >= 108) set({ jaap: 0, rounds: get().rounds + 1 });
        else set({ jaap: next });
      },
      undoTap: () => {
        const cur = get().jaap;
        if (cur > 0) set({ jaap: cur - 1 });
        else if (get().rounds > 0) set({ jaap: 107, rounds: get().rounds - 1 });
      },
      resetJaap: () => set({ jaap: 0, rounds: 0 }),
      dhyanSessions: 0,
      dhyanMinutes: 0,
      recordDhyan: (minutes) =>
        set({
          dhyanSessions: get().dhyanSessions + 1,
          dhyanMinutes: get().dhyanMinutes + Math.max(1, Math.round(minutes)),
        }),
      city: "jaipur",
      setCity: (city) => set({ city }),
      customCities: [],
      addCustomCity: (input) => {
        const cleanName = input.name.trim();
        const cleanState = input.state.trim() || "कस्टम शहर";
        const lat = Number(input.lat);
        const lon = Number(input.lon);
        const slug =
          input.id?.trim() ||
          `custom-${cleanName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") || "city"}-${Math.round(lat * 100)}-${Math.round(lon * 100)}`;
        const existing = get().customCities.find(
          (c) =>
            c.id === slug ||
            (Math.abs(c.lat - lat) < 0.02 && Math.abs(c.lon - lon) < 0.02),
        );
        if (existing) {
          set({ city: existing.id });
          return existing;
        }
        const entry: City = {
          id: slug,
          name: cleanName,
          state: cleanState,
          lat,
          lon,
          timeZone: input.timeZone,
          isCustom: true,
        };
        set({
          customCities: [entry, ...get().customCities],
          city: entry.id,
        });
        return entry;
      },
      removeCustomCity: (id) => {
        const nextList = get().customCities.filter((c) => c.id !== id);
        set({
          customCities: nextList,
          city: get().city === id ? "jaipur" : get().city,
        });
      },
      theme: "light",
      toggleTheme: () => {
        const next: ThemeMode = get().theme === "dark" ? "light" : "dark";
        const nextBrightness =
          next === "light" ? get().lightBrightness : get().darkBrightness;
        applyThemeDom(next, nextBrightness);
        set({ theme: next, brightness: nextBrightness });
      },
      setTheme: (theme) => {
        const nextBrightness =
          theme === "light" ? get().lightBrightness : get().darkBrightness;
        applyThemeDom(theme, nextBrightness);
        set({ theme, brightness: nextBrightness });
      },
      lightBrightness: DEFAULT_LIGHT_BRIGHTNESS,
      darkBrightness: DEFAULT_DARK_BRIGHTNESS,
      brightness: DEFAULT_LIGHT_BRIGHTNESS,
      setBrightness: (value) => {
        const clamped = Math.max(0, Math.min(100, Math.round(value)));
        const theme = get().theme;
        applyThemeDom(theme, clamped);
        set(
          theme === "light"
            ? { brightness: clamped, lightBrightness: clamped }
            : { brightness: clamped, darkBrightness: clamped },
        );
      },
      query: "",
      setQuery: (query) => set({ query }),
      onlySaved: false,
      setOnlySaved: (onlySaved) => set({ onlySaved }),
      customItems: [],
      addCustomItem: (category, title, text) => {
        const cleanTitle = title.trim() || "बिना शीर्षक";
        const cleanText = text.trim();
        if (!cleanText) return;
        const item: CustomItem = {
          id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          category,
          title: cleanTitle,
          text: cleanText,
          createdAt: Date.now(),
        };
        set({ customItems: [item, ...get().customItems] });
      },
      removeCustomItem: (id) =>
        set({ customItems: get().customItems.filter((item) => item.id !== id) }),
      activeFontId: DEFAULT_FONT_ID,
      setActiveFontId: (activeFontId) =>
        set({ activeFontId: activeFontId === "rozha" ? DEFAULT_FONT_ID : activeFontId }),
      fontScope: "all",
      setFontScope: (fontScope) => set({ fontScope }),
      customFonts: [],
      addCustomFont: (font) => {
        const filtered = get().customFonts.filter((f) => f.id !== font.id);
        set({
          customFonts: [font, ...filtered],
          activeFontId: font.id,
        });
      },
      removeCustomFont: (id) =>
        set({
          customFonts: get().customFonts.filter((f) => f.id !== id),
          activeFontId: get().activeFontId === id ? DEFAULT_FONT_ID : get().activeFontId,
        }),
    }),
    {
      name: "bishnoi-shabadwani",
      skipHydration: true,
      version: 5,
      migrate: (persisted, version) => {
        if (!persisted || typeof persisted !== "object") return persisted as Vault;
        const p = persisted as Partial<Vault>;
        const lightB = DEFAULT_LIGHT_BRIGHTNESS;
        const darkB = DEFAULT_DARK_BRIGHTNESS;
        const activeTheme: ThemeMode =
          version < 3 ? "light" : p.theme === "dark" ? "dark" : "light";
        return {
          ...p,
          savedPieces: Array.isArray(p.savedPieces) ? p.savedPieces : [],
          customCities: Array.isArray(p.customCities) ? p.customCities : [],
          activeFontId: p.activeFontId === "rozha" ? DEFAULT_FONT_ID : p.activeFontId ?? DEFAULT_FONT_ID,
          customFonts: [],
          theme: activeTheme,
          lightBrightness: lightB,
          darkBrightness: darkB,
          brightness: activeTheme === "light" ? lightB : darkB,
        } as Vault;
      },
      onRehydrateStorage: () => (state) => {
        if (state && state.activeFontId === "rozha") {
          state.setActiveFontId(DEFAULT_FONT_ID);
        }
        if (state?.theme) {
          const b = state.theme === "light" ? state.lightBrightness : state.darkBrightness;
          applyThemeDom(state.theme, b);
        }
      },
      partialize: (s) => ({
        favorites: s.favorites,
        savedPieces: s.savedPieces,
        havanAt: s.havanAt,
        fontScale: s.fontScale,
        jaap: s.jaap,
        rounds: s.rounds,
        dhyanSessions: s.dhyanSessions,
        dhyanMinutes: s.dhyanMinutes,
        city: s.city,
        customCities: s.customCities,
        theme: s.theme,
        brightness: s.brightness,
        lightBrightness: s.lightBrightness,
        darkBrightness: s.darkBrightness,
        customItems: s.customItems,
        activeFontId: s.activeFontId,
        fontScope: s.fontScope,
        customFonts: s.customFonts,
      }),
    },
  ),
);

export function useHydrated(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    void useVault.persist.rehydrate();
  }, []);
  return mounted;
}
