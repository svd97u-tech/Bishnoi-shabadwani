import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import type { SharedCategory } from "@/lib/shared-texts";

const kindSchema = z.enum(["mantra", "aarti", "bhajan", "sakhi", "kritiyan"]);

export type PieceOverride = {
  kind: SharedCategory;
  id: string;
  category: string;
  title: string;
  note: string;
  text: string;
  hidden: boolean;
};

function expectedAdminPin(): string {
  const raw = typeof process !== "undefined" ? process.env.ADMIN_PIN : undefined;
  return raw && raw.trim() ? raw.trim() : "872523";
}

export const getSiteConfig = createServerFn({ method: "GET" })
  .inputValidator((data: { key: string }) =>
    z.object({ key: z.string().min(1).max(80) }).parse(data),
  )
  .handler(async ({ data }): Promise<string | null> => {
    const sql = await getSql();
    const rows = await sql<{ payload: unknown }>`
      select payload from site_config where key = ${data.key} limit 1
    `;
    if (!rows[0] || rows[0].payload == null) return null;
    return typeof rows[0].payload === "string"
      ? rows[0].payload
      : JSON.stringify(rows[0].payload);
  });

export const saveSiteConfig = createServerFn({ method: "POST" })
  .inputValidator((data: { key: string; payload: unknown; pin: string }) =>
    z
      .object({
        key: z.string().min(1).max(80),
        payload: z.unknown(),
        pin: z.string(),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (data.pin.trim() !== expectedAdminPin()) {
      throw new Error("अमान्य एडमिन पिन।");
    }
    const serialized = JSON.stringify(data.payload);
    const sql = await getSql();
    await sql`
      insert into site_config (key, payload, updated_at)
      values (${data.key}, ${serialized}::jsonb, now())
      on conflict (key)
      do update set payload = excluded.payload, updated_at = now()
    `;
    return { ok: true };
  });

export const deleteSiteConfig = createServerFn({ method: "POST" })
  .inputValidator((data: { key: string; pin: string }) =>
    z.object({ key: z.string().min(1).max(80), pin: z.string() }).parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (data.pin.trim() !== expectedAdminPin()) {
      throw new Error("अमान्य एडमिन पिन।");
    }
    const sql = await getSql();
    await sql`delete from site_config where key = ${data.key}`;
    return { ok: true };
  });

export const listPieceOverrides = createServerFn({ method: "GET" })
  .inputValidator((data: { kind: SharedCategory }) =>
    z.object({ kind: kindSchema }).parse(data),
  )
  .handler(async ({ data }): Promise<PieceOverride[]> => {
    const sql = await getSql();
    const rows = await sql<{
      kind: string;
      item_id: string;
      category: string;
      title: string;
      note: string;
      body: string;
      hidden: boolean;
    }>`
      select kind, item_id, category, title, note, body, hidden
      from piece_overrides
      where kind = ${data.kind}
      order by item_id asc
    `;
    return rows.map((r) => ({
      kind: r.kind as SharedCategory,
      id: r.item_id,
      category: r.category ?? "",
      title: r.title,
      note: r.note ?? "",
      text: r.body,
      hidden: Boolean(r.hidden),
    }));
  });

export const savePieceOverride = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      kind: SharedCategory;
      id: string;
      category: string;
      title: string;
      note: string;
      text: string;
      hidden?: boolean;
      pin: string;
    }) =>
      z
        .object({
          kind: kindSchema,
          id: z.string().min(1).max(60),
          category: z.string().max(120).default(""),
          title: z.string().min(1).max(200),
          note: z.string().max(1000).default(""),
          text: z.string().min(1).max(20000),
          hidden: z.boolean().optional(),
          pin: z.string(),
        })
        .parse(data),
  )
  .handler(async ({ data }): Promise<PieceOverride> => {
    if (data.pin.trim() !== expectedAdminPin()) {
      throw new Error("अमान्य एडमिन पिन।");
    }
    const hidden = Boolean(data.hidden);
    const sql = await getSql();
    await sql`
      insert into piece_overrides (kind, item_id, category, title, note, body, hidden, updated_at)
      values (
        ${data.kind},
        ${data.id.trim()},
        ${data.category.trim()},
        ${data.title.trim()},
        ${data.note.trim()},
        ${data.text.trim()},
        ${hidden},
        now()
      )
      on conflict (kind, item_id)
      do update set
        category = excluded.category,
        title = excluded.title,
        note = excluded.note,
        body = excluded.body,
        hidden = excluded.hidden,
        updated_at = now()
    `;
    return {
      kind: data.kind,
      id: data.id.trim(),
      category: data.category.trim(),
      title: data.title.trim(),
      note: data.note.trim(),
      text: data.text.trim(),
      hidden,
    };
  });

export const resetPieceOverride = createServerFn({ method: "POST" })
  .inputValidator((data: { kind: SharedCategory; id: string; pin: string }) =>
    z
      .object({
        kind: kindSchema,
        id: z.string().min(1).max(60),
        pin: z.string(),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (data.pin.trim() !== expectedAdminPin()) {
      throw new Error("अमान्य एडमिन पिन।");
    }
    const sql = await getSql();
    await sql`
      delete from piece_overrides where kind = ${data.kind} and item_id = ${data.id.trim()}
    `;
    return { ok: true };
  });
