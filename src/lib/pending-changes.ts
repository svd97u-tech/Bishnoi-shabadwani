import { useCallback, useEffect, useState } from "react";
import { isOfflineBundleOrigin, REMOTE_SYNC_ORIGIN, syncFromRemoteServer } from "@/lib/remote-sync";
import type { SharedCategory } from "@/lib/shared-texts";

const PENDING_EVENT = "jv-central-pending-updated";

export type PendingChange =
  | {
      uid: string;
      summary: string;
      sectionLabel?: string;
      previous?: unknown;
      createdAt: number;
      kind: "shabad";
      id: number;
      opening: string;
      text: string;
      reset?: boolean;
    }
  | {
      uid: string;
      summary: string;
      sectionLabel?: string;
      previous?: unknown;
      createdAt: number;
      kind: "piece";
      section: SharedCategory;
      id: string;
      category: string;
      title: string;
      note: string;
      text: string;
      hidden?: boolean;
      reset?: boolean;
    }
  | {
      uid: string;
      summary: string;
      sectionLabel?: string;
      previous?: unknown;
      createdAt: number;
      kind: "shared_add";
      category: SharedCategory;
      title: string;
      text: string;
      subCategory?: string;
      note?: string;
    }
  | {
      uid: string;
      summary: string;
      sectionLabel?: string;
      previous?: unknown;
      createdAt: number;
      kind: "shared_update";
      id: number;
      category: SharedCategory;
      title: string;
      text: string;
      subCategory?: string;
      note?: string;
    }
  | {
      uid: string;
      summary: string;
      sectionLabel?: string;
      previous?: unknown;
      createdAt: number;
      kind: "shared_delete";
      id: number;
      category: SharedCategory;
    }
  | {
      uid: string;
      summary: string;
      sectionLabel?: string;
      previous?: unknown;
      createdAt: number;
      kind: "site_config";
      configKey: string;
      payload?: unknown;
      reset?: boolean;
    };

export type NewPendingChange =
  | Omit<Extract<PendingChange, { kind: "shabad" }>, "uid" | "createdAt">
  | Omit<Extract<PendingChange, { kind: "piece" }>, "uid" | "createdAt">
  | Omit<Extract<PendingChange, { kind: "shared_add" }>, "uid" | "createdAt">
  | Omit<Extract<PendingChange, { kind: "shared_update" }>, "uid" | "createdAt">
  | Omit<Extract<PendingChange, { kind: "shared_delete" }>, "uid" | "createdAt">
  | Omit<Extract<PendingChange, { kind: "site_config" }>, "uid" | "createdAt">;

let cachedPending: PendingChange[] = [];

function pendingEndpoint(): string {
  return isOfflineBundleOrigin() ? `${REMOTE_SYNC_ORIGIN}/api/pending` : "/api/pending";
}

async function postPendingApi<T extends { ok: boolean; error?: string }>(
  body: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(pendingEndpoint(), {
    method: "POST",
    mode: "cors",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as T | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `अनुरोध विफल (${res.status})`);
  }
  return data;
}

function notifyPendingUpdated(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PENDING_EVENT));
  }
}

export async function verifyDeveloperPinRemote(pin: string): Promise<boolean> {
  const res = await fetch(pendingEndpoint(), {
    method: "POST",
    mode: "cors",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "verify_admin", pin }),
  });
  if (!res.ok) return false;
  const data = (await res.json().catch(() => null)) as { ok?: boolean } | null;
  return Boolean(data?.ok);
}

export async function verifyApprovePinRemote(approvePin: string): Promise<boolean> {
  const res = await fetch(pendingEndpoint(), {
    method: "POST",
    mode: "cors",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "verify_approve", approvePin }),
  });
  if (!res.ok) return false;
  const data = (await res.json().catch(() => null)) as { ok?: boolean } | null;
  return Boolean(data?.ok);
}

