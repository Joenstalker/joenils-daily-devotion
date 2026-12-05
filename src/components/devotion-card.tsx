import Link from "next/link";
import { displayTitle, getExcerpt, type Devotion } from "@/lib/content";

export function DevotionCard({ entry }: { entry: Devotion }) {
  const title = displayTitle(entry);
  const excerpt = getExcerpt(entry.document);
  return (
    <Link className="devotion-card" href={`/devotions/${entry.slug}`}>
      <div className="card-meta">
        {entry.published_at ? <time dateTime={entry.published_at}>{new Date(entry.published_at).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" })}</time> : <span />}
      </div>
      {title ? <h3 className="serif">{title}</h3> : null}
      {excerpt ? <p>{excerpt}</p> : null}
      <div className="card-footer"><span>Read devotional</span><span aria-hidden="true">↗</span></div>
    </Link>
  );
}
