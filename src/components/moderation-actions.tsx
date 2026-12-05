"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { moderateComment } from "@/app/community-actions";
import { showConfirm, showError, showLoading, showSuccess, dismissNotification } from "@/lib/notifications";

export function ModerationActions({ commentId }: { commentId: string }) {
  const [pending, setPending] = useState(false);
  const router = useRouter();

  async function remove() {
    if (pending) return;
    const confirmed = await showConfirm({
      title: "Remove this comment?",
      message: "It will no longer appear beneath the devotional.",
      confirmLabel: "Remove comment",
      danger: true,
    });
    if (!confirmed) return;

    setPending(true);
    const toastId = `moderate-${commentId}`;
    showLoading("Removing comment…", toastId);
    try {
      const result = await moderateComment(commentId, "rejected");
      dismissNotification(toastId);
      if (result.error) { showError(result.error); return; }
      showSuccess("Comment removed from public view.");
      router.refresh();
    } catch {
      dismissNotification(toastId);
      showError("The comment could not be removed. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="moderation-actions">
      <button className="button-secondary button-small" type="button" disabled={pending} onClick={() => void remove()}>
        {pending ? "Removing…" : "Remove comment"}
      </button>
    </div>
  );
}
