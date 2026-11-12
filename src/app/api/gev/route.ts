import { NextResponse } from "next/server";

/* ── GEV health proxy (Holodeck GEV carousel tile micro-feed) ─────────────
   GET /api/gev → pipes the GEV service health JSON (container gev:5001,
   host :7004) onto the dashboard origin so the main-page carousel tile
   shows a live "globe online / globe dark" status. Pure passthrough with
   graceful failure — a dark GEV must never break the Holodeck HUD. */

export const dynamic = "force-dynamic";

export async function GET() {
  const base = process.env.GEV_SERVICE_URL || "http://gev:5001";
  try {
    const res = await fetch(`${base}/api/gev/health`, {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json(
        { status: "unreachable" },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }
    const data = await res.json();
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { status: "unreachable" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}