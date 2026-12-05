import { createHmac, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

export function createCommunityAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

function hmac(value: string) {
  const secret = process.env.COMMUNITY_RATE_LIMIT_SECRET;
  if (!secret || secret.length < 32) return null;
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function getRequestFingerprint(request: NextRequest) {
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return ip ? hmac(`ip:${ip}`) : null;
}

export function getVisitorHash(token: string) { return /^[A-Za-z0-9_-]{40,80}$/.test(token) ? hmac(`visitor:${token}`) : null; }
export function newVisitorToken() { return randomBytes(32).toString("base64url"); }

export async function allowRequest(client: NonNullable<ReturnType<typeof createCommunityAdminClient>>, action: "comment" | "heart", fingerprint: string, limit: number, seconds: number) {
  const { data, error } = await client.rpc("consume_community_rate_limit", {
    p_action: action, p_fingerprint: fingerprint, p_limit: limit, p_window_seconds: seconds,
  });
  return !error && data === true;
}

export function sameSiteRequest(request: NextRequest) {
  const origin = request.headers.get("origin");
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!origin || !site) return false;
  try { return new URL(origin).origin === new URL(site).origin; } catch { return false; }
}

