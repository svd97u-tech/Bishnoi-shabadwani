import { Link } from "@tanstack/react-router";
import {
  Bookmark,
  Check,
  ChevronLeft,
  Minus,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Type,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { useShabadSaarText } from "@/lib/app-overrides";
import { BUILTIN_HINDI_FONTS } from "@/lib/fonts";
import { useHydrated, useVault } from "@/lib/store";
import { verseLines, verseSizeClass } from "@/lib/verse";

type BackTo =
  | "/shabad"
  | "/aarti"
  | "/bhajan"
  | "/mantra"
  | "/sakhi"
  | "/kritiyan"
  | "/settings"
  | "/sahayog"
  | "/";

export function BackLink({ to, label }: { to: BackTo; label?: string }) {
  return (
    <Link
      to={to}
      className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] transition-all duration-150 hover:bg-surface-2 active:scale-95 sm:size-11"
      aria-label={label ?? "वापस"}
    >
      <ChevronLeft className="size-5" strokeWidth={2} />
    </Link>
  );
}

export function ThemeToggle() {
  const theme = useVault((s) => s.theme);
  const toggleTheme = useVault((s) => s.toggleTheme);
  const hydrated = useHydrated();
  const isLight = hydrated && theme === "light";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="grid size-11 shrink-0 place-items-center rounded-full bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] transition-all duration-150 hover:bg-surface-2 active:scale-95"
      aria-label={isLight ? "डार्क थीम चालू करें" : "सवेरा (लाइट) थीम चालू करें"}
      title={isLight ? "रात्रि मोड" : "सवेरा मोड"}
    >
      {isLight ? <Moon className="size-5 text-accent" strokeWidth={1.85} /> : <Sun className="size-5 text-gold" strokeWidth={1.85} />}
    </button>
  );
}

