import type { Shabad } from "@/data/content";
import { getSiteConfig } from "@/lib/developer";
import {
  HOME_LS_KEY,
  isOfflineBundleOrigin,
  readLocalJson,
  SHABAD_LS_KEY,
  SYNC_EVENT,
  syncFromRemoteServer,
  writeLocalJson,
} from "@/lib/remote-sync";
import { listShabadOverrides } from "@/lib/shared-texts";

let cachedRows: Shabad[] | null = null;
let inflight: Promise<Shabad[]> | null = null;
let cachedAt = 0;
const TTL_MS = 5 * 60 * 1000;
const listeners = new Set<(rows: Shabad[]) => void>();

function notify(rows: Shabad[]): void {
  for (const cb of listeners) cb(rows);
}

export function subscribeShabadOverrides(cb: (rows: Shabad[]) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function refreshShabadOverrides(): Promise<Shabad[]> {
  if (isOfflineBundleOrigin()) {
    if (!inflight) {
      inflight = syncFromRemoteServer()
        .then(() => {
          const rows = readLocalJson<Shabad[]>(SHABAD_LS_KEY) ?? [];
          cachedRows = rows;
          cachedAt = Date.now();
          notify(rows);
          return rows;
        })
        .finally(() => {
          inflight = null;
        });
    }
    return inflight;
  }

  if (!inflight) {
    inflight = listShabadOverrides()
      .then((rows) => {
        cachedRows = rows;
        cachedAt = Date.now();
        writeLocalJson(SHABAD_LS_KEY, rows);
        notify(rows);
        return rows;
      })
      .catch(() => {
        if (!cachedRows) cachedRows = readLocalJson<Shabad[]>(SHABAD_LS_KEY);
        return cachedRows ?? [];
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export function getCachedShabadOverrides(): Promise<Shabad[]> {
  if (typeof window === "undefined") {
    return listShabadOverrides().catch(() => []);
  }
  if (!cachedRows) {
    cachedRows = readLocalJson<Shabad[]>(SHABAD_LS_KEY);
  }
  const now = Date.now();
  if (cachedRows && now - cachedAt < TTL_MS) {
    return Promise.resolve(cachedRows);
  }
  void refreshShabadOverrides();
  return Promise.resolve(cachedRows ?? []);
}

export function invalidateShabadOverridesCache(): void {
  cachedRows = null;
  inflight = null;
  cachedAt = 0;
}

// Home layout cache (stale-while-revalidate + localStorage offline fallback)
let homeLayoutRaw: string | null = null;
let homeLayoutLoaded = false;
let homeLayoutInflight: Promise<string | null> | null = null;
let homeLayoutAt = 0;
const homeListeners = new Set<(raw: string | null) => void>();

export function subscribeHomeLayout(cb: (raw: string | null) => void): () => void {
  homeListeners.add(cb);
  return () => {
    homeListeners.delete(cb);
  };
}

export function setCachedHomeLayout(raw: string | null): void {
  homeLayoutRaw = raw;
  homeLayoutLoaded = true;
  homeLayoutAt = Date.now();
  writeLocalJson(HOME_LS_KEY, raw);
}

export function refreshHomeLayout(): Promise<string | null> {
  if (isOfflineBundleOrigin()) {
    if (!homeLayoutInflight) {
      homeLayoutInflight = syncFromRemoteServer()
        .then(() => {
          homeLayoutRaw = readLocalJson<string | null>(HOME_LS_KEY);
          homeLayoutLoaded = true;
          homeLayoutAt = Date.now();
          for (const cb of homeListeners) cb(homeLayoutRaw);
          return homeLayoutRaw;
        })
        .finally(() => {
          homeLayoutInflight = null;
        });
    }
    return homeLayoutInflight;
  }

  if (!homeLayoutInflight) {
    homeLayoutInflight = getSiteConfig({ data: { key: "home_layout" } })
      .then((raw) => {
        homeLayoutRaw = raw;
        homeLayoutLoaded = true;
        homeLayoutAt = Date.now();
        writeLocalJson(HOME_LS_KEY, raw);
        for (const cb of homeListeners) cb(raw);
        return raw;
      })
      .catch(() => {
        if (!homeLayoutLoaded) {
          homeLayoutRaw = readLocalJson<string | null>(HOME_LS_KEY);
          homeLayoutLoaded = true;
        }
        return homeLayoutRaw;
      })
      .finally(() => {
        homeLayoutInflight = null;
      });
  }
  return homeLayoutInflight;
}

export function getCachedHomeLayout(): Promise<string | null> {
  if (typeof window === "undefined") {
    return getSiteConfig({ data: { key: "home_layout" } }).catch(() => null);
  }
  if (!homeLayoutLoaded) {
    homeLayoutRaw = readLocalJson<string | null>(HOME_LS_KEY);
    homeLayoutLoaded = true;
  }
  if (homeLayoutAt > 0 && Date.now() - homeLayoutAt < TTL_MS) {
    return Promise.resolve(homeLayoutRaw);
  }
  void refreshHomeLayout();
  return Promise.resolve(homeLayoutRaw);
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    void refreshShabadOverrides();
    void refreshHomeLayout();
  });
  window.addEventListener(SYNC_EVENT, () => {
    cachedRows = readLocalJson<Shabad[]>(SHABAD_LS_KEY);
    cachedAt = Date.now();
    if (cachedRows) notify(cachedRows);

    homeLayoutRaw = readLocalJson<string | null>(HOME_LS_KEY);
    homeLayoutLoaded = true;
    homeLayoutAt = Date.now();
    for (const cb of homeListeners) cb(homeLayoutRaw);
  });
}
