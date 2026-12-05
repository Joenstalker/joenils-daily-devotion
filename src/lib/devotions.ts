import { createPublicSupabaseClient } from "@/lib/supabase/public";
import type { Devotion } from "@/lib/content";

const fields = "id,slug,title_override,document,status,published_at";

export async function getLatestPublished(limit = 3): Promise<Devotion[]> {
  const supabase = createPublicSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("devotions")
    .select(fields)
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error("Published devotionals could not be loaded.");
  return (data ?? []) as unknown as Devotion[];
}

export async function getPublishedBySlug(slug: string): Promise<Devotion | null> {
  const supabase = createPublicSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("devotions")
    .select(fields)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error("This devotional could not be loaded.");
  return data as unknown as Devotion | null;
}

export async function getPublishedPage(page: number, pageSize = 12): Promise<{ entries: Devotion[]; total: number }> {
  const supabase = createPublicSupabaseClient();
  if (!supabase) return { entries: [], total: 0 };
  const start = (page - 1) * pageSize;
  const { data, error, count } = await supabase
    .from("devotions")
    .select(fields, { count: "exact" })
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .range(start, start + pageSize - 1);
  if (error) throw new Error("The devotional archive could not be loaded.");
  return { entries: (data ?? []) as unknown as Devotion[], total: count ?? 0 };
}

export async function searchPublishedPage(query: string, page: number, pageSize = 12): Promise<{ entries: Devotion[]; total: number }> {
  const supabase = createPublicSupabaseClient();
  if (!supabase) return { entries: [], total: 0 };
  const { data, error } = await supabase.rpc("search_published_devotions", {
    p_query: query,
    p_page: page,
    p_page_size: pageSize,
  });
  if (error) throw new Error("Devotionals could not be searched.");
  const rows = (data ?? []) as Array<Devotion & { total_count: number }>;
  return { entries: rows, total: Number(rows[0]?.total_count ?? 0) };
}

export type PublicComment = { id: string; display_name: string; body: string; created_at: string };

export async function getApprovedComments(devotionId: string): Promise<PublicComment[]> {
  const supabase = createPublicSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase.from("devotion_comments")
    .select("id,display_name,body,created_at")
    .eq("devotion_id", devotionId)
    .eq("status", "approved")
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) throw new Error("Comments could not be loaded.");
  return data ?? [];
}

export async function getHeartCount(devotionId: string): Promise<number> {
  const supabase = createPublicSupabaseClient();
  if (!supabase) return 0;
  const { data, error } = await supabase.rpc("get_devotion_heart_count", { p_devotion_id: devotionId });
  if (error) throw new Error("Reactions could not be loaded.");
  return Number(data ?? 0);
}
