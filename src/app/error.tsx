"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="site-shell"><div className="login-card"><div className="eyebrow">A quiet pause</div><h1>Something went wrong</h1><p>The page could not be opened just now. Please try again.</p><button className="button" type="button" onClick={reset}>Try again</button></div></main>;
}
