"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { requestOwnerPasswordReset, updateOwnerPassword } from "@/app/actions";
import { dismissNotification, showError, showLoading, showSuccess } from "@/lib/notifications";

export function RequestPasswordResetForm() {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const toastId = "password-recovery-request";
      showLoading("Requesting a secure recovery link…", toastId);
      try {
        const result = await requestOwnerPasswordReset(formData);
        dismissNotification(toastId);
        if (result.error) { setMessage(result.error); showError(result.error); }
        else {
          const successMessage = "If an account matches that email, a recovery link will be sent. Check your inbox and spam folder.";
          setMessage(successMessage);
          showSuccess("If an account matches, a recovery link is on its way.");
        }
      } catch {
        dismissNotification(toastId);
        const error = "Password recovery could not be completed. Please try again shortly.";
        setMessage(error);
        showError(error);
      }
    });
  }

  return (
    <form onSubmit={submit}>
      <div className="field"><label htmlFor="recovery-email">Email</label><input id="recovery-email" name="email" type="email" autoComplete="email" maxLength={254} required /></div>
      {message ? <div className={message.startsWith("If an account") ? "config-note" : "form-error"} role={message.startsWith("If an account") ? "status" : "alert"}>{message}</div> : null}
      <button className="button login-submit" disabled={pending} type="submit">{pending ? "Sending…" : "Send recovery link"}</button>
      <div className="login-recovery-link"><Link className="text-link" href="/admin/login">Return to sign in</Link></div>
    </form>
  );
}

export function SetNewPasswordForm() {
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const toastId = "password-update";
      showLoading("Updating your password securely…", toastId);
      try {
        const result = await updateOwnerPassword(formData);
        dismissNotification(toastId);
        if (result.error) { setMessage(result.error); showError(result.error); }
        else {
          setSuccess(true);
          setMessage("Your password has been updated. Sign in with your new password.");
          showSuccess("Your password has been updated. You can sign in now.");
        }
      } catch {
        dismissNotification(toastId);
        const error = "Your password could not be updated. Please try again.";
        setMessage(error);
        showError(error);
      }
    });
  }

  if (success) {
    return <div className="config-note" role="status">{message}<div className="login-recovery-link"><Link className="text-link" href="/admin/login">Go to sign in</Link></div></div>;
  }

  return (
    <form onSubmit={submit}>
      <div className="field"><label htmlFor="new-password">New password</label><input id="new-password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></div>
      <div className="field"><label htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></div>
      {message ? <div className="form-error" role="alert">{message}</div> : null}
      <button className="button login-submit" disabled={pending} type="submit">{pending ? "Updating password…" : "Set new password"}</button>
    </form>
  );
}
