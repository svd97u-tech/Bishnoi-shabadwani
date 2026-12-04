import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useEffect, useState } from "react";
import { DEFAULT_FONT_ID, type CustomHindiFont, type FontScope } from "@/lib/fonts";
import type { CityId } from "@/lib/panchang";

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

export const DEFAULT_LIGHT_BRIGHTNESS = 20;
export const DEFAULT_DARK_BRIGHTNESS = 90;

export function applyThemeDom(theme: ThemeMode, brightness?: number): void {
  if (typeof document === "undefined") return;
  const fallback = theme === "light" ? DEFAULT_LIGHT_BRIGHTNESS : DEFAULT_DARK_BRIGHTNESS;
  const pct = Math.max(0, Math.min(100, Math.round(brightness ?? fallback)));
  const t = pct / 100;
  const root = document.documentElement;
  root.dataset.theme = theme;

  if (theme === "light") {
    const bg = lerpRgb([228, 215, 194], [255, 253, 248], t);
    const surface = lerpRgb([241, 232, 216], [255, 255, 255], t);
    const surface2 = lerpRgb([221, 206, 183], [247, 240, 228], t);
    const line = lerpRgb([201, 184, 158], [234, 222, 204], t);
    const fg = lerpRgb([34, 24, 17], [24, 16, 10], t);
    const muted = lerpRgb([96, 80, 64], [114, 96, 78], t);

    root.style.setProperty("--color-bg", rgbCss(bg));
    root.style.setProperty("--color-surface", rgbCss(surface));
    root.style.setProperty("--color-surface-2", rgbCss(surface2));
    root.style.setProperty("--color-line", rgbCss(line));
    root.style.setProperty("--color-fg", rgbCss(fg));
    root.style.setProperty("--color-muted", rgbCss(muted));
    root.style.setProperty("--glass-bg", rgbaCss(bg, 0.88));
    root.style.setProperty("--surface-glass", rgbaCss(surface, 0.92));
    root.style.setProperty("--dock-bg", "rgba(28, 20, 15, 0.94)");
  } else {
    const bg = lerpRgb([11, 8, 6], [56, 45, 37], t);
    const surface = lerpRgb([21, 16, 12], [72, 58, 48], t);
    const surface2 = lerpRgb([31, 24, 18], [87, 71, 59], t);
    const line = lerpRgb([45, 35, 28], [108, 90, 76], t);
    const fg = lerpRgb([243, 234, 221], [255, 250, 242], t);
    const muted = lerpRgb([168, 152, 136], [206, 190, 173], t);

    root.style.setProperty("--color-bg", rgbCss(bg));
    root.style.setProperty("--color-surface", rgbCss(surface));
    root.style.setProperty("--color-surface-2", rgbCss(surface2));
    root.style.setProperty("--color-line", rgbCss(line));
    root.style.setProperty("--color-fg", rgbCss(fg));
    root.style.setProperty("--color-muted", rgbCss(muted));
    root.style.setProperty("--glass-bg", rgbaCss(bg, 0.84));
    root.style.setProperty("--surface-glass", rgbaCss(surface, 0.88));
    root.style.setProperty("--dock-bg", "rgba(16, 11, 8, 0.95)");
  }

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme === "light" ? "#fbf7ef" : "#231b16");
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
  havanAt: number;
  setHavanAt: (n: number) => void;
  fontScale: number;
  setFontScale: (n: number) => void;
  jaap: number;
  rounds: number;
  tap: () => void;
  resetJaap: () => void;
  dhyanSessions: number;
  dhyanMinutes: number;
  recordDhyan: (minutes: number) => void;
  city: CityId;
  setCity: (city: CityId) => void;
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
      setActiveFontId: (activeFontId) => set({ activeFontId }),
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
      name: "jambh-vaani",
      skipHydration: true,
      version: 3,
      migrate: (persisted, version) => {
        if (!persisted || typeof persisted !== "object") return persisted as Vault;
        const p = persisted as Partial<Vault>;
        const lightB = DEFAULT_LIGHT_BRIGHTNESS;
        const darkB = DEFAULT_DARK_BRIGHTNESS;
        const activeTheme: ThemeMode =
          version < 3 ? "light" : p.theme === "dark" ? "dark" : "light";
        return {
          ...p,
          theme: activeTheme,
          lightBrightness: lightB,
          darkBrightness: darkB,
          brightness: activeTheme === "light" ? lightB : darkB,
        } as Vault;
      },
      onRehydrateStorage: () => (state) => {
        if (state?.theme) {
          const b = state.theme === "light" ? state.lightBrightness : state.darkBrightness;
          applyThemeDom(state.theme, b);
        }
      },
      partialize: (s) => ({
        favorites: s.favorites,
        havanAt: s.havanAt,
        fontScale: s.fontScale,
        jaap: s.jaap,
        rounds: s.rounds,
        dhyanSessions: s.dhyanSessions,
        dhyanMinutes: s.dhyanMinutes,
        city: s.city,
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
