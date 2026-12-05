"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { isSiteOwner } from "@/lib/auth";
import { hasDocumentContent, parseDocumentJson, plainText, slugify, validateDocument, type RichNode } from "@/lib/content";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const RECOVERY_COOKIE = "jdd-password-recovery";

async function getConfiguredSiteOrigin() {
  try {
    const headerStore = await headers();
    const rawHost = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
    const host = rawHost?.split(",")[0]?.trim();
    if (host && /^[a-z0-9.-]+(:\d+)?$/i.test(host)) {
      const isLocal = host === "localhost" || host.startsWith("localhost:") || host === "127.0.0.1" || host.startsWith("127.0.0.1:");
      const rawProto = headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim();
      const proto = isLocal ? (rawProto === "https" ? "https" : "http") : "https";
      return new URL(`${proto}://${host}`).origin;
    }
  } catch {
    // Fall back to configured NEXT_PUBLIC_SITE_URL when request headers are unavailable.
  }

  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) return null;
  try {
    const url = new URL(configured);
    if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") return null;
    return url.origin;
  } catch {
    return null;
  }
}

export async function requestOwnerPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Enter a valid email address." };
  }

  const supabase = await createSupabaseServerClient();
  const siteOrigin = await getConfiguredSiteOrigin();
  if (!supabase || !siteOrigin) return { error: "Password recovery is temporarily unavailable. Try again later." };
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteOrigin}/auth/recovery-callback`,
    });
    if (error) {
      const details = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
      if (details.includes("redirect") || details.includes("requested path")) {
        return { error: `Supabase rejected the recovery callback URL. Add ${siteOrigin}/auth/recovery-callback to Authentication → URL Configuration → Redirect URLs, then try again.` };
      }
      if (error.status === 429 || details.includes("over_email_send_rate_limit")) {
        return { error: "Supabase is temporarily limiting recovery emails. Wait before requesting another link." };
      }
      return { error: "Password recovery is temporarily unavailable. Try again later." };
    }
  } catch {
    return { error: "Password recovery is temporarily unavailable. Try again later." };
  }

  // Keep the response identical for known and unknown addresses.
  return { success: true };
}

export async function signInWithGoogle() {
  const supabase = await createSupabaseServerClient();
  const siteOrigin = await getConfiguredSiteOrigin();
  if (!supabase || !siteOrigin) redirect("/admin/login?auth_error=config");

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${siteOrigin}/auth/callback` },
  });
  if (error || !data.url) redirect("/admin/login?auth_error=google");
  redirect(data.url);
}

export async function updateOwnerPassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("confirmPassword") ?? "");
  if (password.length < 12 || password.length > 128) return { error: "Use a password between 12 and 128 characters." };
  if (password !== confirmation) return { error: "The passwords do not match." };

  const cookieStore = await cookies();
  if (cookieStore.get(RECOVERY_COOKIE)?.value !== "1" || !(await isSiteOwner())) {
    cookieStore.delete(RECOVERY_COOKIE);
    return { error: "This recovery link is invalid or expired. Request a new one." };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Password recovery is temporarily unavailable. Try again later." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "The password could not be updated. Choose a stronger password or request a new recovery link." };

  await supabase.auth.signOut();
  cookieStore.delete(RECOVERY_COOKIE);
  return { success: true };
}

export async function signInOwner(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase is not configured yet. Follow the setup steps in README.md." };
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    console.error("[owner-sign-in] Supabase authentication failed", { code: error.code ?? "unknown", status: error.status ?? 0 });
    return { error: "Those sign-in details could not be verified." };
  }
  const { data, error: ownerCheckError } = await supabase.rpc("is_site_owner");
  if (ownerCheckError) {
    console.error("[owner-sign-in] Owner authorization check failed", { code: ownerCheckError.code ?? "unknown" });
    await supabase.auth.signOut();
    return { error: "Your sign-in succeeded, but owner access could not be verified. Please try again shortly." };
  }
  if (data !== true) {
    await supabase.auth.signOut();
    return { error: "This account is not authorized for the owner workspace." };
  }
  return { success: true };
}

export async function signOutOwner() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Sign out could not be completed. Please try again." };
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("[owner-sign-out] Supabase sign-out failed", { code: error.code ?? "unknown", status: error.status ?? 0 });
    return { error: "Sign out could not be completed. Please try again." };
  }
  return { success: true };
}

