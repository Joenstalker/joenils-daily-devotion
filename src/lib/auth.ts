import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function isSiteOwner(): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return false;
  const { data: claims, error } = await supabase.auth.getClaims();
  if (error || !claims?.claims?.sub) return false;
  const { data, error: ownerError } = await supabase.rpc("is_site_owner");
  return !ownerError && data === true;
}

export async function requireSiteOwner() {
  const owner = await isSiteOwner();
  if (!owner) redirect("/admin/login");
}
