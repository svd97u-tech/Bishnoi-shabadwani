import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarDays,
  Eye,
  EyeOff,
  Flame,
  MapPin,
  Music,
  Pencil,
  Plus,
  Quote,
  RotateCcw,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { useRouter } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useDeveloperPin } from "@/lib/admin";
import { commitOrStageChange } from "@/lib/pending-changes";

export type HomeSectionId = "panchang" | "search_saved" | "daily_havan" | "tiles" | "dham_banner";

export type HomeTileIcon =
  | "scroll"
  | "om"
  | "flame"
  | "user"
  | "music"
  | "quote"
  | "map"
  | "calendar"
  | "book"
  | "sparkles";

export type HomeTileRoute =
  | "/niyam"
  | "/mantra"
  | "/aarti"
  | "/jivani"
  | "/bhajan"
  | "/sakhi"
  | "/kritiyan"
  | "/dham"
  | "/panchang"
  | "/shabad"
  | "/path"
  | "/jaap"
  | "/saved"
  | "/settings"
  | "/sahayog";

export type HomeTile = {
  id: string;
  to: HomeTileRoute;
  icon: HomeTileIcon;
  title: string;
  subtitle: string;
  hidden?: boolean;
  custom?: boolean;
};

export type HomeSectionItem = {
  id: HomeSectionId;
  label: string;
  hidden?: boolean;
};

export type HomeConfig = {
  bannerBadge: string;
  bannerTitle: string;
  bannerSubtitle: string;
  footerNote: string;
  dhamTitle: string;
  dhamSubtitle: string;
  sections: HomeSectionItem[];
  tiles: HomeTile[];
};

export const ROUTE_OPTIONS: { value: HomeTileRoute; label: string }[] = [
  { value: "/niyam", label: "29 नियम (/niyam)" },
  { value: "/mantra", label: "मंत्र (/mantra)" },
  { value: "/aarti", label: "आरती (/aarti)" },
  { value: "/jivani", label: "जीवनी व इतिहास (/jivani)" },
  { value: "/bhajan", label: "भजन व साखियाँ (/bhajan)" },
  { value: "/sakhi", label: "साखियाँ (/sakhi)" },
  { value: "/kritiyan", label: "व्याख्या व कृतियाँ (/kritiyan)" },
  { value: "/dham", label: "दर्शनीय स्थल (/dham)" },
  { value: "/panchang", label: "पंचांग (/panchang)" },
  { value: "/shabad", label: "शब्दवाणी (/shabad)" },
  { value: "/path", label: "हवन पाठ (/path)" },
  { value: "/jaap", label: "जाप (/jaap)" },
  { value: "/saved", label: "सहेजे शब्द (/saved)" },
  { value: "/settings", label: "सेटिंग्स (/settings)" },
  { value: "/sahayog", label: "सहयोग (/sahayog)" },
];

export const ICON_OPTIONS: { value: HomeTileIcon; label: string }[] = [
  { value: "scroll", label: "नियम" },
  { value: "om", label: "ओ३म्" },
  { value: "flame", label: "ज्योत / आरती" },
  { value: "user", label: "जीवनी" },
  { value: "music", label: "भजन" },
  { value: "quote", label: "साखी" },
  { value: "map", label: "धाम" },
  { value: "calendar", label: "पंचांग" },
  { value: "book", label: "पुस्तक" },
  { value: "sparkles", label: "विशेष" },
];

const LEGACY_FOOTER_NOTES = new Set([
  "गुरु जम्भेश्वर ने समराथल पर बिश्नोई पंथ स्थापित किया। उनकी शब्दवाणी के 120 शब्द हवन और अमावस्या पर पढ़े जाते हैं।",
  "गुरु जम्भेश्वर भगवान ने समराथल पर बिश्नोई पंथ स्थापित किया। उनकी शब्दवाणी के 120 शब्द हवन और अमावस्या पर पढ़े जाते हैं।",
]);

