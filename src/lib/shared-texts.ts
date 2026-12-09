import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";

const categorySchema = z.enum(["mantra", "aarti", "bhajan", "sakhi", "kritiyan"]);
export type SharedCategory = z.infer<typeof categorySchema>;

export type SharedText = {
  id: number;
  category: SharedCategory;
  title: string;
  text: string;
  subCategory: string;
  note: string;
};

export type ShabadOverride = {
  id: number;
  opening: string;
  text: string;
};

export type MantraOverride = {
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

async function expectedApprovePin(): Promise<string> {
  try {
    const sql = await getSql();
    const rows = await sql<{ payload: unknown }>`
      select payload from site_config where key = 'dev_approve_pin' limit 1
    `;
    const stored = rows[0]?.payload;
    if (typeof stored === "string" && stored.trim()) {
      return stored.trim();
    }
  } catch {
    // fallback cleanly to env/default
  }
  const raw = typeof process !== "undefined" ? process.env.APPROVE_PIN : undefined;
  return raw && raw.trim() ? raw.trim() : "291485";
}

export const listSharedTexts = createServerFn({ method: "GET" })
  .inputValidator((data: { category: SharedCategory }) =>
    z.object({ category: categorySchema }).parse(data),
  )
  .handler(async ({ data }): Promise<SharedText[]> => {
    const sql = await getSql();
    const rows = await sql<{
      id: number;
      category: string;
      title: string;
      body: string;
      sub_category: string;
      note: string;
    }>`
      select id, category, title, body, sub_category, note
      from shared_texts
      where category = ${data.category}
      order by id desc
    `;
    return rows.map((r) => ({
      id: Number(r.id),
      category: r.category as SharedCategory,
      title: r.title,
      text: r.body,
      subCategory: r.sub_category ?? "",
      note: r.note ?? "",
    }));
  });

export const verifyAdminPin = createServerFn({ method: "POST" })
  .inputValidator((data: { pin: string }) => z.object({ pin: z.string() }).parse(data))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    return { ok: data.pin.trim() === expectedAdminPin() };
  });

export const verifyApprovePin = createServerFn({ method: "POST" })
  .inputValidator((data: { pin: string; approvePin: string }) =>
    z.object({ pin: z.string(), approvePin: z.string() }).parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (data.pin.trim() !== expectedAdminPin()) return { ok: false };
    const expected = await expectedApprovePin();
    return { ok: data.approvePin.trim() === expected };
  });

export const changeApprovePin = createServerFn({ method: "POST" })
  .inputValidator(
    (data: { pin: string; currentApprovePin: string; nextApprovePin: string }) =>
      z
        .object({
          pin: z.string(),
          currentApprovePin: z.string(),
          nextApprovePin: z.string().min(4).max(40),
        })
        .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (data.pin.trim() !== expectedAdminPin()) {
      throw new Error("अमान्य एडमिन पिन।");
    }
    const expected = await expectedApprovePin();
    if (data.currentApprovePin.trim() !== expected) {
      throw new Error("वर्तमान अप्रूवल पासवर्ड गलत है।");
    }
    const serialized = JSON.stringify(data.nextApprovePin.trim());
    const sql = await getSql();
    await sql`
      insert into site_config (key, payload, updated_at)
      values ('dev_approve_pin', ${serialized}::jsonb, now())
      on conflict (key)
      do update set payload = excluded.payload, updated_at = now()
    `;
    return { ok: true };
  });

export const addSharedText = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      category: SharedCategory;
      title: string;
      text: string;
      subCategory?: string;
      note?: string;
      pin: string;
    }) =>
      z
        .object({
          category: categorySchema,
          title: z.string().min(1).max(200),
          text: z.string().min(1).max(20000),
          subCategory: z.string().max(120).optional(),
          note: z.string().max(1000).optional(),
          pin: z.string(),
        })
        .parse(data),
  )
  .handler(async ({ data }): Promise<SharedText> => {
    if (data.pin.trim() !== expectedAdminPin()) {
      throw new Error("अमान्य एडमिन पिन।");
    }
    const subCategory = (data.subCategory ?? "").trim();
    const note = (data.note ?? "").trim();
    const sql = await getSql();
    const rows = await sql<{
      id: number;
      category: string;
      title: string;
      body: string;
      sub_category: string;
      note: string;
    }>`
      insert into shared_texts (category, title, body, sub_category, note)
      values (${data.category}, ${data.title.trim()}, ${data.text.trim()}, ${subCategory}, ${note})
      returning id, category, title, body, sub_category, note
    `;
    const row = rows[0];
    if (!row) throw new Error("सहेजने में त्रुटि हुई।");
    return {
      id: Number(row.id),
      category: row.category as SharedCategory,
      title: row.title,
      text: row.body,
      subCategory: row.sub_category ?? "",
      note: row.note ?? "",
    };
  });

