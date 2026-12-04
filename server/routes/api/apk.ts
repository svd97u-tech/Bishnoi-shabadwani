const GITHUB_LATEST_API =
  "https://api.github.com/repos/svd97u-tech/Bishnoi-shabadwani/releases/latest";

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "Content-Type",
};

interface ApkEvent {
  url?: URL;
  req?: { method?: string };
}

type ApkMeta = {
  tag: string;
  name: string;
  size: number;
  sizeMb: string | null;
  url: string;
};

let cachedMeta: { value: ApkMeta; at: number } | null = null;
const META_TTL_MS = 15_000;

async function resolveLatestApkMeta(): Promise<ApkMeta> {
  if (cachedMeta && Date.now() - cachedMeta.at < META_TTL_MS) {
    return cachedMeta.value;
  }

  const res = await fetch(GITHUB_LATEST_API, {
    headers: {
      accept: "application/vnd.github+json",
      "user-agent": "bishnoi-shabadwani-app",
    },
  });
  if (!res.ok) {
    throw new Error(`Release lookup failed (${res.status})`);
  }
  const data = (await res.json()) as {
    tag_name?: string;
    assets?: Array<{ name?: string; browser_download_url?: string; size?: number }>;
  };

  const apk = data.assets?.find((a) => a.name?.endsWith(".apk") && a.browser_download_url);
  if (!apk?.browser_download_url) {
    throw new Error("APK asset not found in latest release");
  }

  const size = Number(apk.size ?? 0);
  const meta: ApkMeta = {
    tag: data.tag_name ?? "latest",
    name: apk.name ?? "bishnoi-shabadwani.apk",
    size,
    sizeMb: size > 0 ? `${(size / (1024 * 1024)).toFixed(1)} MB` : null,
    url: apk.browser_download_url,
  };
  cachedMeta = { value: meta, at: Date.now() };
  return meta;
}

export default async function apkHandler(event: ApkEvent): Promise<Response> {
  const method = (event?.req?.method ?? "GET").toUpperCase();
  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (method !== "GET" && method !== "HEAD") {
    return new Response(JSON.stringify({ ok: false, error: "Method not allowed" }), {
      status: 405,
      headers: { ...CORS_HEADERS, "content-type": "application/json; charset=utf-8" },
    });
  }

  try {
    const meta = await resolveLatestApkMeta();
    const wantMeta = event?.url?.searchParams?.get("meta") === "1";
    if (wantMeta) {
      return new Response(method === "HEAD" ? null : JSON.stringify({ ok: true, ...meta }), {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-cache",
        },
      });
    }

    const upstream = await fetch(meta.url, {
      method: method === "HEAD" ? "HEAD" : "GET",
      redirect: "follow",
      headers: { "user-agent": "bishnoi-shabadwani-app" },
    });
    if (!upstream.ok) {
      return new Response(JSON.stringify({ ok: false, error: "Upstream download failed" }), {
        status: 502,
        headers: { ...CORS_HEADERS, "content-type": "application/json; charset=utf-8" },
      });
    }

    const headers = new Headers(CORS_HEADERS);
    headers.set("content-type", "application/vnd.android.package-archive");
    headers.set("content-disposition", `attachment; filename="${meta.name}"`);
    headers.set("cache-control", "no-store");
    const len = upstream.headers.get("content-length") || (meta.size > 0 ? String(meta.size) : "");
    if (len) headers.set("content-length", len);

    return new Response(method === "HEAD" ? null : upstream.body, {
      status: 200,
      headers,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : "APK lookup failed",
      }),
      {
        status: 502,
        headers: { ...CORS_HEADERS, "content-type": "application/json; charset=utf-8" },
      },
    );
  }
}
