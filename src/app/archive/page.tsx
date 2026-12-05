import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { displayTitle, getExcerpt, type Devotion } from "@/lib/content";
import { getPublishedPage, searchPublishedPage } from "@/lib/devotions";
import { isSearchableQuery, normalizeSearchQuery } from "@/lib/search";

export const dynamic = "force-dynamic";

export default async function ArchivePage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const params = await searchParams;
  const query = normalizeSearchQuery(params.q);
  const searching = isSearchableQuery(query);
  const requestedPage = Number.parseInt(params.page ?? "1", 10);
  let page = Number.isFinite(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100_000) : 1;
  let entries: Devotion[] = [];
  let total = 0;
  let loadFailed = false;
  const load = () => searching ? searchPublishedPage(query, page) : getPublishedPage(page);
  try {
    ({ entries, total } = await load());
    if (searching && page > 1 && entries.length === 0) {
      const firstPage = await searchPublishedPage(query, 1);
      const lastPage = Math.max(1, Math.ceil(firstPage.total / 12));
      if (page > lastPage) { page = lastPage; ({ entries, total } = await searchPublishedPage(query, page)); }
    }
    const availablePages = Math.max(1, Math.ceil(total / 12));
    if (page > availablePages) { page = availablePages; ({ entries, total } = await load()); }
  } catch { loadFailed = true; }
  const pageCount = Math.max(1, Math.ceil(total / 12));
  const pageUrl = (nextPage: number) => `/archive?${new URLSearchParams({ ...(searching ? { q: query } : {}), page: String(nextPage) })}`;
  return (
    <div className="site-shell archive-page">
      <SiteHeader active="archive" />
      <main className="container">
        <header className="archive-intro">
          <div className="eyebrow">A growing collection</div>
          <h1 className="serif">The archive</h1>
          <p>Previous reflections gathered in one place. Take your time exploring the words and passages that have been shared here.</p>
        </header>
        <form className="archive-search" action="/archive" role="search">
          <label htmlFor="devotion-search">Search devotionals</label>
          <div className="archive-search-row"><input id="devotion-search" name="q" type="search" defaultValue={query} placeholder="Title, Scripture, or a phrase…" maxLength={100} /><button className="button" type="submit">Search</button></div>
          <p className="search-hint">{query.length === 1 ? "Enter at least two characters to search." : "Searches titles, references, Scripture text, and devotional writing."}</p>
        </form>
        {loadFailed ? <div className="empty-state"><h3 className="serif">The archive is resting.</h3><p>Entries could not be loaded right now. Please try again shortly.</p></div> : entries.length ? (
          <>
            {searching ? <p className="search-summary" role="status">{total} {total === 1 ? "devotional" : "devotionals"} found for “{query}”.</p> : null}
            <div className="archive-list">
              {entries.map((entry) => {
                const title = displayTitle(entry);
                return <Link className="archive-row" key={entry.id} href={`/devotions/${entry.slug}`}>
                  <time className="archive-date" dateTime={entry.published_at ?? undefined}>{entry.published_at ? new Date(entry.published_at).toLocaleDateString("en", { month: "long", day: "numeric", year: "numeric" }) : null}</time>
                  <div className="archive-main">{title ? <h2>{title}</h2> : null}{getExcerpt(entry.document) ? <p>{getExcerpt(entry.document)}</p> : null}</div>
                  <span className="archive-arrow" aria-hidden="true">↗</span>
                </Link>;
              })}
            </div>
            {pageCount > 1 ? <nav className="pagination" aria-label="Archive pages">
              {page > 1 ? <Link className="button-secondary button-small" href={pageUrl(page - 1)}>← Newer</Link> : <span />}
              <span>Page {page} of {pageCount}</span>
              {page < pageCount ? <Link className="button-secondary button-small" href={pageUrl(page + 1)}>Older →</Link> : <span />}
            </nav> : null}
          </>
        ) : <div className="empty-state"><div className="empty-state-mark" aria-hidden="true">✧</div><h3 className="serif">{searching ? "No matching reflections yet." : "The pages are still waiting."}</h3><p>{searching ? "Try another word, passage, or Scripture reference." : "Published devotionals will appear here when they are ready to be shared."}</p></div>}
      </main>
      <SiteFooter />
    </div>
  );
}