export async function createDraft() {
  if (!(await isSiteOwner())) return { error: "Your owner session has expired. Sign in again." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase is not configured." };
  const { data: claims } = await supabase.auth.getClaims();
  const ownerId = claims?.claims?.sub;
  if (typeof ownerId !== "string") return { error: "Your owner session has expired. Sign in again." };
  const id = crypto.randomUUID();
  const { error } = await supabase.from("devotions").insert({
    id,
    owner_id: ownerId,
    slug: `draft-${id.slice(0, 8)}`,
    document: { type: "doc", content: [{ type: "paragraph" }] },
    status: "draft",
    revision: 0,
  });
  return error ? { error: "The draft could not be created." } : { id };
}

export async function saveDraft(input: {
  id: string;
  documentJson: string;
  titleOverride: string;
  expectedRevision: number;
}) {
  if (!(await isSiteOwner())) return { error: "Your owner session has expired. Sign in again." };
  if (!input || typeof input !== "object" || typeof input.id !== "string" || typeof input.documentJson !== "string" || typeof input.titleOverride !== "string" || !/^[0-9a-f-]{36}$/i.test(input.id) || !Number.isInteger(input.expectedRevision) || input.expectedRevision < 0) return { error: "This draft could not be saved." };
  const document = parseDocumentJson(input.documentJson);
  if (!document) return { error: "The document is too large or contains unsupported formatting." };
  const titleOverride = input.titleOverride.trim().slice(0, 120) || null;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase is not configured." };
  const { data, error } = await supabase.rpc("save_devotion_working_copy", {
    p_devotion_id: input.id,
    p_expected_revision: input.expectedRevision,
    p_document: document,
    p_title_override: titleOverride,
  });
  if (error?.code === "40001") return { error: "This draft changed elsewhere. Reload it before saving to avoid overwriting newer writing." };
  if (error || typeof data !== "number") return { error: "The draft could not be saved. Your local recovery copy is still available." };
  return { revision: Number(data) };
}

export async function publishDevotion(input: { id: string; expectedRevision: number; titleOverride: string }) {
  if (!(await isSiteOwner())) return { error: "Your owner session has expired. Sign in again." };
  if (!input || typeof input !== "object" || typeof input.id !== "string" || typeof input.titleOverride !== "string" || !/^[0-9a-f-]{36}$/i.test(input.id) || !Number.isInteger(input.expectedRevision) || input.expectedRevision < 0) return { error: "This devotional could not be published." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase is not configured." };
  const { data: entry, error: readError } = await supabase
    .from("devotions")
    .select("slug,document,status,revision")
    .eq("id", input.id)
    .maybeSingle();
  if (readError || !entry) return { error: "This devotional could not be found." };
  if (entry.revision !== input.expectedRevision) return { error: "Save the latest changes before publishing." };
  const { data: workingCopy, error: workingCopyError } = await supabase
    .from("devotion_working_copies")
    .select("document")
    .eq("devotion_id", input.id)
    .maybeSingle();
  if (workingCopyError) return { error: "The devotional working copy could not be loaded." };
  const currentDocument = (workingCopy?.document ?? entry.document) as RichNode;
  if (!validateDocument(currentDocument) || !hasDocumentContent(currentDocument)) return { error: "Add some content to the document before publishing." };

  let slug = entry.slug;
  if (entry.status !== "published" && slug.startsWith("draft-")) {
    const basis = input.titleOverride.trim() || plainText(currentDocument).trim().split(/\s+/).slice(0, 9).join(" ");
    const baseSlug = slugify(basis);
    slug = baseSlug;
    const { data: collision } = await supabase.from("devotions").select("id").eq("slug", slug).neq("id", input.id).maybeSingle();
    if (collision) slug = `${baseSlug}-${input.id.slice(0, 6)}`;
  }
  const { data, error } = await supabase.rpc("publish_devotion", {
    p_devotion_id: input.id,
    p_expected_revision: input.expectedRevision,
    p_slug: slug,
  });
  if (error || typeof data !== "string") return { error: "The devotional could not be published. Your draft remains saved." };
  revalidatePath("/");
  revalidatePath("/archive");
  revalidatePath(`/devotions/${data}`);
  if (entry.status === "published") revalidatePath(`/devotions/${entry.slug}`);
  return { slug: data };
}

export async function unpublishDevotion(id: string, expectedRevision: number) {
  if (!(await isSiteOwner())) return { error: "Your owner session has expired. Sign in again." };
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id) || !Number.isInteger(expectedRevision) || expectedRevision < 0) return { error: "This devotional could not be unpublished." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase is not configured." };
  const { data, error } = await supabase.rpc("unpublish_devotion", {
    p_devotion_id: id,
    p_expected_revision: expectedRevision,
  });
  if (error || typeof data !== "string") return { error: "The devotional could not be unpublished." };
  revalidatePath("/");
  revalidatePath("/archive");
  revalidatePath(`/devotions/${data}`);
  return { success: true };
}