export const DEFAULT_HOME_CONFIG: HomeConfig = {
  bannerBadge: "सत्संग · नित्य उपासना",
  bannerTitle: "निवण प्रणाम",
  bannerSubtitle: "गुरु जम्भेश्वर वाणी, मंत्र, आरती व पंचांग",
  footerNote:
    "श्री गुरु जम्भेश्वर भगवान ने समराथल धोरे पर बिश्नोई पंथ की स्थापना की। उनके मुखारविन्द से उद्बोधित शब्दवाणी के 120 शब्दों का हवन और अमावस्या पर पाठ किया जाता है।",
  dhamTitle: "दर्शनीय स्थल · अष्टधाम",
  dhamSubtitle: "मुकाम, समराथल धोरा, पीपासर, खेजड़ली व अन्य पावन धाम",
  sections: [
    { id: "panchang", label: "आज का पंचांग व कैलेंडर" },
    { id: "daily_havan", label: "आज का शब्द व हवन पाठ" },
    { id: "tiles", label: "मुख्य टाइल्स ग्रिड" },
    { id: "dham_banner", label: "दर्शनीय स्थल बैनर" },
  ],
  tiles: [
    { id: "niyam", to: "/niyam", icon: "scroll", title: "29 नियम", subtitle: "जीव, वृक्ष, व्रत" },
    { id: "mantra", to: "/mantra", icon: "om", title: "मंत्र", subtitle: "हवन, संध्या, पाहल" },
    { id: "aarti", to: "/aarti", icon: "flame", title: "आरती", subtitle: "संध्या पाठ व संग्रह" },
    {
      id: "jivani",
      to: "/jivani",
      icon: "user",
      title: "जीवनी व इतिहास",
      subtitle: "गुरु परिचय व समाज इतिहास",
    },
    {
      id: "bhajan",
      to: "/bhajan",
      icon: "music",
      title: "भजन व साखियाँ",
      subtitle: "जाम्भोजी के भजन व साखियाँ",
    },
    {
      id: "kritiyan",
      to: "/kritiyan",
      icon: "book",
      title: "व्याख्या व कृतियाँ",
      subtitle: "दोहा, चौपाई, कवित्त, आखड़ी, छप्पय",
    },
  ],
};

export function renderTileIcon(icon: HomeTileIcon): ReactNode {
  if (icon === "om") return <span className="font-serif text-sm font-bold leading-none">ओ३म्</span>;
  if (icon === "scroll") return <ScrollText className="size-5" />;
  if (icon === "flame") return <Flame className="size-5" />;
  if (icon === "user") return <UserRound className="size-5" />;
  if (icon === "music") return <Music className="size-5" />;
  if (icon === "quote") return <Quote className="size-5" />;
  if (icon === "map") return <MapPin className="size-5" />;
  if (icon === "calendar") return <CalendarDays className="size-5" />;
  if (icon === "book") return <BookOpen className="size-5" />;
  return <Sparkles className="size-5" />;
}

