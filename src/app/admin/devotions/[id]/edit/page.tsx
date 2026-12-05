import { notFound } from "next/navigation";
import { AdminHeader } from "@/components/admin-chrome";
import { DevotionEditor } from "@/components/devotion-editor";
import { requireSiteOwner } from "@/lib/auth";
import { withWorkingCopy, type Devotion } from "@/lib/content";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function EditDevotionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSiteOwner();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase!.from("devotions")
    .select("id,slug,title_override,document,status,revision,published_at,updated_at")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) notFound();
  const stored = data as unknown as Devotion;
  const { data: workingCopy, error: workingCopyError } = await supabase!.from("devotion_working_copies")
    .select("document,title_override")
    .eq("devotion_id", id)
    .maybeSingle();
  if (workingCopyError) notFound();
  const entry: Devotion = withWorkingCopy(stored, workingCopy as { document: Devotion["document"]; title_override: string | null } | null);
  return <div className="admin-shell"><AdminHeader active="devotions" /><DevotionEditor entry={entry} /></div>;
}
