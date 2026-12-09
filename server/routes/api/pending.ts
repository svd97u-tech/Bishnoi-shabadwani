import { getSql, type Sql } from "../../../src/lib/db";

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "Content-Type",
  "cache-control": "no-store",
  "content-type": "application/json; charset=utf-8",
};

type SharedCategory = "mantra" | "aarti" | "bhajan" | "sakhi" | "kritiyan";
const VALID_CATEGORIES = new Set<string>(["mantra", "aarti", "bhajan", "sakhi", "kritiyan"]);

type IncomingChange =
  | {
      kind: "shabad";
      summary?: string;
      sectionLabel?: string;
      previous?: unknown;
      id: number;
      opening: string;
      text: string;
      reset?: boolean;
    }
  | {
      kind: "piece";
      summary?: string;
      sectionLabel?: string;
      previous?: unknown;
      section: SharedCategory;
      id: string;
      category: string;
      title: string;
      note: string;
      text: string;
      hidden?: boolean;
      reset?: boolean;
    }
  | {
      kind: "shared_add";
      summary?: string;
      sectionLabel?: string;
      previous?: unknown;
      category: SharedCategory;
      title: string;
      text: string;
      subCategory?: string;
      note?: string;
    }
  | {
      kind: "shared_update";
      summary?: string;
      sectionLabel?: string;
      previous?: unknown;
      id: number;
      category: SharedCategory;
      title: string;
      text: string;
      subCategory?: string;
      note?: string;
    }
  | {
      kind: "shared_delete";
      summary?: string;
      sectionLabel?: string;
      previous?: unknown;
      id: number;
      category: SharedCategory;
    }
  | {
      kind: "site_config";
      summary?: string;
      sectionLabel?: string;
      previous?: unknown;
      configKey: string;
      payload?: unknown;
      reset?: boolean;
    };

interface ApiEvent {
  req?: Request;
}

function jsonResp(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS });
}

function expectedAdminPin(): string {
  const raw = typeof process !== "undefined" ? process.env.ADMIN_PIN : undefined;
  return raw && raw.trim() ? raw.trim() : "872523";
}

async function expectedApprovePin(sql: Sql): Promise<string> {
  try {
    const rows = await sql<{ payload: unknown }>`
      select payload from site_config where key = 'dev_approve_pin' limit 1
    `;
    const stored = rows[0]?.payload;
    if (typeof stored === "string" && stored.trim()) {
      return stored.trim();
    }
  } catch {
    // ignore lookup error and fall back to env/default
  }
  const raw = typeof process !== "undefined" ? process.env.APPROVE_PIN : undefined;
  return raw && raw.trim() ? raw.trim() : "291485";
}

async function ensurePendingTable(sql: Sql): Promise<void> {
  await sql`
    create table if not exists pending_changes (
      id         text primary key,
      kind       text not null,
      summary    text not null,
      payload    jsonb not null,
      created_at timestamptz not null default now()
    )
  `;
}

function dedupeIdForChange(c: IncomingChange): string {
  switch (c.kind) {
    case "shabad":
      return `shabad:${c.id}`;
    case "piece":
      return `piece:${c.section}:${c.id}`;
    case "site_config":
      return `site_config:${c.configKey}`;
    case "shared_update":
      return `shared_update:${c.id}`;
    case "shared_delete":
      return `shared_delete:${c.id}`;
    case "shared_add":
      return `shared_add:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`;
  }
}

