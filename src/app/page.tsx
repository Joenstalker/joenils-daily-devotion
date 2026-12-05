import Link from "next/link";
import { DevotionCard } from "@/components/devotion-card";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { getLatestPublished } from "@/lib/devotions";
import type { Devotion } from "@/lib/content";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let entries: Devotion[] = [];
  let loadFailed = false;
  try { entries = await getLatestPublished(3); } catch { loadFailed = true; }

  return (
    <div className="site-shell home-page">
      <SiteHeader active="home" />
      <main className="container">
        <section className="hero" aria-labelledby="welcome-title">
          <div className="hero-content">
            <div className="eyebrow">A personal devotional journal</div>
            <h1 id="welcome-title" className="serif">A moment to be still.</h1>
            <p>A quiet space for God’s Word, reflections, and daily growth. Come as you are, take a breath, and spend a little time with a thought from Scripture.</p>
            <div className="hero-actions">
              <Link className="button" href="#latest">Explore the devotionals <span aria-hidden="true">↓</span></Link>
              <Link className="button-secondary" href="/archive">Browse the archive</Link>
            </div>
          </div>
          <div className="hero-note" aria-hidden="true"><span>A gentle invitation</span><strong>Read. Reflect. Grow.</strong></div>
        </section>

        <section className="section" id="latest" aria-labelledby="latest-heading">
          <div className="section-heading">
            <div><div className="eyebrow">Words for the journey</div><h2 id="latest-heading" className="serif">Recent devotionals</h2></div>
            <Link className="text-link" href="/archive">View all entries <span aria-hidden="true">→</span></Link>
          </div>
          {loadFailed ? (
            <div className="empty-state"><div className="empty-state-mark" aria-hidden="true">✧</div><h3 className="serif">We’ll be back shortly.</h3><p>The devotional collection could not be reached just now. Please return in a little while.</p></div>
          ) : entries.length ? (
            <div className="devotion-grid">{entries.map((entry) => <DevotionCard key={entry.id} entry={entry} />)}</div>
          ) : (
            <div className="empty-state"><div className="empty-state-mark" aria-hidden="true">✧</div><h3 className="serif">A new reflection is on its way.</h3><p>There are no published devotionals yet. This space will grow as new entries are shared.</p></div>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
