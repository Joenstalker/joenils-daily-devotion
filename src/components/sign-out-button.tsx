"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOutOwner } from "@/app/actions";
import { showError, showLoading, showSuccess, dismissNotification } from "@/lib/notifications";

export function SignOutButton() {
  const [pending, setPending] = useState(false);
  const router = useRouter();

  async function signOut() {
    if (pending) return;
    setPending(true);
    const toastId = "owner-sign-out";
    showLoading("Closing your writing room…", toastId);
    try {
      const result = await signOutOwner();
      dismissNotification(toastId);
      if (result.error) {
        showError(result.error);
        return;
      }
      showSuccess("You’re safely signed out. Take care.");
      router.replace("/");
      router.refresh();
    } catch {
      dismissNotification(toastId);
      showError("Sign out could not be completed. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return <button className="button-secondary button-small" type="button" onClick={signOut} disabled={pending}>{pending ? "Signing out…" : "Sign out"}</button>;
}
