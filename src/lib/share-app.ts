/**
 * Shared cross-platform App Share utility.
 * Opens the native Android System Share Sheet via `window.ShabadwaniNative.shareContent`
 * inside the Capacitor APK, falls back to Web Share API in supported browsers,
 * and only copies to clipboard on desktop environments lacking a native share menu.
 */
export const SHARE_TITLE = "बिश्नोई शब्दवाणी";
export const SHARE_TEXT =
  "श्री गुरु जम्भेश्वर भगवान की शब्दवाणी (120 शब्द), मंत्र, आरती, 29 नियम, पंचांग व जाप —";
export const SHARE_URL = "https://bishnoi-shabadwani.vercel.app";

export async function shareAppContent(): Promise<"native" | "web" | "copied" | "cancelled"> {
  if (typeof window === "undefined") return "cancelled";

  const bridge = (
    window as unknown as {
      ShabadwaniNative?: {
        shareContent?: (title: string, text: string, url: string) => boolean;
      };
    }
  ).ShabadwaniNative;

  if (typeof bridge?.shareContent === "function") {
    try {
      const ok = bridge.shareContent(SHARE_TITLE, SHARE_TEXT, SHARE_URL);
      if (ok) return "native";
    } catch {
      // fall through to web share
    }
  }

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: SHARE_TITLE,
        text: SHARE_TEXT,
        url: SHARE_URL,
      });
      return "web";
    } catch {
      return "cancelled";
    }
  }

  if (typeof navigator !== "undefined" && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(`${SHARE_TEXT} ${SHARE_URL}`);
      return "copied";
    } catch {
      return "cancelled";
    }
  }

  return "cancelled";
}
