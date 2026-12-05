import { DocumentRenderer } from "@/components/document-renderer";
import { firstHeading, type Devotion } from "@/lib/content";

export function DevotionalReading({ entry }: { entry: Pick<Devotion, "document" | "title_override" | "published_at"> }) {
  return <>
    <header className="article-top">
      <div className="eyebrow">A devotional reflection</div>
      {entry.title_override?.trim() && entry.title_override.trim() !== firstHeading(entry.document)
        ? <h1 className="article-title serif">{entry.title_override.trim()}</h1>
        : null}
      {entry.published_at
        ? <time dateTime={entry.published_at}>{new Date(entry.published_at).toLocaleDateString("en", { month: "long", day: "numeric", year: "numeric" })}</time>
        : null}
    </header>
    <article className="article-document" aria-label="Devotional reflection">
      <DocumentRenderer document={entry.document} />
    </article>
    <div className="article-footer-note">May these words meet you gently, wherever you are.</div>
  </>;
}
