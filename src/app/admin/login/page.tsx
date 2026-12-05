import Link from "next/link";
import { redirect } from "next/navigation";
import { OwnerLoginForm } from "@/components/owner-login-form";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { hasSupabaseConfig } from "@/lib/supabase/server";
import { isSiteOwner } from "@/lib/auth";
import { NoticeOnLoad } from "@/components/notice-on-load";

export const dynamic = "force-dynamic";

export default async function OwnerLoginPage({ searchParams }: { searchParams: Promise<{ auth_error?: string }> }) {
  if (await isSiteOwner()) redirect("/admin");
  const configured = hasSupabaseConfig();
  const { auth_error: authError } = await searchParams;
  const authMessage = authError === "unauthorized"
    ? "This Google account is not authorized for the owner workspace. Use the Google account linked to the allowlisted owner."
    : authError === "google"
      ? "Google sign-in could not be completed. Check that Google is enabled in Supabase and try again."
      : authError === "config"
        ? "Supabase sign-in is not configured. Check the application setup."
        : null;
  return (
    <main className="site-shell">
      <div className="login-card">
        <NoticeOnLoad message={authMessage} />
        <Link className="text-link" href="/">← Return to the sanctuary</Link>
        <div className="eyebrow" style={{ marginTop: 31 }}>Private owner access</div>
        <h1>Welcome back.</h1>
        <p>Sign in to continue writing and caring for your devotional journal.</p>
        {authMessage ? <div className="form-error" role="alert">{authMessage}</div> : null}
        {configured ? <><OwnerLoginForm /><div className="auth-divider" aria-hidden="true"><span>or</span></div><GoogleSignInButton /></> : <div className="config-note" role="status">Supabase is not configured yet. Add the required environment variables and follow the setup guide before signing in.</div>}
      </div>
    </main>
  );
}
