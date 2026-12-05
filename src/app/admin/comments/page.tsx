import Link from "next/link";
import { AdminHeader } from "@/components/admin-chrome";
import { ModerationActions } from "@/components/moderation-actions";
import { requireSiteOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NoticeOnLoad } from "@/components/notice-on-load";

export const dynamic = "force-dynamic";

type ModerationComment = { id: string; devotion_id: string; devotion_slug: string; devotion_title: string; display_name: string; body: string; status: "pending" | "approved" | "rejected"; created_at: string };

export default async function AdminCommentsPage() {
  await requireSiteOwner();
  const supabase = await createSupabaseServerClient();
  const { data, error } = supabase ? await supabase.rpc("get_owner_comments") : { data: null, error: true };
  const comments = (data ?? []) as ModerationComment[];
  return <div className="admin-shell"><AdminHeader active="comments" /><main className="admin-main">
    <NoticeOnLoad message={error ? "Comments could not be loaded. Check the Phase 2 database setup and try again." : null} />
    <div className="admin-titlebar"><div><div className="eyebrow">Owner moderation</div><h1 className="serif">Comments</h1></div><span>{comments.filter((c) => c.status === "pending").length} awaiting review</span></div>
    {error ? <div className="admin-message" role="alert">Comments could not be loaded. Check that the Phase 2 migration is applied.</div> : comments.length ? <div className="moderation-list">{comments.map((comment) => <article className="panel moderation-card" key={comment.id}>
      <div className="moderation-meta"><span className="status-pill" data-status={comment.status}>{comment.status}</span><time dateTime={comment.created_at}>{new Date(comment.created_at).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}</time><Link className="text-link" href={`/devotions/${comment.devotion_slug}`}>{comment.devotion_title || "Open devotional"}</Link></div>
      <h2>{comment.display_name}</h2><p>{comment.body}</p>
      <ModerationActions commentId={comment.id} status={comment.status} />
    </article>)}</div> : <div className="empty-state"><h2 className="serif">No comments to review.</h2><p>New submissions will appear here before they are visible to readers.</p></div>}
  </main></div>;
}
