import { NextRequest, NextResponse } from "next/server";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { allowRequest, createCommunityAdminClient, getRequestFingerprint, getVisitorHash, newVisitorToken, sameSiteRequest } from "@/lib/community-server";

const cookieName = "devotion_visitor";

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Invalid devotional." }, { status: 400 });
  const client = createPublicSupabaseClient();
  if (!client) return NextResponse.json({ error: "The heart count is temporarily unavailable." }, { status: 503 });
  const { data: count, error: countError } = await client.rpc("get_devotion_heart_count", { p_devotion_id: id });
  if (countError) {
    console.error("[community-hearts] Count lookup failed", { code: countError.code ?? "unknown" });
    return NextResponse.json({ error: "The heart count is temporarily unavailable." }, { status: 503 });
  }
  // The public RPC intentionally exposes only the count for a published entry.
  // Individual visitor hashes stay private; the write RPC enforces idempotency.
  return NextResponse.json({ count: Number(count ?? 0), reacted: false });
}

export async function POST(request: NextRequest) {
  if (!sameSiteRequest(request)) return NextResponse.json({ error: "This request could not be accepted." }, { status: 403 });
  const client = createCommunityAdminClient();
  const fingerprint = getRequestFingerprint(request);
  if (!client || !fingerprint) return NextResponse.json({ error: "Reactions are temporarily unavailable." }, { status: 503 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const id = body && typeof body === "object" ? (body as Record<string, unknown>).devotionId : null;
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Invalid devotional." }, { status: 400 });
  if (!(await allowRequest(client, "heart", fingerprint, 40, 60))) return NextResponse.json({ error: "Please wait a moment before reacting again." }, { status: 429 });
  const existingToken = request.cookies.get(cookieName)?.value;
  const token = existingToken && getVisitorHash(existingToken) ? existingToken : newVisitorToken();
  const visitorHash = getVisitorHash(token);
  if (!visitorHash) return NextResponse.json({ error: "Reactions are temporarily unavailable." }, { status: 503 });
  const { data, error } = await client.rpc("record_devotion_heart", { p_devotion_id: id, p_visitor_hash: visitorHash });
  if (error) {
    console.error("[community-hearts] Reaction failed", { code: error.code ?? "unknown" });
    return NextResponse.json({ error: "This devotional could not be reacted to." }, { status: 400 });
  }
  const response = NextResponse.json({ count: Number(data ?? 0), reacted: true });
  response.cookies.set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return response;
}
