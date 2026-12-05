import Link from "next/link";
import { AdminHeader } from "@/components/admin-chrome";
import { CreateDraftButton } from "@/components/create-draft-button";
import { displayTitle } from "@/lib/content";
import { requireSiteOwner } from "@/lib/auth";
import { getOwnerDevotions } from "@/lib/owner-devotions";
import { NoticeOnLoad } from "@/components/notice-on-load";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requireSiteOwner();
  const { entries, error } = await getOwnerDevotions(8);
  const drafts = entries.filter((entry) => entry.status === "draft").length;
  const published = entries.filter((entry) => entry.status === "published").length;
  return (
    <div className="admin-shell">
      <AdminHeader active="overview" />
      <main className="admin-main">
        <NoticeOnLoad message={error ? "Your devotional overview could not be loaded. Check the database connection and try again." : null} />
        <div className="admin-titlebar"><div><div className="eyebrow">Your private writing room</div><h1 className="serif">Welcome back, Joenil.</h1></div><CreateDraftButton /></div>
        <div className="admin-grid">
          <div className="stat-card"><span>Published devotionals</span><strong>{published}</strong></div>
          <div className="stat-card"><span>Drafts in progress</span><strong>{drafts}</strong></div>
          <div className="stat-card"><span>Recently updated</span><strong>{entries.length}</strong></div>
        </div>
        <section className="panel">
          <h2>Recently tended</h2>
          {error ? <div className="admin-message" role="alert">Your devotional overview could not be loaded. Check the database connection and RLS migration.</div> : entries.length ? <table className="entry-table"><thead><tr><th>Devotional</th><th>Last saved</th><th>Status</th><th /></tr></thead><tbody>
            {entries.slice(0, 6).map((entry) => <tr key={entry.id}>
              <td><Link className="text-link" href={`/admin/devotions/${entry.id}/edit`}>{displayTitle(entry) ?? "Open document"}</Link></td>
              <td>{new Date(entry.updated_at).toLocaleDateString("en", { month: "short", day: "numeric" })}</td>
              <td><span className="status-pill" data-status={entry.status}>{entry.status}</span></td>
              <td><Link className="text-link" href={`/admin/devotions/${entry.id}/edit`}>Edit →</Link></td>
            </tr>)}
          </tbody></table> : <div className="empty-state"><div className="empty-state-mark" aria-hidden="true">✧</div><h3 className="serif">Your first page is waiting.</h3><p>Start with a blank document and write in whatever shape feels right.</p></div>}
        </section>
      </main>
    </div>
  );
}