export const updateSharedText = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      id: number;
      title: string;
      text: string;
      subCategory?: string;
      note?: string;
      pin: string;
    }) =>
      z
        .object({
          id: z.number().int().positive(),
          title: z.string().min(1).max(200),
          text: z.string().min(1).max(20000),
          subCategory: z.string().max(120).optional(),
          note: z.string().max(1000).optional(),
          pin: z.string(),
        })
        .parse(data),
  )
  .handler(async ({ data }): Promise<SharedText> => {
    if (data.pin.trim() !== expectedAdminPin()) {
      throw new Error("अमान्य एडमिन पिन।");
    }
    const subCategory = (data.subCategory ?? "").trim();
    const note = (data.note ?? "").trim();
    const sql = await getSql();
    const rows = await sql<{
      id: number;
      category: string;
      title: string;
      body: string;
      sub_category: string;
      note: string;
    }>`
      update shared_texts
      set
        title = ${data.title.trim()},
        body = ${data.text.trim()},
        sub_category = coalesce(nullif(${subCategory}, ''), sub_category),
        note = ${note}
      where id = ${data.id}
      returning id, category, title, body, sub_category, note
    `;
    const row = rows[0];
    if (!row) throw new Error("अभिलेख नहीं मिला।");
    return {
      id: Number(row.id),
      category: row.category as SharedCategory,
      title: row.title,
      text: row.body,
      subCategory: row.sub_category ?? "",
      note: row.note ?? "",
    };
  });

export const deleteSharedText = createServerFn({ method: "POST" })
  .inputValidator((data: { id: number; pin: string }) =>
    z.object({ id: z.number().int().positive(), pin: z.string() }).parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (data.pin.trim() !== expectedAdminPin()) {
      throw new Error("अमान्य एडमिन पिन।");
    }
    const sql = await getSql();
    await sql`delete from shared_texts where id = ${data.id}`;
    return { ok: true };
  });

export const listShabadOverrides = createServerFn({ method: "GET" }).handler(
  async (): Promise<ShabadOverride[]> => {
    const sql = await getSql();
    const rows = await sql<{ shabad_id: number; opening: string; body: string }>`
      select shabad_id, opening, body
      from shabad_overrides
      order by shabad_id asc
    `;
    return rows.map((r) => ({
      id: Number(r.shabad_id),
      opening: r.opening,
      text: r.body,
    }));
  },
);

export const saveShabadOverride = createServerFn({ method: "POST" })
  .inputValidator(
    (data: { id: number; opening: string; text: string; pin: string }) =>
      z
        .object({
          id: z.number().int().min(1).max(120),
          opening: z.string().min(1).max(300),
          text: z.string().min(1).max(20000),
          pin: z.string(),
        })
        .parse(data),
  )
  .handler(async ({ data }): Promise<ShabadOverride> => {
    if (data.pin.trim() !== expectedAdminPin()) {
      throw new Error("अमान्य एडमिन पिन।");
    }
    const sql = await getSql();
    await sql`
      insert into shabad_overrides (shabad_id, opening, body, updated_at)
      values (${data.id}, ${data.opening.trim()}, ${data.text.trim()}, now())
      on conflict (shabad_id)
      do update set opening = excluded.opening, body = excluded.body, updated_at = now()
    `;
    return {
      id: data.id,
      opening: data.opening.trim(),
      text: data.text.trim(),
    };
  });

export const resetShabadOverride = createServerFn({ method: "POST" })
  .inputValidator((data: { id: number; pin: string }) =>
    z.object({ id: z.number().int().min(1).max(120), pin: z.string() }).parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (data.pin.trim() !== expectedAdminPin()) {
      throw new Error("अमान्य एडमिन पिन।");
    }
    const sql = await getSql();
    await sql`delete from shabad_overrides where shabad_id = ${data.id}`;
    return { ok: true };
  });

export const listMantraOverrides = createServerFn({ method: "GET" }).handler(
  async (): Promise<MantraOverride[]> => {
    const sql = await getSql();
    const rows = await sql<{
      mantra_id: string;
      category: string;
      title: string;
      note: string;
      body: string;
      hidden: boolean;
    }>`
      select mantra_id, category, title, note, body, hidden
      from mantra_overrides
      order by mantra_id asc
    `;
    return rows.map((r) => ({
      id: r.mantra_id,
      category: r.category,
      title: r.title,
      note: r.note,
      text: r.body,
      hidden: Boolean(r.hidden),
    }));
  },
);

export const saveMantraOverride = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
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
          id: z.string().min(1).max(60),
          category: z.string().min(1).max(120),
          title: z.string().min(1).max(200),
          note: z.string().max(1000).default(""),
          text: z.string().min(1).max(20000),
          hidden: z.boolean().optional(),
          pin: z.string(),
        })
        .parse(data),
  )
  .handler(async ({ data }): Promise<MantraOverride> => {
    if (data.pin.trim() !== expectedAdminPin()) {
      throw new Error("अमान्य एडमिन पिन।");
    }
    const hidden = Boolean(data.hidden);
    const sql = await getSql();
    await sql`
      insert into mantra_overrides (mantra_id, category, title, note, body, hidden, updated_at)
      values (
        ${data.id.trim()},
        ${data.category.trim()},
        ${data.title.trim()},
        ${data.note.trim()},
        ${data.text.trim()},
        ${hidden},
        now()
      )
      on conflict (mantra_id)
      do update set
        category = excluded.category,
        title = excluded.title,
        note = excluded.note,
        body = excluded.body,
        hidden = excluded.hidden,
        updated_at = now()
    `;
    return {
      id: data.id.trim(),
      category: data.category.trim(),
      title: data.title.trim(),
      note: data.note.trim(),
      text: data.text.trim(),
      hidden,
    };
  });

export const resetMantraOverride = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; pin: string }) =>
    z.object({ id: z.string().min(1).max(60), pin: z.string() }).parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (data.pin.trim() !== expectedAdminPin()) {
      throw new Error("अमान्य एडमिन पिन।");
    }
    const sql = await getSql();
    await sql`delete from mantra_overrides where mantra_id = ${data.id.trim()}`;
    return { ok: true };
  });
