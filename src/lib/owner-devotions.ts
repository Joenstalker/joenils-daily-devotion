import { createSupabaseServerClient } from "@/lib/supabase/server";
import { withWorkingCopy, type Devotion } from "@/lib/content";

const ownerFields = "id,slug,title_override,document,status,revision,published_at,updated_at";

export async function getOwnerDevotions(limit?: number): Promise<{ entries: Devotion[]; error: string | null }> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { entries: [], error: "Supabase is not configured." };
  let query = supabase.from("devotions").select(ownerFields).order("updated_at", { ascending: false });
  if (limit) query = query.limit(limit);
  const { data, error } = await query;
  if (error) return { entries: [], error: error.message };
  const entries = (data ?? []) as unknown as Devotion[];
  if (!entries.length) return { entries, error: null };

  const { data: workingCopies, error: workingCopyError } = await supabase
    .from("devotion_working_copies")
    .select("devotion_id,document,title_override")
    .in("devotion_id", entries.map((entry) => entry.id));
  if (workingCopyError) return { entries: [], error: workingCopyError.message };
  const copies = new Map((workingCopies ?? []).map((copy) => [copy.devotion_id, copy]));
  return {
    entries: entries.map((entry) => withWorkingCopy(entry, copies.get(entry.id) as { document: Devotion["document"]; title_override: string | null } | undefined)),
    error: null,
  };
}
