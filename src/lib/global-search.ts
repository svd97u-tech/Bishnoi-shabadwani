import {
  aartis,
  bhajans,
  bishnoiHistory,
  dhams,
  jivani,
  kritiyan,
  mantras,
  niyam,
  sakhis,
  shabads,
  type Shabad,
} from "@/data/content";
import { shabadSaar } from "@/data/shabad-saar";
import type { CustomItem } from "@/lib/store";

export type GlobalSearchSection =
  | "shabad"
  | "mantra"
  | "bhajan"
  | "sakhi"
  | "aarti"
  | "kritiyan"
  | "niyam"
  | "dham"
  | "jivani"
  | "saved";

export type GlobalSearchResult = {
  key: string;
  section: GlobalSearchSection;
  sectionLabel: string;
  title: string;
  snippet: string;
  to:
    | "/shabad/$id"
    | "/mantra/$id"
    | "/bhajan/$id"
    | "/sakhi/$id"
    | "/aarti/$id"
    | "/kritiyan/$id"
    | "/niyam"
    | "/dham"
    | "/jivani"
    | "/saved";
  params?: { id: string };
  rank: number;
};

function makeSnippet(text: string, q: string): string {
  const clean = text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  const idx = clean.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) return clean.slice(0, 110) + (clean.length > 110 ? "…" : "");
  const start = Math.max(0, idx - 28);
  const end = Math.min(clean.length, idx + q.length + 78);
  return (start > 0 ? "…" : "") + clean.slice(start, end) + (end < clean.length ? "…" : "");
}

function matchRank(title: string, body: string, q: string, exactNum = false): number {
  if (exactNum) return 0;
  const ql = q.toLowerCase();
  if (title.toLowerCase().includes(ql)) return 1;
  if (body.toLowerCase().includes(ql)) return 2;
  return -1;
}

export function searchAppContent(
  rawQuery: string,
  shabadOverrides: Record<number, Shabad>,
  customItems: CustomItem[] = [],
): GlobalSearchResult[] {
  const q = rawQuery.trim();
  if (!q) return [];
  const results: GlobalSearchResult[] = [];
  const isNumeric = /^\d+$/.test(q);

  for (const base of shabads) {
    const s = shabadOverrides[base.id] ?? base;
    const saar = shabadSaar[s.id] ?? "";
    const title = `शब्द ${s.id} · ${s.opening}`;
    const exact = isNumeric && String(s.id) === q;
    const rank = matchRank(title, `${s.text}\n${saar}`, q, exact);
    if (rank >= 0) {
      results.push({
        key: `shabad-${s.id}`,
        section: "shabad",
        sectionLabel: "शब्दवाणी",
        title: `शब्द ${s.id}`,
        snippet: makeSnippet(`${s.opening} — ${saar || s.text}`, q),
        to: "/shabad/$id",
        params: { id: String(s.id) },
        rank,
      });
    }
  }

  for (const m of mantras) {
    const body = `${m.category} ${m.note} ${m.text}`;
    const rank = matchRank(m.title, body, q);
    if (rank >= 0) {
      results.push({
        key: `mantra-${m.id}`,
        section: "mantra",
        sectionLabel: "मंत्र",
        title: m.title,
        snippet: makeSnippet(m.text, q),
        to: "/mantra/$id",
        params: { id: m.id },
        rank,
      });
    }
  }

  for (const b of bhajans) {
    const rank = matchRank(b.title, b.text, q);
    if (rank >= 0) {
      results.push({
        key: `bhajan-${b.id}`,
        section: "bhajan",
        sectionLabel: "भजन",
        title: b.title,
        snippet: makeSnippet(b.text, q),
        to: "/bhajan/$id",
        params: { id: b.id },
        rank,
      });
    }
  }

  for (const sk of sakhis) {
    const rank = matchRank(sk.title, sk.text, q);
    if (rank >= 0) {
      results.push({
        key: `sakhi-${sk.id}`,
        section: "sakhi",
        sectionLabel: "साखी",
        title: sk.title,
        snippet: makeSnippet(sk.text, q),
        to: "/sakhi/$id",
        params: { id: sk.id },
        rank,
      });
    }
  }

  for (const a of aartis) {
    const rank = matchRank(a.title, a.text, q);
    if (rank >= 0) {
      results.push({
        key: `aarti-${a.id}`,
        section: "aarti",
        sectionLabel: "आरती",
        title: a.title,
        snippet: makeSnippet(a.text, q),
        to: "/aarti/$id",
        params: { id: a.id },
        rank,
      });
    }
  }

  for (const k of kritiyan) {
    const body = `${k.category} ${k.note} ${k.text}`;
    const rank = matchRank(k.title, body, q);
    if (rank >= 0) {
      results.push({
        key: `kritiyan-${k.id}`,
        section: "kritiyan",
        sectionLabel: "व्याख्या / कृतियाँ",
        title: k.title,
        snippet: makeSnippet(k.text, q),
        to: "/kritiyan/$id",
        params: { id: k.id },
        rank,
      });
    }
  }

  for (const n of niyam) {
    const title = `नियम ${n.n}: ${n.title}`;
    const exact = isNumeric && String(n.n) === q;
    const rank = matchRank(title, `${n.group} ${n.detail}`, q, exact);
    if (rank >= 0) {
      results.push({
        key: `niyam-${n.n}`,
        section: "niyam",
        sectionLabel: "29 नियम",
        title,
        snippet: makeSnippet(n.detail, q),
        to: "/niyam",
        rank,
      });
    }
  }

  for (const d of dhams) {
    const body = `${d.place} ${d.mela} ${d.note}`;
    const rank = matchRank(d.name, body, q);
    if (rank >= 0) {
      results.push({
        key: `dham-${d.name}`,
        section: "dham",
        sectionLabel: "अष्टधाम",
        title: `${d.name} (${d.place})`,
        snippet: makeSnippet(d.note, q),
        to: "/dham",
        rank,
      });
    }
  }

  for (const j of [...jivani, ...bishnoiHistory]) {
    const rank = matchRank(j.title, `${j.badge} ${j.body}`, q);
    if (rank >= 0) {
      results.push({
        key: `jivani-${j.id}`,
        section: "jivani",
        sectionLabel: "जीवनी व इतिहास",
        title: j.title,
        snippet: makeSnippet(j.body, q),
        to: "/jivani",
        rank,
      });
    }
  }

  for (const c of customItems) {
    const rank = matchRank(c.title, c.text, q);
    if (rank >= 0) {
      results.push({
        key: `saved-${c.id}`,
        section: "saved",
        sectionLabel: "सहेजे गए",
        title: c.title,
        snippet: makeSnippet(c.text, q),
        to: "/saved",
        rank,
      });
    }
  }

  results.sort((a, b) => a.rank - b.rank);
  return results;
}
