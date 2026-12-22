import type { Shabad } from "@/data/content";
import { getSiteConfig, type PieceOverride } from "@/lib/developer";
import type { SharedCategory, SharedText } from "@/lib/shared-texts";

export const REMOTE_SYNC_ORIGIN = "https://bishnoi-shabadwani.vercel.app";
export const SYNC_EVENT = "jv-remote-synced";

export const SHABAD_LS_KEY = "jv_v4_shabad_overrides";
export const HOME_LS_KEY = "jv_v4_home_layout";
export const COLLECTION_LS_PREFIX = "jv_v4_col_";
export const SETTINGS_LS_KEY = "jv_v4_settings_info";
export const SITE_CFG_LS_PREFIX = "jv_v4_sitecfg_";

export type SyncedCollectionBundle = {
  kind: SharedCategory;
  overrides: Record<string, PieceOverride>;
  customRows: SharedText[];
  savedOrder: string[] | null;
};

type RemoteSyncPayload = {
  ok?: boolean;
  shabadOverrides?: Shabad[];
  collections?: Partial<Record<SharedCategory, SyncedCollectionBundle>>;
  siteConfigs?: Record<string, string>;
};

export function isOfflineBundleOrigin(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  const { protocol, hostname, port } = window.location;
  if (protocol === "capacitor:" || protocol === "file:") return true;
  // Capacitor serves local assets at https://localhost (portless)
  return hostname === "localhost" && !port;
}

export function readLocalJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeLocalJson(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function subscribeRemoteSync(cb: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(SYNC_EVENT, cb);
  return () => window.removeEventListener(SYNC_EVENT, cb);
}

let syncInflight: Promise<boolean> | null = null;
let lastSyncedAt = 0;
const SYNC_COOLDOWN_MS = 30_000;

function normalizeOmText(s: string): string {
  return s
    .replace(/ओउम्|ओउम/g, "ओ३म्")
    .replace(/ॐ/g, "ओ३म्")
    .replace(/(^|[\s।॥,("'\u2014\u2013-])ओं(?=$|[\s।॥,)"'\u2014\u2013-])/gm, "$1ओ३म्");
}

function normalizeCollectionBundle(bundle: SyncedCollectionBundle): SyncedCollectionBundle {
  const nextOverrides: Record<string, PieceOverride> = {};
  for (const [k, v] of Object.entries(bundle.overrides || {})) {
    nextOverrides[k] = {
      ...v,
      title: typeof v.title === "string" ? normalizeOmText(v.title) : v.title,
      text: typeof v.text === "string" ? normalizeOmText(v.text) : v.text,
    };
  }
  const nextCustom = Array.isArray(bundle.customRows)
    ? bundle.customRows.map((r) => ({
        ...r,
        title: typeof r.title === "string" ? normalizeOmText(r.title) : r.title,
        text: typeof r.text === "string" ? normalizeOmText(r.text) : r.text,
      }))
    : [];
  return { ...bundle, overrides: nextOverrides, customRows: nextCustom };
}

export function syncFromRemoteServer(force = false): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return Promise.resolve(false);
  }
  if (!force && lastSyncedAt > 0 && Date.now() - lastSyncedAt < SYNC_COOLDOWN_MS) {
    return Promise.resolve(true);
  }
  if (syncInflight) return syncInflight;

  syncInflight = (async () => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 6500);
    try {
      const res = await fetch(`${REMOTE_SYNC_ORIGIN}/api/sync`, {
        method: "GET",
        mode: "cors",
        cache: "no-store",
        signal: ctrl.signal,
      });
      if (!res.ok) return false;
      const payload = (await res.json()) as RemoteSyncPayload;
      if (!payload || payload.ok === false) return false;

      if (Array.isArray(payload.shabadOverrides)) {
        writeLocalJson(
          SHABAD_LS_KEY,
          payload.shabadOverrides.map((s) => ({
            ...s,
            opening: typeof s.opening === "string" ? normalizeOmText(s.opening) : s.opening,
            text: typeof s.text === "string" ? normalizeOmText(s.text) : s.text,
          })),
        );
      }
      if (payload.collections && typeof payload.collections === "object") {
        for (const [kind, bundle] of Object.entries(payload.collections)) {
          if (bundle) {
            writeLocalJson(`${COLLECTION_LS_PREFIX}${kind}`, normalizeCollectionBundle(bundle));
          }
        }
      }
      if (payload.siteConfigs && typeof payload.siteConfigs === "object") {
        for (const [k, rawVal] of Object.entries(payload.siteConfigs)) {
          if (typeof rawVal === "string") {
            writeLocalJson(`${SITE_CFG_LS_PREFIX}${k}`, rawVal);
          }
        }
        if (typeof payload.siteConfigs.home_layout === "string") {
          writeLocalJson(HOME_LS_KEY, payload.siteConfigs.home_layout);
        }
        if (typeof payload.siteConfigs.about_sahayog_info === "string") {
          writeLocalJson(SETTINGS_LS_KEY, payload.siteConfigs.about_sahayog_info);
        }
      }

      lastSyncedAt = Date.now();
      window.dispatchEvent(new CustomEvent(SYNC_EVENT));
      return true;
    } catch {
      return false;
    } finally {
      window.clearTimeout(timer);
      syncInflight = null;
    }
  })();

  return syncInflight;
}

export async function getSiteConfigCached(key: string): Promise<string | null> {
  if (typeof window === "undefined") {
    return getSiteConfig({ data: { key } }).catch(() => null);
  }
  const local = readLocalJson<string>(`${SITE_CFG_LS_PREFIX}${key}`);
  if (isOfflineBundleOrigin()) {
    // Non-blocking stale-while-revalidate so tapping Settings/Home never stalls on network
    void syncFromRemoteServer();
    return local;
  }
  if (local !== null) {
    void getSiteConfig({ data: { key } })
      .then((raw) => {
        if (raw != null) writeLocalJson(`${SITE_CFG_LS_PREFIX}${key}`, raw);
      })
      .catch(() => undefined);
    return local;
  }
  try {
    const raw = await getSiteConfig({ data: { key } });
    if (raw != null) {
      writeLocalJson(`${SITE_CFG_LS_PREFIX}${key}`, raw);
    }
    return raw;
  } catch {
    return local;
  }
}

if (typeof window !== "undefined" && isOfflineBundleOrigin()) {
  window.setTimeout(() => {
    void syncFromRemoteServer(true);
  }, 350);
  window.addEventListener("online", () => {
    void syncFromRemoteServer(true);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      void syncFromRemoteServer(false);
    }
  });
}