export function normalizeHomeConfig(raw: unknown): HomeConfig {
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
  if (!parsed || typeof parsed !== "object") return DEFAULT_HOME_CONFIG;
  const obj = parsed as Partial<HomeConfig>;

  const validSectionIds = new Set<HomeSectionId>(
    DEFAULT_HOME_CONFIG.sections.map((s) => s.id),
  );
  const rawSections = Array.isArray(obj.sections) ? obj.sections : [];
  const seenSec = new Set<HomeSectionId>();
  const sections: HomeSectionItem[] = [];
  for (const s of rawSections) {
    if (s && validSectionIds.has(s.id) && !seenSec.has(s.id)) {
      seenSec.add(s.id);
      const def = DEFAULT_HOME_CONFIG.sections.find((d) => d.id === s.id)!;
      sections.push({
        id: s.id,
        label: typeof s.label === "string" && s.label.trim() ? s.label : def.label,
        hidden: Boolean(s.hidden),
      });
    }
  }
  for (const def of DEFAULT_HOME_CONFIG.sections) {
    if (!seenSec.has(def.id)) sections.push(def);
  }

  const validRoutes = new Set<HomeTileRoute>(ROUTE_OPTIONS.map((r) => r.value));
  const validIcons = new Set<HomeTileIcon>(ICON_OPTIONS.map((i) => i.value));
  const rawTiles = Array.isArray(obj.tiles) ? obj.tiles : [];
  const tiles: HomeTile[] = [];
  const seenTileIds = new Set<string>();
  const hasCombinedBhajan = rawTiles.some((t) => t?.id === "bhajan");
  for (const t of rawTiles) {
    if (!t || typeof t.id !== "string" || !t.id || seenTileIds.has(t.id)) continue;
    // Upgrade legacy separate "sakhi" default tile into combined "भजन व साखियाँ" tile
    if (t.id === "sakhi" && !t.custom && hasCombinedBhajan) continue;
    seenTileIds.add(t.id);
    const to = validRoutes.has(t.to) ? t.to : "/niyam";
    const icon = validIcons.has(t.icon) ? t.icon : "sparkles";
    const isLegacyBhajan = t.id === "bhajan" && !t.custom && t.title === "भजन";
    tiles.push({
      id: t.id,
      to,
      icon,
      title: isLegacyBhajan
        ? "भजन व साखियाँ"
        : typeof t.title === "string" && t.title.trim()
          ? t.title
          : "नया टाइल",
      subtitle: isLegacyBhajan
        ? "जाम्भोजी के भजन व साखियाँ"
        : typeof t.subtitle === "string"
          ? t.subtitle
          : "",
      hidden: Boolean(t.hidden),
      custom: Boolean(t.custom),
    });
  }
  if (!seenTileIds.has("kritiyan")) {
    const defKritiyan = DEFAULT_HOME_CONFIG.tiles.find((d) => d.id === "kritiyan");
    if (defKritiyan) tiles.push(defKritiyan);
  }
  if (tiles.length === 0) {
    tiles.push(...DEFAULT_HOME_CONFIG.tiles);
  }

  return {
    bannerBadge:
      typeof obj.bannerBadge === "string" && obj.bannerBadge.trim()
        ? obj.bannerBadge
        : DEFAULT_HOME_CONFIG.bannerBadge,
    bannerTitle:
      typeof obj.bannerTitle === "string" && obj.bannerTitle.trim()
        ? obj.bannerTitle
        : DEFAULT_HOME_CONFIG.bannerTitle,
    bannerSubtitle:
      typeof obj.bannerSubtitle === "string"
        ? obj.bannerSubtitle
        : DEFAULT_HOME_CONFIG.bannerSubtitle,
    footerNote:
      typeof obj.footerNote === "string" && !LEGACY_FOOTER_NOTES.has(obj.footerNote.trim())
        ? obj.footerNote
        : DEFAULT_HOME_CONFIG.footerNote,
    dhamTitle:
      typeof obj.dhamTitle === "string" && obj.dhamTitle.trim()
        ? obj.dhamTitle
        : DEFAULT_HOME_CONFIG.dhamTitle,
    dhamSubtitle:
      typeof obj.dhamSubtitle === "string" ? obj.dhamSubtitle : DEFAULT_HOME_CONFIG.dhamSubtitle,
    sections,
    tiles,
  };
}

function swapItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const copy = [...list];
  const [moved] = copy.splice(from, 1);
  if (moved === undefined) return list;
  copy.splice(to, 0, moved);
  return copy;
}

