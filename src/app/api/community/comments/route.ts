import { NextRequest, NextResponse } from "next/server";
import { allowRequest, createCommunityAdminClient, getRequestFingerprint, sameSiteRequest } from "@/lib/community-server";
import { cleanCommunityText, isValidCommentInput } from "@/lib/community-input";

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
  const devotionId = typeof data.devotionId === "string" && /^[0-9a-f-]{36}$/i.test(data.devotionId) ? data.devotionId : "";
  if (!isValidCommentInput(data.displayName, data.body)) return NextResponse.json({ error: "Please provide a name (up to 60 characters) and a comment (up to 2,000 characters)." }, { status: 400 });
  const displayName = cleanCommunityText(data.displayName as string, 60);
  const body = cleanCommunityText(data.body as string, 2000);
  if (!devotionId || !displayName || !body || displayName.length > 60 || body.length > 2000 || JSON.stringify(input).length > 9000) {
    return NextResponse.json({ error: "Please provide a name (up to 60 characters) and a comment (up to 2,000 characters)." }, { status: 400 });
  }
  if (!(await allowRequest(client, "comment", fingerprint, 5, 900))) return NextResponse.json({ error: "Please wait a little before sending another comment." }, { status: 429 });
  const { data: commentId, error } = await client.rpc("submit_community_comment", { p_devotion_id: devotionId, p_display_name: displayName, p_body: body });
  if (error) {
    console.error("[community-comment] Submission failed", { code: error.code ?? "unknown" });
    return NextResponse.json({ error: "This comment could not be submitted. Please try again." }, { status: 400 });
  }
  if (typeof commentId !== "string") return NextResponse.json({ error: "This comment could not be submitted. Please try again." }, { status: 500 });
  return NextResponse.json({
    accepted: true,
    message: "Thank you. Your comment is now visible.",
    comment: { id: commentId, display_name: displayName, body, created_at: new Date().toISOString() },
  }, { status: 201 });
}
