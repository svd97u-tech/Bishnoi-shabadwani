import { useCallback, useEffect, useState } from "react";
import { isOfflineBundleOrigin, REMOTE_SYNC_ORIGIN } from "@/lib/remote-sync";
import { APP_BUILD_VERSION } from "@/lib/settings-info";

export type ApkReleaseMeta = {
  tag: string;
  name: string;
  url: string;
  sizeMb: string | null;
};

export type InstalledAppInfo = {
  isNative: boolean;
  versionName: string;
  versionCode: number | null;
};

type ShabadwaniNativeGlobal = {
  ShabadwaniNative?: {
    downloadApk?: (url: string, fileName: string, title: string) => boolean;
    getAppVersion?: () => string;
  };
};

export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/i, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va !== vb) return va > vb ? 1 : -1;
  }
  return 0;
}

export function isNewerVersion(latestTag: string, currentVersion: string): boolean {
  const cleanLatest = latestTag.replace(/^v/i, "");
  const cleanCurrent = currentVersion.replace(/^v/i, "");
  const lParts = cleanLatest.split(".").map((x) => Number.parseInt(x, 10) || 0);
  const cParts = cleanCurrent.split(".").map((x) => Number.parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    const l = lParts[i] ?? 0;
    const c = cParts[i] ?? 0;
    if (l !== c) return l > c;
  }
  return false;
}

export function readInstalledAppInfo(): InstalledAppInfo {
  if (typeof window === "undefined") {
    return { isNative: false, versionName: APP_BUILD_VERSION, versionCode: null };
  }
  const bridge = (window as ShabadwaniNativeGlobal).ShabadwaniNative;
  if (bridge?.getAppVersion) {
    try {
      const parsed = JSON.parse(bridge.getAppVersion()) as {
        versionName?: string;
        versionCode?: number;
      };
      if (parsed.versionName) {
        return {
          isNative: true,
          versionName: parsed.versionName,
          versionCode: typeof parsed.versionCode === "number" ? parsed.versionCode : null,
        };
      }
    } catch {
      return { isNative: true, versionName: APP_BUILD_VERSION, versionCode: null };
    }
  }
  return {
    isNative: isOfflineBundleOrigin(),
    versionName: APP_BUILD_VERSION,
    versionCode: null,
  };
}

export async function fetchLatestApkMeta(): Promise<ApkReleaseMeta | null> {
  if (typeof window === "undefined") return null;
  const metaUrl = isOfflineBundleOrigin()
    ? `${REMOTE_SYNC_ORIGIN}/api/apk?meta=1&ts=${Date.now()}`
    : `/api/apk?meta=1&ts=${Date.now()}`;
  try {
    const res = await fetch(metaUrl, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      tag?: string;
      name?: string;
      url?: string;
      sizeMb?: string | null;
    };
    if (!data?.ok) return null;
    return {
      tag: data.tag ?? "latest",
      name: data.name ?? "Bishnoi-Shabadwani.apk",
      url: data.url ?? `${REMOTE_SYNC_ORIGIN}/api/apk`,
      sizeMb: data.sizeMb ?? null,
    };
  } catch {
    return null;
  }
}

export function useApkUpdater() {
  const [release, setRelease] = useState<ApkReleaseMeta>({
    tag: `v${APP_BUILD_VERSION}`,
    name: `Bishnoi-Shabadwani-v${APP_BUILD_VERSION}.apk`,
    url: `${REMOTE_SYNC_ORIGIN}/api/apk`,
    sizeMb: null,
  });
  const [installed, setInstalled] = useState<InstalledAppInfo>(() => ({
    isNative: false,
    versionName: APP_BUILD_VERSION,
    versionCode: null,
  }));
  const [checking, setChecking] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const checkNow = useCallback(async () => {
    setChecking(true);
    try {
      const fresh = await fetchLatestApkMeta();
      if (fresh) setRelease(fresh);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    setInstalled(readInstalledAppInfo());
    void checkNow();

    const onNativeProgress = (ev: Event) => {
      const detail = (ev as CustomEvent<{ pct?: number; done?: boolean; error?: string }>).detail;
      if (!detail) return;
      if (detail.error) {
        setDownloading(false);
        setProgress(null);
        setError(detail.error);
        return;
      }
      if (typeof detail.pct === "number" && detail.pct >= 0) {
        setProgress(detail.pct);
      }
      if (detail.done) {
        setDownloading(false);
        setProgress(100);
        setStatus("APK Downloads फ़ोल्डर में सहेजा गया — फ़ाइल खोलकर इंस्टॉल करें ✓");
      }
    };
    window.addEventListener("shabadwani-apk-progress", onNativeProgress);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void checkNow();
      }
    };
    const onFocus = () => void checkNow();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("shabadwani-apk-progress", onNativeProgress);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [checkNow]);

  const startDownload = useCallback(async () => {
    setError("");
    setStatus("");
    const bridge = (window as ShabadwaniNativeGlobal).ShabadwaniNative;
    if (bridge?.downloadApk) {
      setDownloading(true);
      setProgress(1);
      const ok = bridge.downloadApk(
        release.url,
        release.name,
        `बिश्नोई शब्दवाणी ${release.tag}`,
      );
      if (ok) return;
      setDownloading(false);
      setProgress(null);
    }

    const endpoint = isOfflineBundleOrigin() ? `${REMOTE_SYNC_ORIGIN}/api/apk` : "/api/apk";
    setDownloading(true);
    setProgress(0);
    try {
      const res = await fetch(endpoint);
      if (!res.ok) throw new Error("Proxy download failed");
      const total = Number(res.headers.get("content-length") ?? 0);
      const reader = res.body?.getReader();
      let blob: Blob;
      if (!reader) {
        blob = await res.blob();
      } else {
        const chunks: BlobPart[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            if (total > 0) {
              setProgress(Math.min(100, Math.round((received / total) * 100)));
            }
          }
        }
        blob = new Blob(chunks, { type: "application/vnd.android.package-archive" });
      }
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = release.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
      setProgress(100);
      setStatus("APK डाउनलोड पूरा हुआ — फ़ाइल खोलकर इंस्टॉल करें ✓");
    } catch {
      // Seamless fallback to direct asset URL if serverless stream hits size/network cap
      if (release.url.startsWith("https://")) {
        const a = document.createElement("a");
        a.href = release.url;
        a.download = release.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setStatus("APK डाउनलोड प्रारंभ हो गया है ✓");
      } else {
        setError("इंटरनेट की जाँच करें और पुनः प्रयास करें।");
      }
    } finally {
      setDownloading(false);
    }
  }, [release]);

  const hasUpdate = isNewerVersion(release.tag, installed.versionName);

  return {
    release,
    installed,
    hasUpdate,
    checking,
    downloading,
    progress,
    status,
    error,
    checkNow,
    startDownload,
  };
}
