"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createDraft } from "@/app/actions";
import { showError, showLoading, showSuccess, dismissNotification } from "@/lib/notifications";

export function CreateDraftButton() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  function create() {
    setError("");
    startTransition(async () => {
      const toastId = "draft-create";
      showLoading("Preparing a fresh document…", toastId);
      try {
        const result = await createDraft();
        dismissNotification(toastId);
        if (result.error) { setError(result.error); showError(result.error); }
        else if (result.id) {
          showSuccess("Your new devotional document is ready.");
          router.push(`/admin/devotions/${result.id}/edit`);
        }
      } catch {
        dismissNotification(toastId);
        setError("The devotional could not be created. Please try again.");
        showError("The devotional could not be created. Please try again.");
      }
    });
  }
  return <div>{error ? <div className="form-error" role="alert">{error}</div> : null}<button className="button" type="button" onClick={create} disabled={pending}>{pending ? "Opening a page…" : "＋ New devotional"}</button></div>;
}
