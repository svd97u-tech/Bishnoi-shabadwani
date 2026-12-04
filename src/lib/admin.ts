import { useEffect, useState } from "react";

const ADMIN_KEY = "jambh-vaani-dev-pin-v2";
const ADMIN_EVENT = "jambh-admin-pin-change";

export function readStoredAdminPin(): string {
  if (typeof window === "undefined") return "";
  try {
    return sessionStorage.getItem(ADMIN_KEY) ?? "";
  } catch {
    return "";
  }
}

export function storeAdminPin(pin: string): void {
  if (typeof window === "undefined") return;
  try {
    if (pin) sessionStorage.setItem(ADMIN_KEY, pin);
    else sessionStorage.removeItem(ADMIN_KEY);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event(ADMIN_EVENT));
}

export function useDeveloperPin() {
  const [pin, setPin] = useState("");

  useEffect(() => {
    setPin(readStoredAdminPin());
    const sync = () => setPin(readStoredAdminPin());
    window.addEventListener(ADMIN_EVENT, sync);
    return () => window.removeEventListener(ADMIN_EVENT, sync);
  }, []);

  return {
    adminPin: pin,
    setAdminPin: storeAdminPin,
    clearAdminPin: () => storeAdminPin(""),
  };
}
