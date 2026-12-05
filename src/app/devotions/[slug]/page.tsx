import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CommentSection, HeartReaction, ShareDevotional } from "@/components/community-interactions";
import { DevotionalReading } from "@/components/devotional-reading";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { displayTitle, getExcerpt, type Devotion } from "@/lib/content";
import { getApprovedComments, getHeartCount, getPublishedBySlug } from "@/lib/devotions";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const entry = await getPublishedBySlug(slug).catch(() => null);
  if (!entry) return { title: "Devotional" };
  const title = displayTitle(entry) ?? "Devotional";
  const description = getExcerpt(entry.document) ?? "A quiet space for God’s Word, reflections, and daily growth.";
  return {
    title,
    description,
    alternates: { canonical: `/devotions/${entry.slug}` },
    openGraph: {
      type: "article",
      url: `/devotions/${entry.slug}`,
      title,
      description,
      publishedTime: entry.published_at ?? undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function DevotionPage({ params }: Props) {
  const { slug } = await params;
  let entry: Devotion | null;
  try { entry = await getPublishedBySlug(slug); } catch {
    return <div className="site-shell devotion-page"><SiteHeader /><main className="reading-container section"><div className="empty-state"><h1 className="serif">This page is resting.</h1><p>The devotional could not be loaded just now. Please try again shortly.</p></div></main><SiteFooter /></div>;
  }
  if (!entry) notFound();
  const [comments, heartCount] = await Promise.all([getApprovedComments(entry.id).catch(() => null), getHeartCount(entry.id).catch(() => 0)]);
  return <div className="site-shell devotion-page">
    <SiteHeader />
    <main className="reading-container">
      <DevotionalReading entry={entry} />
      <div className="article-actions"><Link className="text-link" href="/archive"><span aria-hidden="true">←</span> Back to the archive</Link><div className="article-social"><HeartReaction devotionId={entry.id} initialCount={heartCount} /><ShareDevotional title={displayTitle(entry) ?? "Joenil’s Daily Devotion"} slug={entry.slug} /></div></div>
      <CommentSection devotionId={entry.id} comments={comments} />
    </main>
    <SiteFooter />
  </div>;
}
