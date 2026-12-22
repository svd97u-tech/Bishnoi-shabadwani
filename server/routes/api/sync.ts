import { parseOrderConfig, type UnifiedPiece } from "../../../src/lib/collections";
import { getSql } from "../../../src/lib/db";
import type { PieceOverride } from "../../../src/lib/developer";
import type { ShabadOverride, SharedCategory, SharedText } from "../../../src/lib/shared-texts";

const CATEGORIES: SharedCategory[] = ["mantra", "aarti", "bhajan", "sakhi", "kritiyan"];

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "Content-Type",
  "cache-control": "no-store",
  "content-type": "application/json; charset=utf-8",
};

interface SyncEvent {
  req?: { method?: string };
}

export default async function syncHandler(event: SyncEvent): Promise<Response> {
  const method = (event?.req?.method ?? "GET").toUpperCase();
  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (method !== "GET" && method !== "HEAD") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: CORS_HEADERS,
    });
  }

  try {
    const sql = await getSql();
    const [shabadRows, pieceRows, sharedRows, configRows] = await Promise.all([
      sql<{ shabad_id: number; opening: string; body: string }>`
        select shabad_id, opening, body from shabad_overrides order by shabad_id asc
      `,
      sql<{
        kind: string;
        item_id: string;
        category: string;
        title: string;
        note: string;
        body: string;
        hidden: boolean;
      }>`
        select kind, item_id, category, title, note, body, hidden from piece_overrides
      `,
      sql<{
        id: number;
        category: string;
        title: string;
        body: string;
        sub_category: string;
        note: string;
      }>`
        select id, category, title, body, sub_category, note from shared_texts order by id desc
      `,
      sql<{ key: string; payload: unknown }>`
        select key, payload from site_config where key != 'dev_approve_pin'
      `,
    ]);

    const shabadOverrides: ShabadOverride[] = shabadRows.map((r) => ({
      id: Number(r.shabad_id),
      opening: r.opening,
      text: r.body,
    }));

    const siteConfigs: Record<string, string> = {};
    for (const r of configRows) {
      if (r.payload == null) continue;
      siteConfigs[r.key] =
        typeof r.payload === "string" ? r.payload : JSON.stringify(r.payload);
    }

    const pieceOverridesByKind = Object.fromEntries(
      CATEGORIES.map((k) => [k, {} as Record<string, PieceOverride>]),
    ) as Record<SharedCategory, Record<string, PieceOverride>>;

    for (const r of pieceRows) {
      const k = r.kind as SharedCategory;
      if (!CATEGORIES.includes(k)) continue;
      pieceOverridesByKind[k][r.item_id] = {
        kind: k,
        id: r.item_id,
        category: r.category,
        title: r.title,
        note: r.note ?? "",
        text: r.body,
        hidden: Boolean(r.hidden),
      };
    }

    const sharedTextsByKind = Object.fromEntries(
      CATEGORIES.map((k) => [k, [] as SharedText[]]),
    ) as Record<SharedCategory, SharedText[]>;

    for (const r of sharedRows) {
      const k = r.category as SharedCategory;
      if (!CATEGORIES.includes(k)) continue;
      sharedTextsByKind[k].push({
        id: Number(r.id),
        category: k,
        title: r.title,
        text: r.body,
        subCategory: r.sub_category ?? "",
        note: r.note ?? "",
      });
    }

    const collections = Object.fromEntries(
      CATEGORIES.map((k) => [
        k,
        {
          kind: k,
          overrides: pieceOverridesByKind[k],
          customRows: sharedTextsByKind[k],
          savedOrder: parseOrderConfig(siteConfigs[`order_${k}`] ?? null),
        },
      ]),
    ) as Record<
      SharedCategory,
      {
        kind: SharedCategory;
        overrides: Record<string, PieceOverride>;
        customRows: SharedText[];
        savedOrder: string[] | null;
      }
    >;

    // Keep TS happy if unused import type check runs
    void (0 as unknown as UnifiedPiece | undefined);

    const body = JSON.stringify({
      ok: true,
      syncedAt: new Date().toISOString(),
      shabadOverrides,
      collections,
      siteConfigs,
    });

    return new Response(method === "HEAD" ? null : body, {
      status: 200,
      headers: CORS_HEADERS,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : "Sync failed",
      }),
      { status: 500, headers: CORS_HEADERS },
    );
  }
}
