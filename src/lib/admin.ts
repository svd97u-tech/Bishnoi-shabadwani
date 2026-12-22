import { useEffect, useState } from "react";

const ADMIN_KEY = "bishnoi-shabadwani-dev-pin-v1";
const APPROVE_PIN_KEY = "bishnoi-shabadwani-approve-pin-persist-v1";
const LIVE_APPROVAL_KEY = "bishnoi-shabadwani-live-approval-on-v1";
const ADMIN_EVENT = "shabadwani-admin-pin-change";

function readSessionValue(key: string): string {
  if (typeof window === "undefined") return "";
  try {
    return sessionStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeSessionValue(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event(ADMIN_EVENT));
}

function readLocalValue(key: string): string {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeLocalValue(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event(ADMIN_EVENT));
}

export function readStoredAdminPin(): string {
  return readSessionValue(ADMIN_KEY);
}

export function storeAdminPin(pin: string): void {
  writeSessionValue(ADMIN_KEY, pin);
}

export function readStoredApprovePinRaw(): string {
  return readLocalValue(APPROVE_PIN_KEY) || readSessionValue("bishnoi-shabadwani-approve-pin-v1");
}

export function readLiveApprovalEnabled(): boolean {
  const flag = readLocalValue(LIVE_APPROVAL_KEY);
  const rawPin = readStoredApprovePinRaw();
  if (!rawPin) return false;
  // Once unlocked, default ON unless explicitly turned OFF ("0")
  return flag !== "0";
}

export function readStoredApprovePin(): string {
  return readLiveApprovalEnabled() ? readStoredApprovePinRaw() : "";
}

export function storeApprovePin(pin: string): void {
  if (pin) {
    writeLocalValue(APPROVE_PIN_KEY, pin);
    writeLocalValue(LIVE_APPROVAL_KEY, "1");
  } else {
    writeLocalValue(LIVE_APPROVAL_KEY, "0");
  }
}

export function setLiveApprovalState(enabled: boolean): void {
  writeLocalValue(LIVE_APPROVAL_KEY, enabled ? "1" : "0");
}

export function clearStoredApprovePinCompletely(): void {
  writeLocalValue(APPROVE_PIN_KEY, "");
  writeLocalValue(LIVE_APPROVAL_KEY, "0");
  writeSessionValue("bishnoi-shabadwani-approve-pin-v1", "");
}

export function useDeveloperPin() {
  const [pin, setPin] = useState("");
  const [savedApprovePin, setSavedApprovePin] = useState("");
  const [liveApprovalEnabled, setLiveApprovalEnabled] = useState(false);

  useEffect(() => {
    const sync = () => {
      setPin(readStoredAdminPin());
      setSavedApprovePin(readStoredApprovePinRaw());
      setLiveApprovalEnabled(readLiveApprovalEnabled());
    };
    sync();
    window.addEventListener(ADMIN_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ADMIN_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const activeApprovePin = liveApprovalEnabled && savedApprovePin ? savedApprovePin : "";

  return {
    adminPin: pin,
    setAdminPin: storeAdminPin,
    clearAdminPin: () => storeAdminPin(""),
    approvePin: activeApprovePin,
    savedApprovePin,
    liveApprovalEnabled,
    setLiveApproval: setLiveApprovalState,
    setApprovePin: storeApprovePin,
    clearApprovePin: clearStoredApprovePinCompletely,
  };
}
