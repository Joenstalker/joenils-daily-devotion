"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInOwner } from "@/app/actions";
import { dismissNotification, showError, showLoading, showSuccess } from "@/lib/notifications";

export function OwnerLoginForm() {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const toastId = "owner-login";
      showLoading("Verifying your sign-in…", toastId);
      try {
        const result = await signInOwner(formData);
        dismissNotification(toastId);
        if (result.error) {
          setError(result.error);
          showError(result.error);
        }
        else {
          showSuccess("You’re signed in. Welcome to your writing room.");
          router.replace("/admin");
          router.refresh();
        }
      } catch {
        dismissNotification(toastId);
        const message = "Sign-in could not be completed. Check your connection and try again.";
        setError(message);
        showError(message);
      }
    });
  }

  return (
    <form onSubmit={submit}>
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" required /></div>
      <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
      {error ? <div className="form-error" role="alert">{error}</div> : null}
      <button className="button login-submit" disabled={pending} type="submit">{pending ? "Signing in…" : "Sign in to your writing room"}</button>
      <div className="login-recovery-link"><Link className="text-link" href="/admin/forgot-password">Forgot your password?</Link></div>
    </form>
  );
}
