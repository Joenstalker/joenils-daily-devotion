import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";

export function AdminHeader({ active }: { active: "overview" | "devotions" | "comments" }) {
  return (
    <header className="admin-header">
      <div className="admin-header-inner">
        <Link className="brand" href="/admin">
          <span className="brand-mark" aria-hidden="true">J</span>
          <span className="brand-copy"><span className="brand-name">Writing room</span><span className="brand-tagline">Joenil’s Daily Devotion</span></span>
        </Link>
        <nav className="admin-nav" aria-label="Owner workspace">
          <Link href="/admin" aria-current={active === "overview" ? "page" : undefined}>Overview</Link>
          <Link href="/admin/devotions" aria-current={active === "devotions" ? "page" : undefined}>Devotionals</Link>
          <Link href="/admin/comments" aria-current={active === "comments" ? "page" : undefined}>Comments</Link>
        </nav>
        <SignOutButton />
      </div>
    </header>
  );
}
