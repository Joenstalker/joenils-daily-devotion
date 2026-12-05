"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { moderateComment } from "@/app/community-actions";
import { showConfirm, showError, showLoading, showSuccess, dismissNotification } from "@/lib/notifications";

export function ModerationActions({ commentId, status }: { commentId: string; status: "pending" | "approved" | "rejected" }) {
  const [pending, setPending] = useState(false);
  const router = useRouter();

  async function update(nextStatus: "approved" | "rejected") {
    if (pending) return;
    if (nextStatus === "rejected") {
      const confirmed = await showConfirm({
        title: status === "approved" ? "Remove this comment?" : "Decline this comment?",
        message: status === "approved" ? "It will no longer appear beneath the devotional." : "This keeps the submission hidden from readers.",
        confirmLabel: status === "approved" ? "Remove comment" : "Decline comment",
        danger: true,
      });
      if (!confirmed) return;
    }
    setPending(true);
    const toastId = `moderate-${commentId}`;
    showLoading(nextStatus === "approved" ? "Adding the comment to the conversation…" : "Updating comment visibility…", toastId);
    try {
      const result = await moderateComment(commentId, nextStatus);
      dismissNotification(toastId);
      if (result.error) { showError(result.error); return; }
      showSuccess(nextStatus === "approved" ? "Comment approved and now visible to readers." : "Comment is hidden from readers.");
      router.refresh();
    } catch {
      dismissNotification(toastId);
      showError("The comment could not be updated. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return <div className="moderation-actions">
    {status !== "approved" ? <button className="button" type="button" disabled={pending} onClick={() => void update("approved")}>{pending ? "Updating…" : "Approve"}</button> : null}
    {status !== "rejected" ? <button className="button-secondary button-small" type="button" disabled={pending} onClick={() => void update("rejected")}>{status === "approved" ? "Remove from public view" : "Reject"}</button> : null}
  </div>;
}