export async function changeApprovePinRemote(
  currentApprovePin: string,
  nextApprovePin: string,
): Promise<void> {
  await postPendingApi<{ ok: boolean; error?: string }>({
    action: "change_approve_pin",
    currentApprovePin,
    nextApprovePin,
  });
}

export async function fetchPendingChanges(creds: {
  adminPin?: string;
  approvePin?: string;
}): Promise<PendingChange[]> {
  if (!creds.adminPin && !creds.approvePin) {
    cachedPending = [];
    notifyPendingUpdated();
    return [];
  }
  const data = await postPendingApi<{ ok: boolean; items?: PendingChange[]; error?: string }>({
    action: "list",
    pin: creds.adminPin ?? "",
    approvePin: creds.approvePin ?? "",
  });
  cachedPending = Array.isArray(data.items) ? data.items : [];
  notifyPendingUpdated();
  return cachedPending;
}

export async function commitOrStageChange(
  change: NewPendingChange,
  { adminPin, approvePin }: { adminPin: string; approvePin: string },
): Promise<{ staged: boolean; message: string }> {
  if (approvePin) {
    await postPendingApi<{ ok: boolean; error?: string }>({
      action: "commit",
      pin: adminPin,
      approvePin,
      change,
    });
    await syncFromRemoteServer(true).catch(() => false);
    await fetchPendingChanges({ adminPin, approvePin }).catch(() => cachedPending);
    return { staged: false, message: "परिवर्तन लाइव पब्लिश हो गया ✓" };
  }

  await postPendingApi<{ ok: boolean; uid?: string; error?: string }>({
    action: "stage",
    pin: adminPin,
    change,
  });
  await fetchPendingChanges({ adminPin, approvePin }).catch(() => cachedPending);
  return {
    staged: true,
    message:
      "बदलाव केंद्रीकृत प्रतीक्षारत कतार में जुड़ गया — किसी भी फ़ोन से सहयोग -> 'अप्रूव चेंजेज' में पासवर्ड डालकर लाइव करें ✓",
  };
}

export async function removeCentralPendingChange(
  uid: string,
  creds: { adminPin?: string; approvePin?: string },
): Promise<void> {
  await postPendingApi<{ ok: boolean; error?: string }>({
    action: "remove",
    uid,
    pin: creds.adminPin ?? "",
    approvePin: creds.approvePin ?? "",
  });
  cachedPending = cachedPending.filter((item) => item.uid !== uid);
  notifyPendingUpdated();
}

export async function approvePendingChangesRemote(
  approvePin: string,
  uid?: string,
): Promise<number> {
  const data = await postPendingApi<{ ok: boolean; approvedCount?: number; error?: string }>({
    action: "approve",
    approvePin,
    uid,
  });
  cachedPending = uid ? cachedPending.filter((item) => item.uid !== uid) : [];
  notifyPendingUpdated();
  await syncFromRemoteServer(true).catch(() => false);
  return Number(data.approvedCount ?? 0);
}

export function usePendingChanges(creds: { adminPin?: string; approvePin?: string }): {
  pending: PendingChange[];
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  remove: (uid: string) => Promise<void>;
} {
  const [pending, setPending] = useState<PendingChange[]>(cachedPending);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const adminPin = creds.adminPin ?? "";
  const approvePin = creds.approvePin ?? "";

  const refresh = useCallback(async () => {
    if (!adminPin && !approvePin) {
      cachedPending = [];
      setPending([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const list = await fetchPendingChanges({ adminPin, approvePin });
      setPending(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "प्रतीक्षारत बदलाव लोड नहीं हो सके।");
    } finally {
      setLoading(false);
    }
  }, [adminPin, approvePin]);

  useEffect(() => {
    void refresh();
    const onLocalSync = () => setPending(cachedPending);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener(PENDING_EVENT, onLocalSync);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(PENDING_EVENT, onLocalSync);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const remove = useCallback(
    async (uid: string) => {
      await removeCentralPendingChange(uid, { adminPin, approvePin });
      setPending(cachedPending);
    },
    [adminPin, approvePin],
  );

  return { pending, loading, error, refresh, remove };
}
