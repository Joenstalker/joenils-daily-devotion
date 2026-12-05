"use server";

import { revalidatePath } from "next/cache";
import { isSiteOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function moderateComment(id: string, status: "approved" | "rejected") {
  if (!(await isSiteOwner())) return { error: "Your owner session has expired. Sign in again." };
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["approved", "rejected"].includes(status)) return { error: "This comment could not be updated." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Comment moderation is temporarily unavailable." };
  const { error } = await supabase.rpc("moderate_devotion_comment", { p_comment_id: id, p_status: status });
  if (error) {
    console.error("[comment-moderation] Update failed", { code: error.code ?? "unknown" });
    return { error: "The comment could not be updated. Please try again." };
  }
  revalidatePath("/admin/comments");
  revalidatePath("/devotions/[slug]", "page");
  return { success: true };
}
