export type SupportTierConfig = {
  id: string;
  amount: number;
  title: string;
  subtitle: string;
  popular?: boolean;
};

export type SettingsInfo = {
  appVersion: string;
  developerName: string;
  developerRole: string;
  developerPlace: string;
  developerBio: string;
  developerEmail: string;
  developerWebsite: string;
  sahayogHeading: string;
  sahayogMessage: string;
  upiId: string;
  upiName: string;
  supportNote: string;
  communityNote: string;
  supportTiers: SupportTierConfig[];
};

export const SETTINGS_INFO_KEY = "about_sahayog_info";
export const APP_BUILD_VERSION = "1.1.10";

export const DEFAULT_SUPPORT_TIERS: SupportTierConfig[] = [
  {
    id: "gratitude",
    amount: 101,
    title: "कृतज्ञता अर्पित करें",
    subtitle: "ऐप के संचालन और आगे बढ़ने में सहयोग करें।",
    popular: false,
  },
  {
    id: "keep-free",
    amount: 501,
    title: "वाणी को निःशुल्क रखें",
    subtitle: "ऐप व पंचांग सेवा को निरंतर बनाए रखने में मदद करें।",
    popular: true,
  },
  {
    id: "patron",
    amount: 1111,
    title: "संरक्षक बनें",
    subtitle: "धर्म-साहित्य व सेवा कार्य को गहराई से सशक्त करें।",
    popular: false,
  },
];

export function formatInrAmount(amount: number): string {
  const safe = Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 101;
  return `₹ ${new Intl.NumberFormat("en-IN").format(safe)}`;
}

export const DEFAULT_SETTINGS_INFO: SettingsInfo = {
  appVersion: `बिश्नोई शब्दवाणी v${APP_BUILD_VERSION}`,
  developerName: "बिश्नोई समाज सेवा एवं डेवलपर टीम",
  developerRole: "ऐप निर्माता व धर्म-साहित्य संकलक",
  developerPlace: "राजस्थान · भारत",
  developerBio:
    "श्री गुरु जम्भेश्वर भगवान की पावन शब्दवाणी (120 शब्द), मंत्र, आरती, 29 नियम, पंचांग व बिश्नोई समाज के इतिहास को आधुनिक, सरल और विज्ञापन-मुक्त रूप में हर घर तक पहुँचाने का विनम्र प्रयास।",
  developerEmail: "",
  developerWebsite: "",
  sahayogHeading: "बिश्नोई शब्दवाणी सेवा एवं सहयोग",
  sahayogMessage:
    "यह ऐप पूर्णतः निःशुल्क और विज्ञापन-मुक्त है। गुरु जम्भेश्वर भगवान की वाणी, शब्द-सुधार, सर्वर संचालन और नए भजन-साखी जोड़ने में आपका स्नेहपूर्ण सहयोग अत्यंत मूल्यवान है।",
  upiId: "",
  upiName: "बिश्नोई शब्दवाणी सेवा",
  supportNote:
    "आप नीचे दिए गए माध्यम से स्वेच्छा से सेवा-सहयोग कर सकते हैं या शब्दवाणी/मंत्र सुधार भेजकर ज्ञान-सेवा में जुड़ सकते हैं। (डेवलपर मोड से अपनी UPI ID या संपर्क विवरण जोड़ें।)",
  communityNote:
    "यदि किसी शब्द, मंत्र, आरती या धाम की तिथि में सुधार दिखे, तो डेवलपर को भेजें अथवा ऐप को परिवार व सत्संग समूह में साझा करें।",
  supportTiers: DEFAULT_SUPPORT_TIERS,
};

function normalizeSupportTiers(raw: unknown): SupportTierConfig[] {
  if (!Array.isArray(raw)) return DEFAULT_SUPPORT_TIERS;
  const cleaned: SupportTierConfig[] = [];
  for (let idx = 0; idx < raw.length; idx += 1) {
    const entry = raw[idx];
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Partial<SupportTierConfig>;
    const amt = Math.round(Number(item.amount));
    if (!Number.isFinite(amt) || amt <= 0) continue;
    const title = typeof item.title === "string" && item.title.trim() ? item.title.trim() : `सहयोग ₹${amt}`;
    const subtitle = typeof item.subtitle === "string" ? item.subtitle.trim() : "";
    const id =
      typeof item.id === "string" && item.id.trim()
        ? item.id.trim()
        : `tier-${idx + 1}`;
    cleaned.push({
      id,
      amount: amt,
      title,
      subtitle,
      popular: Boolean(item.popular),
    });
  }
  return cleaned.length > 0 ? cleaned : DEFAULT_SUPPORT_TIERS;
}

export function normalizeSettingsInfo(raw: unknown): SettingsInfo {
  const parsed =
    typeof raw === "string"
      ? (() => {
          try {
            return JSON.parse(raw);
          } catch {
            return null;
          }
        })()
      : raw;
  if (!parsed || typeof parsed !== "object") return DEFAULT_SETTINGS_INFO;
  const obj = parsed as Partial<SettingsInfo>;
  const pick = (key: Exclude<keyof SettingsInfo, "supportTiers">): string =>
    typeof obj[key] === "string" ? obj[key] : DEFAULT_SETTINGS_INFO[key];

  return {
    appVersion: pick("appVersion") || DEFAULT_SETTINGS_INFO.appVersion,
    developerName: pick("developerName") || DEFAULT_SETTINGS_INFO.developerName,
    developerRole: pick("developerRole") || DEFAULT_SETTINGS_INFO.developerRole,
    developerPlace: pick("developerPlace"),
    developerBio: pick("developerBio") || DEFAULT_SETTINGS_INFO.developerBio,
    developerEmail: pick("developerEmail"),
    developerWebsite: pick("developerWebsite"),
    sahayogHeading: pick("sahayogHeading") || DEFAULT_SETTINGS_INFO.sahayogHeading,
    sahayogMessage: pick("sahayogMessage") || DEFAULT_SETTINGS_INFO.sahayogMessage,
    upiId: pick("upiId"),
    upiName: pick("upiName") || DEFAULT_SETTINGS_INFO.upiName,
    supportNote: pick("supportNote") || DEFAULT_SETTINGS_INFO.supportNote,
    communityNote: pick("communityNote") || DEFAULT_SETTINGS_INFO.communityNote,
    supportTiers: normalizeSupportTiers(obj.supportTiers),
  };
}