export function HomeDeveloperPanel({
  config,
  onChange,
  hasSavedConfig,
}: {
  config: HomeConfig;
  onChange: (next: HomeConfig, saved: boolean) => void;
  hasSavedConfig: boolean;
}) {
  const router = useRouter();
  const { adminPin, approvePin, clearAdminPin } = useDeveloperPin();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<HomeConfig>(config);
  const [editingTileId, setEditingTileId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");
  const [newRoute, setNewRoute] = useState<HomeTileRoute>("/panchang");
  const [newIcon, setNewIcon] = useState<HomeTileIcon>("calendar");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [statusError, setStatusError] = useState(false);

  if (!adminPin) return null;

  const startEditing = () => {
    setDraft(config);
    setOpen(true);
    setStatusMsg("");
    setStatusError(false);
  };

  const persistConfig = async (nextConfig: HomeConfig) => {
    if (!adminPin) return;
    setBusy(true);
    setStatusMsg("");
    setStatusError(false);
    try {
      const res = await commitOrStageChange(
        {
          kind: "site_config",
          configKey: "home_layout",
          payload: nextConfig,
          sectionLabel: "होम पेज लेआउट व टाइल्स",
          previous: config,
          summary: "होम पेज लेआउट / टाइल्स में बदलाव",
        },
        { adminPin, approvePin },
      );
      if (!res.staged) {
        onChange(nextConfig, true);
        void router.invalidate();
      }
      setStatusMsg(res.message);
    } catch (err) {
      setStatusError(true);
      setStatusMsg(err instanceof Error ? err.message : "बदलाव सहेजे नहीं जा सके।");
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (!adminPin) return;
    setBusy(true);
    setStatusMsg("");
    setStatusError(false);
    try {
      const res = await commitOrStageChange(
        {
          kind: "site_config",
          configKey: "home_layout",
          reset: true,
          summary: "होमपेज मूल लेआउट बहाल",
        },
        { adminPin, approvePin },
      );
      if (!res.staged) {
        setDraft(DEFAULT_HOME_CONFIG);
        onChange(DEFAULT_HOME_CONFIG, false);
        void router.invalidate();
      }
      setStatusMsg(res.message);
    } catch (err) {
      setStatusError(true);
      setStatusMsg(err instanceof Error ? err.message : "मूल लेआउट बहाल नहीं हो सका।");
    } finally {
      setBusy(false);
    }
  };

  const addNewTile = () => {
    if (!newTitle.trim()) return;
    const next: HomeConfig = {
      ...draft,
      tiles: [
        ...draft.tiles,
        {
          id: `tile-${Date.now()}`,
          to: newRoute,
          icon: newIcon,
          title: newTitle.trim(),
          subtitle: newSubtitle.trim(),
          custom: true,
        },
      ],
    };
    setDraft(next);
    onChange(next, hasSavedConfig);
    setNewTitle("");
    setNewSubtitle("");
  };

  return (
    <section className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface/60 px-4 py-3 shadow-[0_0_0_1px_var(--color-line)]">
        <span className="flex items-center gap-2 text-xs text-muted">
          <ShieldCheck className="size-4 text-good" />
          <span>डेवलपर मोड सक्रिय (बैनर, टाइल्स व सेक्शन एडिट/रीअरेंज)</span>
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (open ? setOpen(false) : startEditing())}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg"
          >
            <Pencil className="size-3.5" />
            <span>{open ? "एडिटर बंद करें" : "होम व टाइल्स एडिट करें"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              clearAdminPin();
              setOpen(false);
            }}
            className="min-h-9 rounded-full bg-surface-2 px-3 py-1.5 text-xs text-muted hover:text-fg"
          >
            लॉक करें
          </button>
        </div>
      </div>

      {open && adminPin ? (
        <div className="card-elevated mt-3 space-y-5 p-4 sm:p-5">
          {/* Banner & Texts */}
          <div className="space-y-3">
            <h3 className="font-serif text-lg text-fg">1. बैनर, दर्शनीय स्थल कार्ड व नीचे का संदेश</h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-muted">ऊपरी बैज</label>
                <input
                  value={draft.bannerBadge}
                  onChange={(e) => {
                    const next = { ...draft, bannerBadge: e.target.value };
                    setDraft(next);
                    onChange(next, hasSavedConfig);
                  }}
                  className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">मुख्य शीर्षक</label>
                <input
                  value={draft.bannerTitle}
                  onChange={(e) => {
                    const next = { ...draft, bannerTitle: e.target.value };
                    setDraft(next);
                    onChange(next, hasSavedConfig);
                  }}
                  className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">उपशीर्षक</label>
                <input
                  value={draft.bannerSubtitle}
                  onChange={(e) => {
                    const next = { ...draft, bannerSubtitle: e.target.value };
                    setDraft(next);
                    onChange(next, hasSavedConfig);
                  }}
                  className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-muted">दर्शनीय स्थल बैनर शीर्षक</label>
                <input
                  value={draft.dhamTitle}
                  onChange={(e) => {
                    const next = { ...draft, dhamTitle: e.target.value };
                    setDraft(next);
                    onChange(next, hasSavedConfig);
                  }}
                  className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">दर्शनीय स्थल उपशीर्षक</label>
                <input
                  value={draft.dhamSubtitle}
                  onChange={(e) => {
                    const next = { ...draft, dhamSubtitle: e.target.value };
                    setDraft(next);
                    onChange(next, hasSavedConfig);
                  }}
                  className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">सबसे नीचे का संदेश</label>
              <textarea
                rows={2}
                value={draft.footerNote}
                onChange={(e) => {
                  const next = { ...draft, footerNote: e.target.value };
                  setDraft(next);
                  onChange(next, hasSavedConfig);
                }}
                className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
              />
            </div>
          </div>

          {/* Section Ordering */}
          <div className="space-y-2.5 border-t border-line/70 pt-4">
            <h3 className="font-serif text-lg text-fg">2. होम पेज के सेक्शन क्रम से लगाएँ</h3>
            <ul className="space-y-2">
              {draft.sections.map((sec, idx) => (
                <li
                  key={sec.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2/70 px-3 py-2"
                >
                  <span className={`text-sm font-medium ${sec.hidden ? "text-muted line-through" : "text-fg"}`}>
                    {idx + 1}. {sec.label}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        const next = { ...draft, sections: swapItem(draft.sections, idx, idx - 1) };
                        setDraft(next);
                        onChange(next, hasSavedConfig);
                      }}
                      className="grid size-8 place-items-center rounded-lg bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] disabled:opacity-30"
                      aria-label="ऊपर"
                    >
                      <ArrowUp className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.sections.length - 1}
                      onClick={() => {
                        const next = { ...draft, sections: swapItem(draft.sections, idx, idx + 1) };
                        setDraft(next);
                        onChange(next, hasSavedConfig);
                      }}
                      className="grid size-8 place-items-center rounded-lg bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] disabled:opacity-30"
                      aria-label="नीचे"
                    >
                      <ArrowDown className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = {
                          ...draft,
                          sections: draft.sections.map((s) =>
                            s.id === sec.id ? { ...s, hidden: !s.hidden } : s,
                          ),
                        };
                        setDraft(next);
                        onChange(next, hasSavedConfig);
                      }}
                      className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium ${
                        sec.hidden ? "bg-surface text-muted" : "bg-accent/15 text-accent"
                      }`}
                    >
                      {sec.hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                      <span>{sec.hidden ? "छिपा" : "दिख रहा"}</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Tile Ordering & Editing */}
          <div className="space-y-3 border-t border-line/70 pt-4">
            <h3 className="font-serif text-lg text-fg">3. टाइल्स रीअरेंज, एडिट या नया टाइल जोड़ें</h3>
            <ul className="space-y-2">
              {draft.tiles.map((tile, idx) => {
                const isEd = editingTileId === tile.id;
                return (
                  <li key={tile.id} className="rounded-xl bg-surface-2/70 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent/12 text-accent">
                          {renderTileIcon(tile.icon)}
                        </span>
                        <div className="min-w-0">
                          <p className={`truncate text-sm font-medium ${tile.hidden ? "text-muted line-through" : "text-fg"}`}>
                            {tile.title}
                          </p>
                          <p className="truncate text-xs text-muted">{tile.subtitle} · {tile.to}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const next = { ...draft, tiles: swapItem(draft.tiles, idx, idx - 1) };
                            setDraft(next);
                            onChange(next, hasSavedConfig);
                          }}
                          className="grid size-8 place-items-center rounded-lg bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] disabled:opacity-30"
                          aria-label="ऊपर"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draft.tiles.length - 1}
                          onClick={() => {
                            const next = { ...draft, tiles: swapItem(draft.tiles, idx, idx + 1) };
                            setDraft(next);
                            onChange(next, hasSavedConfig);
                          }}
                          className="grid size-8 place-items-center rounded-lg bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] disabled:opacity-30"
                          aria-label="नीचे"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTileId(isEd ? null : tile.id)}
                          className="grid size-8 place-items-center rounded-lg bg-surface text-accent shadow-[0_0_0_1px_var(--color-line)]"
                          aria-label="टाइल एडिट करें"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = {
                              ...draft,
                              tiles: draft.tiles.map((t) =>
                                t.id === tile.id ? { ...t, hidden: !t.hidden } : t,
                              ),
                            };
                            setDraft(next);
                            onChange(next, hasSavedConfig);
                          }}
                          className="grid size-8 place-items-center rounded-lg bg-surface text-muted shadow-[0_0_0_1px_var(--color-line)]"
                          aria-label="दिखाएँ या छिपाएँ"
                        >
                          {tile.hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                        </button>
                        {tile.custom ? (
                          <button
                            type="button"
                            onClick={() => {
                              const next = {
                                ...draft,
                                tiles: draft.tiles.filter((t) => t.id !== tile.id),
                              };
                              setDraft(next);
                              onChange(next, hasSavedConfig);
                            }}
                            className="grid size-8 place-items-center rounded-lg bg-bad/10 text-bad"
                            aria-label="हटाएँ"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {isEd ? (
                      <div className="mt-3 grid grid-cols-1 gap-2 border-t border-line/50 pt-3 sm:grid-cols-2">
                        <input
                          value={tile.title}
                          onChange={(e) => {
                            const next = {
                              ...draft,
                              tiles: draft.tiles.map((t) =>
                                t.id === tile.id ? { ...t, title: e.target.value } : t,
                              ),
                            };
                            setDraft(next);
                            onChange(next, hasSavedConfig);
                          }}
                          placeholder="शीर्षक"
                          className="rounded-xl bg-surface px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                        />
                        <input
                          value={tile.subtitle}
                          onChange={(e) => {
                            const next = {
                              ...draft,
                              tiles: draft.tiles.map((t) =>
                                t.id === tile.id ? { ...t, subtitle: e.target.value } : t,
                              ),
                            };
                            setDraft(next);
                            onChange(next, hasSavedConfig);
                          }}
                          placeholder="उपशीर्षक"
                          className="rounded-xl bg-surface px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                        />
                        <select
                          value={tile.to}
                          onChange={(e) => {
                            const next = {
                              ...draft,
                              tiles: draft.tiles.map((t) =>
                                t.id === tile.id
                                  ? { ...t, to: e.target.value as HomeTileRoute }
                                  : t,
                              ),
                            };
                            setDraft(next);
                            onChange(next, hasSavedConfig);
                          }}
                          className="rounded-xl bg-surface px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                        >
                          {ROUTE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={tile.icon}
                          onChange={(e) => {
                            const next = {
                              ...draft,
                              tiles: draft.tiles.map((t) =>
                                t.id === tile.id
                                  ? { ...t, icon: e.target.value as HomeTileIcon }
                                  : t,
                              ),
                            };
                            setDraft(next);
                            onChange(next, hasSavedConfig);
                          }}
                          className="rounded-xl bg-surface px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                        >
                          {ICON_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            {/* Add Tile */}
            <div className="rounded-xl bg-surface-2/40 p-3 shadow-[0_0_0_1px_var(--color-line)]">
              <p className="text-xs font-medium text-muted">नया टाइल जोड़ें</p>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="टाइल का नाम (जैसे: पंचांग)"
                  className="rounded-xl bg-surface px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
                <input
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  placeholder="उपशीर्षक (जैसे: तिथि व अमावस्या)"
                  className="rounded-xl bg-surface px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
                <select
                  value={newRoute}
                  onChange={(e) => setNewRoute(e.target.value as HomeTileRoute)}
                  className="rounded-xl bg-surface px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                >
                  {ROUTE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <select
                  value={newIcon}
                  onChange={(e) => setNewIcon(e.target.value as HomeTileIcon)}
                  className="rounded-xl bg-surface px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                >
                  {ICON_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={addNewTile}
                className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-surface px-3.5 py-1.5 text-xs font-medium text-accent shadow-[0_0_0_1px_var(--color-line)]"
              >
                <Plus className="size-3.5" />
                <span>टाइल सूची में जोड़ें</span>
              </button>
            </div>
          </div>

          {/* Save / Reset Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {hasSavedConfig ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleReset()}
                  className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3.5 py-2 text-xs font-medium text-muted hover:text-fg"
                >
                  <RotateCcw className="size-3.5" />
                  <span>मूल लेआउट पर लौटें</span>
                </button>
              ) : null}
              {statusMsg ? (
                <span className={`text-xs ${statusError ? "text-bad" : "text-good"}`}>{statusMsg}</span>
              ) : null}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void persistConfig(draft)}
              className="rounded-full bg-accent px-5 py-2 text-xs font-medium text-accent-fg shadow-sm"
            >
              {busy ? "सहेज रहे हैं…" : "होम लेआउट सहेजें"}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
