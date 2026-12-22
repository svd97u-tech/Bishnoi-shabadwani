import { useEffect, useState } from "react";
import { shabadSaar } from "@/data/shabad-saar";
import { getSiteConfigCached, subscribeRemoteSync } from "@/lib/remote-sync";

export const SHABAD_SAAR_KEY = "shabad_saar_overrides";
export const JAAP_CONFIG_KEY = "jaap_config";
export const APP_BRANDING_KEY = "app_branding";

export type JaapConfig = {
  malaBadge: string;
  malaHeading: string;
  malaHint: string;
  dhyanBadge: string;
  dhyanHeading: string;
  focusMantras: string[];
};

export const DEFAULT_JAAP_CONFIG: JaapConfig = {
  malaBadge: "जाप माला",
  malaHeading: "विष्णु विष्णु",
  malaHint: "108 मनके · गोले को स्पर्श करें या स्पेस दबाएँ",
  dhyanBadge: "ध्यान सत्र",
  dhyanHeading: "ध्यान साधना",
  focusMantras: ["मौन ध्यान (निःशब्द)", "विष्णु विष्णु"],
};

export type AppBrandingConfig = {
  splashTitle: string;
  splashMantra: string;
  disclaimerTitle: string;
  disclaimerBody: string;
};

export const DEFAULT_APP_BRANDING: AppBrandingConfig = {
  splashTitle: "शब्दवाणी",
  splashMantra: "॥ विष्णु विष्णु तू भण रे प्राणी ॥",
  disclaimerTitle: "अस्वीकरण एवं कॉपीराइट सूचना",
  disclaimerBody:
    "इस एप्लिकेशन में प्रस्तुत शब्दवाणी, मंत्र, आरती, भजन, साखियाँ एवं ऐतिहासिक सामग्री सार्वजनिक डोमेन, पारंपरिक ग्रंथों तथा स्वैच्छिक सामुदायिक योगदान के माध्यम से संकलित की गई है। सामग्री की शुद्धता बनाए रखने हेतु निरंतर प्रयास किया जाता है; यदि किसी पाठ में टंकण त्रुटि अथवा भिन्नता प्रतीत हो, तो आपके सुझाव सादर आमंत्रित हैं। यह मंच पूर्णतः निःशुल्क, विज्ञापन-मुक्त एवं गैर-व्यावसायिक है। किसी भी लेखक, प्रकाशक या संस्था को किसी सामग्री पर आपत्ति होने पर कृपया हमसे संपर्क करें — उचित सत्यापन के उपरांत तत्काल संशोधन या निष्कासन किया जाएगा।",
};

function parseJsonSafe(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function normalizeJaapConfig(raw: string | null): JaapConfig {
  const parsed = parseJsonSafe(raw);
  if (!parsed || typeof parsed !== "object") return DEFAULT_JAAP_CONFIG;
  const obj = parsed as Partial<JaapConfig>;
  const mantras =
    Array.isArray(obj.focusMantras) && obj.focusMantras.filter((x) => typeof x === "string" && x.trim()).length > 0
      ? obj.focusMantras.map((x) => x.trim()).filter(Boolean)
      : DEFAULT_JAAP_CONFIG.focusMantras;
  return {
    malaBadge: typeof obj.malaBadge === "string" && obj.malaBadge.trim() ? obj.malaBadge : DEFAULT_JAAP_CONFIG.malaBadge,
    malaHeading: typeof obj.malaHeading === "string" && obj.malaHeading.trim() ? obj.malaHeading : DEFAULT_JAAP_CONFIG.malaHeading,
    malaHint: typeof obj.malaHint === "string" && obj.malaHint.trim() ? obj.malaHint : DEFAULT_JAAP_CONFIG.malaHint,
    dhyanBadge: typeof obj.dhyanBadge === "string" && obj.dhyanBadge.trim() ? obj.dhyanBadge : DEFAULT_JAAP_CONFIG.dhyanBadge,
    dhyanHeading: typeof obj.dhyanHeading === "string" && obj.dhyanHeading.trim() ? obj.dhyanHeading : DEFAULT_JAAP_CONFIG.dhyanHeading,
    focusMantras: mantras,
  };
}

export function normalizeAppBranding(raw: string | null): AppBrandingConfig {
  const parsed = parseJsonSafe(raw);
  if (!parsed || typeof parsed !== "object") return DEFAULT_APP_BRANDING;
  const obj = parsed as Partial<AppBrandingConfig>;
  return {
    splashTitle: typeof obj.splashTitle === "string" && obj.splashTitle.trim() ? obj.splashTitle : DEFAULT_APP_BRANDING.splashTitle,
    splashMantra: typeof obj.splashMantra === "string" ? obj.splashMantra : DEFAULT_APP_BRANDING.splashMantra,
    disclaimerTitle: typeof obj.disclaimerTitle === "string" && obj.disclaimerTitle.trim() ? obj.disclaimerTitle : DEFAULT_APP_BRANDING.disclaimerTitle,
    disclaimerBody: typeof obj.disclaimerBody === "string" && obj.disclaimerBody.trim() ? obj.disclaimerBody : DEFAULT_APP_BRANDING.disclaimerBody,
  };
}

export function parseShabadSaarMap(raw: string | null): Record<string, string> {
  const parsed = parseJsonSafe(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof v === "string" && v.trim()) out[k] = v.trim();
  }
  return out;
}

export function useShabadSaarText(id: number): {
  saar: string;
  overrides: Record<string, string>;
  setOverrides: (next: Record<string, string>) => void;
} {
  const [overrides, setOverrides] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    const load = () => {
      void getSiteConfigCached(SHABAD_SAAR_KEY).then((raw) => {
        if (!active) return;
        setOverrides(parseShabadSaarMap(raw));
      });
    };
    load();
    const unsub = subscribeRemoteSync(load);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const saar = overrides[String(id)] ?? shabadSaar[id] ?? "";
  return { saar, overrides, setOverrides };
}

export function useAppBranding(): {
  branding: AppBrandingConfig;
  setBranding: (next: AppBrandingConfig) => void;
} {
  const [branding, setBranding] = useState<AppBrandingConfig>(DEFAULT_APP_BRANDING);

  useEffect(() => {
    let active = true;
    const load = () => {
      void getSiteConfigCached(APP_BRANDING_KEY).then((raw) => {
        if (!active) return;
        setBranding(normalizeAppBranding(raw));
      });
    };
    load();
    const unsub = subscribeRemoteSync(load);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  return { branding, setBranding };
}

export function useJaapConfig(): {
  jaapConfig: JaapConfig;
  setJaapConfig: (next: JaapConfig) => void;
} {
  const [jaapConfig, setJaapConfig] = useState<JaapConfig>(DEFAULT_JAAP_CONFIG);

  useEffect(() => {
    let active = true;
    const load = () => {
      void getSiteConfigCached(JAAP_CONFIG_KEY).then((raw) => {
        if (!active) return;
        setJaapConfig(normalizeJaapConfig(raw));
      });
    };
    load();
    const unsub = subscribeRemoteSync(load);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  return { jaapConfig, setJaapConfig };
}
