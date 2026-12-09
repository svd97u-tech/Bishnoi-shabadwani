import { useEffect, useState } from "react";

const ADMIN_KEY = "bishnoi-shabadwani-dev-pin-v1";
const APPROVE_KEY = "bishnoi-shabadwani-approve-pin-v1";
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

export function readStoredAdminPin(): string {
  return readSessionValue(ADMIN_KEY);
}

export function storeAdminPin(pin: string): void {
  writeSessionValue(ADMIN_KEY, pin);
  if (!pin) writeSessionValue(APPROVE_KEY, "");
}

export function readStoredApprovePin(): string {
  return readSessionValue(APPROVE_KEY);
}

export function storeApprovePin(pin: string): void {
  writeSessionValue(APPROVE_KEY, pin);
}

export function useDeveloperPin() {
  const [pin, setPin] = useState("");
  const [approvePin, setApprove] = useState("");

  useEffect(() => {
    setPin(readStoredAdminPin());
    setApprove(readStoredApprovePin());
    const sync = () => {
      setPin(readStoredAdminPin());
      setApprove(readStoredApprovePin());
    };
    window.addEventListener(ADMIN_EVENT, sync);
    return () => window.removeEventListener(ADMIN_EVENT, sync);
  }, []);

  return {
    adminPin: pin,
    setAdminPin: storeAdminPin,
    clearAdminPin: () => storeAdminPin(""),
    approvePin,
    setApprovePin: storeApprovePin,
    clearApprovePin: () => storeApprovePin(""),
  };
}
