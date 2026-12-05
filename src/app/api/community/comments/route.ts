import { NextRequest, NextResponse } from "next/server";
import {
  allowRequest,
  createCommunityAdminClient,
  getRequestFingerprint,
  getVisitorHash,
  newVisitorToken,
  sameSiteRequest,
} from "@/lib/community-server";
import { cleanCommunityText, isValidCommentInput } from "@/lib/community-input";

const COMMENT_SESSION_COOKIE = "devotion_comment_session";
const UUID_PATTERN = /^[0-9a-f-]{36}$/i;

function getSessionVisitorHash(request: NextRequest): string | null {
  const token = request.cookies.get(COMMENT_SESSION_COOKIE)?.value;
  return token ? getVisitorHash(token) : null;
}

export async function GET(request: NextRequest) {
  const devotionId = request.nextUrl.searchParams.get("devotionId") ?? "";
  if (!UUID_PATTERN.test(devotionId)) {
    return NextResponse.json({ error: "Invalid devotional." }, { status: 400 });
  }
  const visitorHash = getSessionVisitorHash(request);
  if (!visitorHash) {
    return NextResponse.json({ ownIds: [] });
  }
  const client = createCommunityAdminClient();
  if (!client) {
    return NextResponse.json({ ownIds: [] });
  }
  const { data, error } = await client.rpc("get_own_comment_ids", {
    p_devotion_id: devotionId,
    p_visitor_hash: visitorHash,
  });
  if (error || !Array.isArray(data)) {
    return NextResponse.json({ ownIds: [] });
  }
  const ownIds = data
    .map((row) => (row && typeof row === "object" ? (row as { id?: unknown }).id : null))
    .filter((id): id is string => typeof id === "string");
  return NextResponse.json({ ownIds });
}

export async function POST(request: NextRequest) {
  if (!sameSiteRequest(request)) return NextResponse.json({ error: "This request could not be accepted." }, { status: 403 });
  const client = createCommunityAdminClient();
  const fingerprint = getRequestFingerprint(request);
  if (!client || !fingerprint) return NextResponse.json({ error: "Comments are temporarily unavailable." }, { status: 503 });
  let input: unknown;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Enter a name and comment." }, { status: 400 }); }
  if (!input || typeof input !== "object") return NextResponse.json({ error: "Enter a name and comment." }, { status: 400 });
  const data = input as Record<string, unknown>;
  if (typeof data.website === "string" && data.website.trim()) return NextResponse.json({ accepted: true, message: "Thank you for sharing your thought." });
  if (typeof data.displayName !== "string" || data.displayName.length > 60 || typeof data.body !== "string" || data.body.length > 2000) {
    return NextResponse.json({ error: "Please provide a name (up to 60 characters) and a comment (up to 2,000 characters)." }, { status: 400 });
  }
  const devotionId = typeof data.devotionId === "string" && UUID_PATTERN.test(data.devotionId) ? data.devotionId : "";
  if (!isValidCommentInput(data.displayName, data.body)) return NextResponse.json({ error: "Please provide a name (up to 60 characters) and a comment (up to 2,000 characters)." }, { status: 400 });
  const displayName = cleanCommunityText(data.displayName as string, 60);
  const body = cleanCommunityText(data.body as string, 2000);
  if (!devotionId || !displayName || !body || displayName.length > 60 || body.length > 2000 || JSON.stringify(input).length > 9000) {
    return NextResponse.json({ error: "Please provide a name (up to 60 characters) and a comment (up to 2,000 characters)." }, { status: 400 });
  }
  if (!(await allowRequest(client, "comment", fingerprint, 5, 900))) return NextResponse.json({ error: "Please wait a little before sending another comment." }, { status: 429 });

  const existingToken = request.cookies.get(COMMENT_SESSION_COOKIE)?.value;
  const token = existingToken && getVisitorHash(existingToken) ? existingToken : newVisitorToken();
  const visitorHash = getVisitorHash(token);
  if (!visitorHash) return NextResponse.json({ error: "Comments are temporarily unavailable." }, { status: 503 });

  const { data: commentId, error } = await client.rpc("submit_community_comment", {
    p_devotion_id: devotionId,
    p_display_name: displayName,
    p_body: body,
    p_visitor_hash: visitorHash,
  });
  if (error) {
    console.error("[community-comment] Submission failed", { code: error.code ?? "unknown" });
    return NextResponse.json({ error: "This comment could not be submitted. Please try again." }, { status: 400 });
  }
  if (typeof commentId !== "string") return NextResponse.json({ error: "This comment could not be submitted. Please try again." }, { status: 500 });

  const response = NextResponse.json({
    accepted: true,
    message: "Thank you. Your comment is now visible.",
    comment: { id: commentId, display_name: displayName, body, created_at: new Date().toISOString() },
  }, { status: 201 });

  // Session cookie (no maxAge/expires): cleared automatically when the browser session ends.
  response.cookies.set(COMMENT_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
  return response;
}

export async function DELETE(request: NextRequest) {
  if (!sameSiteRequest(request)) {
    return NextResponse.json({ error: "This request could not be accepted." }, { status: 403 });
  }
  const visitorHash = getSessionVisitorHash(request);
  if (!visitorHash) {
    return NextResponse.json({ error: "You can only delete comments from your current session." }, { status: 403 });
  }
  const client = createCommunityAdminClient();
  if (!client) {
    return NextResponse.json({ error: "Comments are temporarily unavailable." }, { status: 503 });
  }
  let input: unknown;
  try { input = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid comment request." }, { status: 400 });
  }
  const commentId = input && typeof input === "object" ? (input as Record<string, unknown>).commentId : null;
  if (typeof commentId !== "string" || !UUID_PATTERN.test(commentId)) {
    return NextResponse.json({ error: "Invalid comment." }, { status: 400 });
  }
  const { data: deleted, error } = await client.rpc("delete_own_community_comment", {
    p_comment_id: commentId,
    p_visitor_hash: visitorHash,
  });
  if (error) {
    console.error("[community-comment] Delete failed", { code: error.code ?? "unknown" });
    return NextResponse.json({ error: "This comment could not be deleted." }, { status: 400 });
  }
  if (deleted !== true) {
    return NextResponse.json({ error: "You can only delete your own comments from this session." }, { status: 403 });
  }
  return NextResponse.json({ deleted: true, commentId });
}
