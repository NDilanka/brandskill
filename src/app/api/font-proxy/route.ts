import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 15;

const ALLOWED_HOSTS = new Set(["media.brand.dev", "fonts.gstatic.com"]);
const MAX_FONT_BYTES = 5 * 1024 * 1024;

function inferContentType(pathname: string, upstreamType: string | null): string {
  const lower = pathname.toLowerCase();
  if (lower.endsWith(".woff2")) return "font/woff2";
  if (lower.endsWith(".woff")) return "font/woff";
  if (lower.endsWith(".ttf")) return "font/ttf";
  if (lower.endsWith(".otf")) return "font/otf";
  return upstreamType || "application/octet-stream";
}

export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get("url");
  if (!rawUrl) {
    return NextResponse.json({ error: "Missing url parameter." }, { status: 400 });
  }

  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Invalid font URL." }, { status: 400 });
  }

  if (target.protocol !== "https:" || !ALLOWED_HOSTS.has(target.hostname)) {
    return NextResponse.json({ error: "Font host is not allowlisted." }, { status: 403 });
  }
  if (target.hostname === "media.brand.dev" && !target.pathname.startsWith("/fonts/")) {
    return NextResponse.json({ error: "Only /fonts/ assets may be proxied." }, { status: 403 });
  }

  try {
    const upstream = await fetch(target.toString(), {
      signal: AbortSignal.timeout(10_000),
      headers: { Accept: "font/woff2,font/woff,font/ttf,*/*" },
    });
    if (!upstream.ok) {
      return NextResponse.json({ error: `Upstream font returned ${upstream.status}` }, { status: 502 });
    }
    const buf = await upstream.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_FONT_BYTES) {
      return NextResponse.json({ error: "Invalid font payload size." }, { status: 502 });
    }

    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": inferContentType(target.pathname, upstream.headers.get("content-type")),
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch upstream font." }, { status: 502 });
  }
}
