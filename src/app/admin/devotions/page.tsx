import Link from "next/link";
import { AdminHeader } from "@/components/admin-chrome";
import { CreateDraftButton } from "@/components/create-draft-button";
import { displayTitle } from "@/lib/content";
import { requireSiteOwner } from "@/lib/auth";
import { getOwnerDevotions } from "@/lib/owner-devotions";
import { NoticeOnLoad } from "@/components/notice-on-load";

export const dynamic = "force-dynamic";

export default async function ManageDevotionsPage() {
  await requireSiteOwner();
  const { entries, error } = await getOwnerDevotions();
  return (
    <div className="admin-shell">
      <AdminHeader active="devotions" />
      <main className="admin-main">
        <NoticeOnLoad message={error ? "Your devotional list could not be loaded. Check the database connection and try again." : null} />
        <div className="admin-titlebar"><div><div className="eyebrow">Create and care for your entries</div><h1 className="serif">Devotionals</h1></div><CreateDraftButton /></div>
        {error ? <div className="admin-message" role="alert">Your devotional list could not be loaded. Check the Supabase connection and database migration.</div> : entries.length ? (
          <section className="panel"><table className="entry-table"><thead><tr><th>Document</th><th>Updated</th><th>Published</th><th>Status</th><th /></tr></thead><tbody>
            {entries.map((entry) => <tr key={entry.id}>
              <td><Link className="text-link" href={`/admin/devotions/${entry.id}/edit`}>{displayTitle(entry) ?? "Open document"}</Link></td>
              <td>{new Date(entry.updated_at).toLocaleDateString("en", { month: "short", day: "numeric" })}</td>
              <td>{entry.published_at ? new Date(entry.published_at).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }) : "—"}</td>
              <td><span className="status-pill" data-status={entry.status}>{entry.status}</span></td>
              <td><Link className="text-link" href={`/admin/devotions/${entry.id}/edit`}>Open →</Link></td>
            </tr>)}
          </tbody></table></section>
        ) : <div className="empty-state"><div className="empty-state-mark" aria-hidden="true">✧</div><h3 className="serif">Nothing here just yet.</h3><p>Create a blank document whenever you are ready to begin.</p></div>}
      </main>
    </div>
  );
}
