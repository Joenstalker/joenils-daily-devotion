import Link from "next/link";

export default function NotFound() {
  return <main className="site-shell"><div className="login-card"><div className="eyebrow">A quiet pause</div><h1>Page not found</h1><p>This page may have moved, or the devotional is no longer published.</p><Link className="button" href="/">Return home</Link></div></main>;
}