function validateChange(raw: unknown): IncomingChange | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  const sectionLabel = typeof c.sectionLabel === "string" ? c.sectionLabel.trim() : undefined;
  const previous = c.previous !== undefined ? c.previous : undefined;
  const kind = c.kind;
  if (kind === "shabad") {
    const id = Number(c.id);
    if (!Number.isInteger(id) || id < 1 || id > 120) return null;
    if (typeof c.opening !== "string" || typeof c.text !== "string") return null;
    return {
      kind: "shabad",
      summary: typeof c.summary === "string" ? c.summary : `शब्द ${id} बदलाव`,
      sectionLabel,
      previous,
      id,
      opening: c.opening,
      text: c.text,
      reset: Boolean(c.reset),
    };
  }
  if (kind === "piece") {
    if (typeof c.section !== "string" || !VALID_CATEGORIES.has(c.section)) return null;
    if (typeof c.id !== "string" || !c.id.trim()) return null;
    if (typeof c.title !== "string" || typeof c.text !== "string") return null;
    return {
      kind: "piece",
      summary: typeof c.summary === "string" ? c.summary : c.title,
      sectionLabel,
      previous,
      section: c.section as SharedCategory,
      id: c.id.trim(),
      category: typeof c.category === "string" ? c.category : "",
      title: c.title,
      note: typeof c.note === "string" ? c.note : "",
      text: c.text,
      hidden: Boolean(c.hidden),
      reset: Boolean(c.reset),
    };
  }
  if (kind === "shared_add") {
    if (typeof c.category !== "string" || !VALID_CATEGORIES.has(c.category)) return null;
    if (typeof c.title !== "string" || typeof c.text !== "string") return null;
    return {
      kind: "shared_add",
      summary: typeof c.summary === "string" ? c.summary : c.title,
      sectionLabel,
      previous,
      category: c.category as SharedCategory,
      title: c.title,
      text: c.text,
      subCategory: typeof c.subCategory === "string" ? c.subCategory : "",
      note: typeof c.note === "string" ? c.note : "",
    };
  }
  if (kind === "shared_update") {
    const id = Number(c.id);
    if (!Number.isInteger(id) || id < 1) return null;
    if (typeof c.category !== "string" || !VALID_CATEGORIES.has(c.category)) return null;
    if (typeof c.title !== "string" || typeof c.text !== "string") return null;
    return {
      kind: "shared_update",
      summary: typeof c.summary === "string" ? c.summary : c.title,
      sectionLabel,
      previous,
      id,
      category: c.category as SharedCategory,
      title: c.title,
      text: c.text,
      subCategory: typeof c.subCategory === "string" ? c.subCategory : "",
      note: typeof c.note === "string" ? c.note : "",
    };
  }
  if (kind === "shared_delete") {
    const id = Number(c.id);
    if (!Number.isInteger(id) || id < 1) return null;
    if (typeof c.category !== "string" || !VALID_CATEGORIES.has(c.category)) return null;
    return {
      kind: "shared_delete",
      summary: typeof c.summary === "string" ? c.summary : `सामग्री हटाना (${id})`,
      sectionLabel,
      previous,
      id,
      category: c.category as SharedCategory,
    };
  }
  if (kind === "site_config") {
    if (typeof c.configKey !== "string" || !c.configKey.trim()) return null;
    const key = c.configKey.trim();
    if (key === "dev_approve_pin" || key.length > 80) return null;
    return {
      kind: "site_config",
      summary: typeof c.summary === "string" ? c.summary : `सेटिंग: ${key}`,
      sectionLabel,
      previous,
      configKey: key,
      payload: c.payload,
      reset: Boolean(c.reset),
    };
  }
  return null;
}

