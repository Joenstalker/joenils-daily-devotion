import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { CookiePreferencesButton } from "@/components/cookie-preferences-button";

export function SiteHeader({ active }: { active?: "home" | "archive" }) {
  return (
    <header className="site-header container">
      <div className="header-inner">
        <Link className="brand" href="/" aria-label="Joenil’s Daily Devotion home">
          <span className="brand-mark" aria-hidden="true">J</span>
          <span className="brand-copy">
            <span className="brand-name">Joenil’s Daily Devotion</span>
            <span className="brand-tagline">A quiet space for God’s Word, reflections, and daily growth.</span>
          </span>
        </Link>
        <nav className="nav" aria-label="Main navigation">
          <Link href="/" aria-current={active === "home" ? "page" : undefined}>Home</Link>
          <Link href="/archive" aria-current={active === "archive" ? "page" : undefined}>Archive</Link>
        </nav>
        <div className="header-actions">
          <Link className="button-secondary button-small" href="/archive">Read</Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <span>A quiet space for God’s Word, reflections, and daily growth.</span>
        <div className="footer-links"><Link href="/archive">Archive</Link><CookiePreferencesButton /><Link href="/admin/login">Owner sign in</Link></div>
      </div>
    </footer>
  );
}
