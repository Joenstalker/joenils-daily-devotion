import Link from "next/link";
import { RequestPasswordResetForm } from "@/components/password-recovery-forms";
import { hasSupabaseConfig } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  const configured = hasSupabaseConfig();
  return (
    <main className="site-shell">
      <div className="login-card">
        <Link className="text-link" href="/admin/login">← Return to sign in</Link>
        <div className="eyebrow" style={{ marginTop: 31 }}>Private owner access</div>
        <h1>Reset your password.</h1>
        <p>We’ll send a secure recovery link if an account matches that email address.</p>
        {configured ? <RequestPasswordResetForm /> : <div className="config-note" role="status">Password recovery is not configured yet.</div>}
      </div>
    </main>
  );
}