export function FontControls() {
  const scale = useVault((s) => s.fontScale);
  const setFontScale = useVault((s) => s.setFontScale);
  const activeFontId = useVault((s) => s.activeFontId);
  const setActiveFontId = useVault((s) => s.setActiveFontId);
  const customFonts = useVault((s) => s.customFonts);
  const hydrated = useHydrated();
  const [fontMenuOpen, setFontMenuOpen] = useState(false);

  const curId = hydrated ? activeFontId : "tiro";
  const allFontChoices = [
    ...(hydrated
      ? customFonts.map((f) => ({ id: f.id, name: f.name, family: `"${f.family}", serif` }))
      : []),
    ...BUILTIN_HINDI_FONTS,
  ];
  const curName = allFontChoices.find((f) => f.id === curId)?.name ?? "तिरो देवनागरी";

  return (
    <div className="relative flex flex-wrap items-center gap-1.5">
      <div className="inline-flex items-center gap-0.5 rounded-full bg-surface p-0.5 shadow-[0_0_0_1px_var(--color-line)]">
        <button
          type="button"
          className="grid size-10 place-items-center rounded-full text-fg transition-colors hover:bg-surface-2 active:scale-95 disabled:opacity-35"
          aria-label="अक्षर छोटा करें"
          disabled={scale <= 0}
          onClick={() => setFontScale(scale - 1)}
        >
          <Minus className="size-4" />
        </button>
        <div className="flex items-center gap-1 px-1" aria-hidden="true">
          {[0, 1, 2, 3].map((step) => (
            <span
              key={step}
              className={`size-1.5 rounded-full transition-colors ${
                step <= scale ? "bg-accent" : "bg-line"
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          className="grid size-10 place-items-center rounded-full text-fg transition-colors hover:bg-surface-2 active:scale-95 disabled:opacity-35"
          aria-label="अक्षर बड़ा करें"
          disabled={scale >= 3}
          onClick={() => setFontScale(scale + 1)}
        >
          <Plus className="size-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => setFontMenuOpen((v) => !v)}
        className={`inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium shadow-[0_0_0_1px_var(--color-line)] transition-all active:scale-95 ${
          fontMenuOpen ? "bg-accent text-accent-fg" : "bg-surface text-fg hover:bg-surface-2"
        }`}
        aria-expanded={fontMenuOpen}
      >
        <Type className={`size-3.5 ${fontMenuOpen ? "text-accent-fg" : "text-accent"}`} />
        <span className="max-w-24 truncate">{curName}</span>
      </button>

      {fontMenuOpen ? (
        <div className="card-elevated absolute top-12 left-0 z-30 w-64 space-y-1.5 p-2.5 shadow-xl">
          <div className="flex items-center justify-between px-1.5 pb-1 text-[11px] font-medium text-muted">
            <span>हिंदी फ़ॉन्ट चुनें</span>
            <Link
              to="/settings"
              onClick={() => setFontMenuOpen(false)}
              className="text-accent hover:underline"
            >
              + फ़ॉन्ट जोड़ें
            </Link>
          </div>
          <div className="max-h-56 space-y-1 overflow-y-auto">
            {allFontChoices.map((f) => {
              const on = f.id === curId;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setActiveFontId(f.id);
                    setFontMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                    on ? "bg-accent/15 font-semibold text-accent" : "text-fg hover:bg-surface-2"
                  }`}
                >
                  <span style={{ fontFamily: f.family }}>{f.name}</span>
                  {on ? <Check className="size-3.5" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function compactVerseSizeClass(scale: number): string {
  if (scale <= 0) return "text-[13.5px] leading-[1.52]";
  if (scale === 1) return "text-[14.5px] leading-[1.56] sm:text-[15.5px]";
  if (scale === 2) return "text-[15.5px] leading-[1.58] sm:text-[16.5px]";
  return "text-[17px] leading-[1.62] sm:text-[18px]";
}

export function VerseBlock({
  text,
  badge,
  flow = false,
  compact = false,
}: {
  text: string;
  badge?: string;
  flow?: boolean;
  compact?: boolean;
}) {
  const scale = useVault((s) => s.fontScale);
  const lines = verseLines(text, { splitOnSingleDanda: !flow });
  return (
    <div
      className={`sacred-reader-card fade-up relative overflow-hidden ${
        compact ? "px-3.5 py-4 sm:px-5 sm:py-5" : "px-5 py-7 sm:px-8 sm:py-9"
      }`}
    >
      {/* Modern interactive radiant halos */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 size-56 rounded-full bg-accent/12 blur-3xl transition-opacity duration-500"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 size-56 rounded-full bg-gold/12 blur-3xl transition-opacity duration-500"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/65 to-transparent"
      />

      {/* Sacred illuminated corner ornaments */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 left-3 size-4 rounded-tl-md border-t-2 border-l-2 border-gold/50"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 right-3 size-4 rounded-tr-md border-t-2 border-r-2 border-gold/50"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 left-3 size-4 rounded-bl-md border-b-2 border-l-2 border-gold/50"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-3 bottom-3 size-4 rounded-br-md border-r-2 border-b-2 border-gold/50"
      />

      <div className={`relative flex items-center gap-3 ${compact ? "mb-3" : "mb-5"}`}>
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/45" />
        <span className="rounded-full bg-gradient-to-r from-accent/16 via-gold/16 to-accent/16 px-3.5 py-0.5 font-serif text-xs tracking-wider text-gold ring-1 ring-gold/30 shadow-xs">
          {badge ?? "॥ ओ३म् ॥"}
        </span>
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/45" />
      </div>
      <div
        className={`relative font-serif text-fg ${
          compact ? compactVerseSizeClass(scale) : verseSizeClass(scale)
        }`}
      >
        {lines.map((rawLine, i) => {
          const isBold = rawLine.startsWith("**") && rawLine.endsWith("**") && rawLine.length > 4;
          const cleanLine = isBold ? rawLine.slice(2, -2).trim() : rawLine;
          const isSectionHeading =
            compact && (cleanLine === "॥ दोहा ॥" || cleanLine === "॥ चौपाई ॥");
          if (isSectionHeading) {
            return (
              <p
                key={i}
                className="mt-2.5 mb-1.5 text-center text-xs font-semibold tracking-wider text-gold first:mt-0"
              >
                {cleanLine}
              </p>
            );
          }
          return (
            <p
              key={i}
              className={`break-words transition-colors duration-200 ${
                compact ? "mb-1.5 last:mb-0" : flow ? "mb-2.5 last:mb-0" : "mb-3.5 last:mb-0"
              } ${isBold ? "font-bold text-fg" : ""}`}
            >
              {cleanLine}
            </p>
          );
        })}
      </div>
      <div className={`relative flex items-center justify-center gap-2 ${compact ? "mt-4" : "mt-6"}`}>
        <span className="h-px w-14 bg-gradient-to-r from-transparent to-gold/55" />
        <span className="size-2 rotate-45 rounded-[2px] bg-gold/80 shadow-[0_0_8px_var(--color-gold)]" />
        <span className="h-px w-14 bg-gradient-to-l from-transparent to-gold/55" />
      </div>
    </div>
  );
}

export function ShabadSaarCard({ id }: { id: number }) {
  const { saar } = useShabadSaarText(id);
  if (!saar) return null;

  return (
    <section
      aria-label={`शब्द ${id} का मुख्य संदेश`}
      className="mt-4 overflow-hidden rounded-2xl border border-gold/25 bg-gradient-to-br from-surface via-surface to-accent/[0.06] px-4 py-4 shadow-sm sm:px-5"
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-accent/20 to-gold/20 text-gold ring-1 ring-gold/30">
          <Sparkles className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-wider text-gold uppercase">
            शब्द {id} · मुख्य संदेश / सार
          </p>
        </div>
      </div>
      <p className="font-serif text-[15px] leading-relaxed text-fg/92 sm:text-base">
        {saar}
      </p>
    </section>
  );
}

export function ReaderTop({
  backTo,
  kicker,
  title,
  actions,
  centerTitle = false,
}: {
  backTo: BackTo;
  kicker?: string;
  title: string;
  actions?: ReactNode;
  centerTitle?: boolean;
}) {
  if (centerTitle) {
    return (
      <header className="glass-header sticky top-0 z-20 md:rounded-b-2xl">
        <div className="grid grid-cols-[2.75rem_1fr_2.75rem] items-center gap-2 px-3 py-2.5 sm:px-4">
          <div className="flex justify-start">
            <BackLink to={backTo} />
          </div>
          <div className="min-w-0 text-center">
            {kicker ? <p className="truncate text-xs font-medium text-accent">{kicker}</p> : null}
            <h1 className="truncate font-serif text-xl leading-tight sm:text-2xl">{title}</h1>
          </div>
          <div className="flex justify-end">{actions}</div>
        </div>
      </header>
    );
  }
  return (
    <header className="glass-header sticky top-0 z-20 md:rounded-b-2xl">
      <div className="flex items-center gap-2 px-3 py-2.5 sm:gap-2.5 sm:px-4">
        <BackLink to={backTo} />
        <div className="min-w-0 flex-1">
          {kicker ? <p className="truncate text-xs font-medium text-accent">{kicker}</p> : null}
          <h1 className="truncate font-serif text-lg leading-tight sm:text-xl">{title}</h1>
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-0.5">{actions}</div> : null}
      </div>
    </header>
  );
}

export function PageHeader({
  backTo,
  title,
  subtitle,
  right,
}: {
  backTo?: BackTo;
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <header className="glass-header sticky top-0 z-20 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-4 md:rounded-b-2xl">
      <div className="flex items-center gap-2.5 sm:gap-3">
        {backTo ? <BackLink to={backTo} /> : null}
        <div className="min-w-0 flex-1">
          <h1 className="truncate pt-1 pb-0.5 font-serif text-xl leading-snug sm:text-2xl">
            {title}
          </h1>
          {subtitle ? <p className="truncate text-xs leading-normal text-muted sm:text-sm">{subtitle}</p> : null}
        </div>
        {right}
      </div>
    </header>
  );
}

export function BookmarkButton({ id }: { id: number }) {
  const on = useVault((s) => s.favorites.includes(id));
  const toggle = useVault((s) => s.toggleFavorite);
  return (
    <button
      type="button"
      className={`grid size-11 place-items-center rounded-full transition-all duration-150 active:scale-90 ${
        on ? "bg-accent/15 text-accent" : "text-fg hover:bg-surface-2"
      }`}
      aria-label={on ? "सहेजा हटाएँ" : "सहेजें"}
      aria-pressed={on}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(id);
      }}
    >
      <Bookmark className={`size-5 transition-transform ${on ? "scale-105 fill-accent text-accent" : ""}`} strokeWidth={1.75} />
    </button>
  );
}

export function PieceBookmarkButton({
  kind,
  id,
  compact = false,
}: {
  kind: string;
  id: string;
  compact?: boolean;
}) {
  const key = `${kind}:${id}`;
  const on = useVault((s) => s.savedPieces.includes(key));
  const toggle = useVault((s) => s.toggleSavedPiece);
  return (
    <button
      type="button"
      className={`grid shrink-0 place-items-center rounded-full transition-all duration-150 active:scale-90 ${
        compact ? "size-9" : "size-11"
      } ${on ? "bg-accent/15 text-accent" : "text-muted hover:bg-surface-2 hover:text-fg"}`}
      aria-label={on ? "सहेजे से हटाएँ" : "सहेजें"}
      aria-pressed={on}
      title={on ? "सहेजा गया" : "सहेजें"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(kind, id);
      }}
    >
      <Bookmark
        className={`${compact ? "size-4" : "size-5"} transition-transform ${
          on ? "scale-105 fill-accent text-accent" : ""
        }`}
        strokeWidth={1.85}
      />
    </button>
  );
}
