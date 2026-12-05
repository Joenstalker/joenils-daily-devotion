import Link from "next/link";
import { cookies } from "next/headers";
import { SetNewPasswordForm } from "@/components/password-recovery-forms";
import { isSiteOwner } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  const cookieStore = await cookies();
  const recoveryReady = cookieStore.get("jdd-password-recovery")?.value === "1" && await isSiteOwner();
  return (
    <main className="site-shell">
      <div className="login-card">
        <Link className="text-link" href="/admin/login">← Return to sign in</Link>
        <div className="eyebrow" style={{ marginTop: 31 }}>Private owner access</div>
        <h1>Choose a new password.</h1>
        <p>Use at least 12 characters. You’ll sign in again after the password is changed.</p>
        {recoveryReady
          ? <SetNewPasswordForm />
          : <div className="form-error" role="alert">This recovery link is invalid or expired. Request a new link to continue.</div>}
      </div>
    </main>
  );
}