async function applyPendingChange(sql: Sql, c: IncomingChange): Promise<void> {
  switch (c.kind) {
    case "shabad":
      if (c.reset) {
        await sql`delete from shabad_overrides where shabad_id = ${c.id}`;
      } else {
        await sql`
          insert into shabad_overrides (shabad_id, opening, body, updated_at)
          values (${c.id}, ${c.opening.trim()}, ${c.text.trim()}, now())
          on conflict (shabad_id)
          do update set opening = excluded.opening, body = excluded.body, updated_at = now()
        `;
      }
      return;
    case "piece":
      if (c.reset) {
        await sql`
          delete from piece_overrides where kind = ${c.section} and item_id = ${c.id}
        `;
      } else {
        await sql`
          insert into piece_overrides (kind, item_id, category, title, note, body, hidden, updated_at)
          values (
            ${c.section},
            ${c.id},
            ${c.category.trim()},
            ${c.title.trim()},
            ${c.note.trim()},
            ${c.text.trim()},
            ${Boolean(c.hidden)},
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
      }
      return;
    case "shared_add":
      await sql`
        insert into shared_texts (category, title, body, sub_category, note)
        values (
          ${c.category},
          ${c.title.trim()},
          ${c.text.trim()},
          ${(c.subCategory ?? "").trim()},
          ${(c.note ?? "").trim()}
        )
      `;
      return;
    case "shared_update":
      await sql`
        update shared_texts
        set
          title = ${c.title.trim()},
          body = ${c.text.trim()},
          sub_category = ${(c.subCategory ?? "").trim()},
          note = ${(c.note ?? "").trim()}
        where id = ${c.id}
      `;
      return;
    case "shared_delete":
      await sql`delete from shared_texts where id = ${c.id}`;
      return;
    case "site_config":
      if (c.reset) {
        await sql`delete from site_config where key = ${c.configKey}`;
      } else {
        const serialized = JSON.stringify(c.payload ?? null);
        await sql`
          insert into site_config (key, payload, updated_at)
          values (${c.configKey}, ${serialized}::jsonb, now())
          on conflict (key)
          do update set payload = excluded.payload, updated_at = now()
        `;
      }
      return;
  }
}

function parseJsonPayload(raw: unknown): IncomingChange | null {
  if (typeof raw === "string") {
    try {
      return validateChange(JSON.parse(raw));
    } catch {
      return null;
    }
  }
  return validateChange(raw);
}

export default async function pendingHandler(event: ApiEvent): Promise<Response> {
  const method = (event?.req?.method ?? "GET").toUpperCase();
  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (method === "GET") {
    try {
      const sql = await getSql();
      await ensurePendingTable(sql);
      const rows = await sql<{ total: number }>`
        select count(*)::int as total from pending_changes
      `;
      return jsonResp({ ok: true, count: Number(rows[0]?.total ?? 0) });
    } catch {
      return jsonResp({ ok: true, count: 0 });
    }
  }
  if (method !== "POST") {
    return jsonResp({ ok: false, error: "Method not allowed" }, 405);
  }

  let body: Record<string, unknown>;
  try {
    body = (await event.req?.json()) as Record<string, unknown>;
  } catch {
    return jsonResp({ ok: false, error: "अमान्य अनुरोध।" }, 400);
  }

  const action = typeof body.action === "string" ? body.action : "";
  const pin = typeof body.pin === "string" ? body.pin.trim() : "";
  const approvePin = typeof body.approvePin === "string" ? body.approvePin.trim() : "";

  try {
    const sql = await getSql();
    await ensurePendingTable(sql);

    if (action === "verify_admin") {
      return jsonResp({ ok: pin === expectedAdminPin() });
    }

    if (action === "verify_approve") {
      const expected = await expectedApprovePin(sql);
      return jsonResp({ ok: approvePin === expected });
    }

    if (action === "change_approve_pin") {
      const cur = typeof body.currentApprovePin === "string" ? body.currentApprovePin.trim() : "";
      const next = typeof body.nextApprovePin === "string" ? body.nextApprovePin.trim() : "";
      const expected = await expectedApprovePin(sql);
      if (cur !== expected) {
        return jsonResp({ ok: false, error: "वर्तमान अप्रूवल पासवर्ड गलत है।" }, 403);
      }
      if (next.length < 4 || next.length > 40) {
        return jsonResp({ ok: false, error: "नया पासवर्ड 4 से 40 अक्षरों का होना चाहिए।" }, 400);
      }
      const serialized = JSON.stringify(next);
      await sql`
        insert into site_config (key, payload, updated_at)
        values ('dev_approve_pin', ${serialized}::jsonb, now())
        on conflict (key)
        do update set payload = excluded.payload, updated_at = now()
      `;
      return jsonResp({ ok: true });
    }

    if (action === "stage") {
      if (pin !== expectedAdminPin()) {
        return jsonResp({ ok: false, error: "अमान्य डेवलपर पिन।" }, 403);
      }
      const change = validateChange(body.change);
      if (!change) {
        return jsonResp({ ok: false, error: "अमान्य बदलाव डेटा।" }, 400);
      }
      const id = dedupeIdForChange(change);
      const summary = (change.summary ?? change.kind).trim().slice(0, 200);
      const serialized = JSON.stringify(change);
      await sql`
        insert into pending_changes (id, kind, summary, payload, created_at)
        values (${id}, ${change.kind}, ${summary}, ${serialized}::jsonb, now())
        on conflict (id)
        do update set
          kind = excluded.kind,
          summary = excluded.summary,
          payload = excluded.payload,
          created_at = now()
      `;
      return jsonResp({ ok: true, uid: id });
    }

    if (action === "commit") {
      const expectedApprove = await expectedApprovePin(sql);
      if (pin !== expectedAdminPin() || approvePin !== expectedApprove) {
        return jsonResp({ ok: false, error: "अमान्य डेवलपर या अप्रूवल पासवर्ड।" }, 403);
      }
      const change = validateChange(body.change);
      if (!change) {
        return jsonResp({ ok: false, error: "अमान्य बदलाव डेटा।" }, 400);
      }
      await applyPendingChange(sql, change);
      // Clear any stale matching pending entry for the same item
      const id = dedupeIdForChange(change);
      if (!id.startsWith("shared_add:")) {
        await sql`delete from pending_changes where id = ${id}`;
      }
      return jsonResp({ ok: true });
    }

    if (action === "list") {
      const expectedApprove = await expectedApprovePin(sql);
      const canView =
        pin === expectedAdminPin() || (Boolean(approvePin) && approvePin === expectedApprove);
      if (!canView) {
        return jsonResp({ ok: false, error: "अनाधिकृत अनुरोध।" }, 403);
      }
      const rows = await sql<{
        id: string;
        kind: string;
        summary: string;
        payload: unknown;
        created_at: string;
      }>`
        select id, kind, summary, payload, created_at
        from pending_changes
        order by created_at asc
      `;
      const items = rows
        .map((row) => {
          const parsed = parseJsonPayload(row.payload);
          if (!parsed) return null;
          return {
            ...parsed,
            uid: row.id,
            summary: row.summary,
            createdAt: Date.parse(row.created_at) || Date.now(),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
      return jsonResp({ ok: true, items });
    }

    if (action === "remove") {
      const expectedApprove = await expectedApprovePin(sql);
      const canEdit =
        pin === expectedAdminPin() || (Boolean(approvePin) && approvePin === expectedApprove);
      if (!canEdit) {
        return jsonResp({ ok: false, error: "अनाधिकृत अनुरोध।" }, 403);
      }
      const uid = typeof body.uid === "string" ? body.uid.trim() : "";
      if (!uid) {
        return jsonResp({ ok: false, error: "अमान्य ID।" }, 400);
      }
      await sql`delete from pending_changes where id = ${uid}`;
      return jsonResp({ ok: true });
    }

    if (action === "approve") {
      const expectedApprove = await expectedApprovePin(sql);
      if (!approvePin || approvePin !== expectedApprove) {
        return jsonResp({ ok: false, error: "गलत अप्रूवल पासवर्ड।" }, 403);
      }
      const uid = typeof body.uid === "string" ? body.uid.trim() : "";
      const rows = uid
        ? await sql<{ id: string; payload: unknown }>`
            select id, payload from pending_changes where id = ${uid}
          `
        : await sql<{ id: string; payload: unknown }>`
            select id, payload from pending_changes order by created_at asc
          `;
      let approvedCount = 0;
      for (const row of rows) {
        const parsed = parseJsonPayload(row.payload);
        if (parsed) {
          await applyPendingChange(sql, parsed);
          approvedCount += 1;
        }
        await sql`delete from pending_changes where id = ${row.id}`;
      }
      return jsonResp({ ok: true, approvedCount });
    }

    return jsonResp({ ok: false, error: "अज्ञात क्रिया।" }, 400);
  } catch (err) {
    return jsonResp(
      { ok: false, error: err instanceof Error ? err.message : "सर्वर त्रुटि।" },
      500,
    );
  }
}
