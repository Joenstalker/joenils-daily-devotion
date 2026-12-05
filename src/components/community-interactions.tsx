"use client";

import { useEffect, useState } from "react";
import type { PublicComment } from "@/lib/devotions";
import { getDevotionalShareData, getDevotionalShareUrl } from "@/lib/sharing";
import { showError, showSuccess } from "@/lib/notifications";

export function HeartReaction({ devotionId, initialCount }: { devotionId: string; initialCount: number }) {
  const [count, setCount] = useState(initialCount);
  const [reacted, setReacted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch(`/api/community/hearts?id=${encodeURIComponent(devotionId)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "The heart count is temporarily unavailable.");
        if (active) { setCount(data.count); setReacted(data.reacted); }
      } catch (error) {
        if (active) showError(error instanceof Error ? error.message : "The heart count is temporarily unavailable.");
      }
    })();
    return () => { active = false; };
  }, [devotionId]);
  async function react() {
    if (busy || reacted) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/community/hearts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ devotionId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "The reaction could not be saved.");
      setCount(data.count); setReacted(true); setMessage("Thank you for sharing a heart."); showSuccess("Your heart has been added.");
    } catch (error) { const message = error instanceof Error ? error.message : "The reaction could not be saved."; setMessage(message); showError(message); }
    finally { setBusy(false); }
  }
  return <div className="heart-control"><button className="button-secondary button-small heart-button" type="button" onClick={react} disabled={busy || reacted} aria-pressed={reacted} aria-label={reacted ? `You gave this devotional a heart. ${count} hearts.` : `Give this devotional a heart. ${count} hearts.`}><span aria-hidden="true">{reacted ? "♥" : "♡"}</span> {count} {count === 1 ? "heart" : "hearts"}</button><span className="sr-only" aria-live="polite">{message}</span></div>;
}

export function CommentSection({ devotionId, comments }: { devotionId: string; comments: PublicComment[] | null }) {
  const [displayName, setDisplayName] = useState("");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [visibleComments, setVisibleComments] = useState<PublicComment[] | null>(comments);
  const [ownCommentIds, setOwnCommentIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch(`/api/community/comments?devotionId=${encodeURIComponent(devotionId)}`);
        if (!response.ok) return;
        const data = await response.json();
        if (active && Array.isArray(data.ownIds)) {
          setOwnCommentIds(new Set(data.ownIds.filter((id: unknown): id is string => typeof id === "string")));
        }
      } catch {
        // Session ownership lookup is optional; comments still display normally.
      }
    })();
    return () => { active = false; };
  }, [devotionId]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setStatus("");
    try {
      const website = new FormData(event.currentTarget).get("website");
      const response = await fetch("/api/community/comments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ devotionId, displayName, body, website }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "The comment could not be submitted.");
      if (data.comment && typeof data.comment.id === "string") {
        setVisibleComments((current) => [data.comment as PublicComment, ...(current ?? [])]);
        setOwnCommentIds((current) => new Set(current).add(data.comment.id as string));
      }
      setBody(""); setStatus(data.message ?? "Thank you. Your comment is now visible."); showSuccess(data.message ?? "Thank you. Your comment is now visible.");
    } catch (error) { const message = error instanceof Error ? error.message : "The comment could not be submitted."; setStatus(message); showError(message); }
    finally { setBusy(false); }
  }

  async function deleteOwnComment(commentId: string) {
    if (deletingId) return;
    setDeletingId(commentId);
    try {
      const response = await fetch("/api/community/comments", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ commentId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "This comment could not be deleted.");
      setVisibleComments((current) => (current ? current.filter((item) => item.id !== commentId) : current));
      setOwnCommentIds((current) => {
        const next = new Set(current);
        next.delete(commentId);
        return next;
      });
      showSuccess("Your comment was deleted.");
    } catch (error) {
      showError(error instanceof Error ? error.message : "This comment could not be deleted.");
    } finally {
      setDeletingId(null);
    }
  }
  return <section className="community-section" aria-labelledby="comments-title">
    <div className="community-heading"><div><div className="eyebrow">A shared reflection</div><h2 id="comments-title" className="serif">Leave a comment</h2></div><p>You are welcome to share a thought. Your comment will appear here after you send it.</p></div>
    <form className="comment-form" onSubmit={submit}>
      <label className="honeypot" aria-hidden="true">Website<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
      <label className="field"><span>Your name</span><input required maxLength={60} value={displayName} onChange={(e) => setDisplayName(e.target.value)} autoComplete="name" /></label>
      <label className="field"><span>Your comment</span><textarea required maxLength={2000} rows={4} value={body} onChange={(e) => setBody(e.target.value)} /></label>
      <div className="comment-form-footer"><span aria-live="polite" role="status">{status}</span><button className="button" type="submit" disabled={busy}>{busy ? "Posting…" : "Post comment"}</button></div>
    </form>
    <div className="approved-comments" aria-live="polite">
      {visibleComments === null ? <p className="no-comments" role="status">Comments are temporarily unavailable.</p> : visibleComments.length ? visibleComments.map((comment) => <article className="approved-comment" key={comment.id}><div className="comment-byline"><strong>{comment.display_name}</strong><div className="comment-byline-actions"><time dateTime={comment.created_at} suppressHydrationWarning>{new Date(comment.created_at).toLocaleString("en-PH", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" })}</time>{ownCommentIds.has(comment.id) ? <button className="comment-delete-button" type="button" onClick={() => deleteOwnComment(comment.id)} disabled={deletingId === comment.id}>{deletingId === comment.id ? "Deleting…" : "Delete"}</button> : null}</div></div><p>{comment.body}</p></article>) : <p className="no-comments">No comments yet. You can be the first to share a kind reflection.</p>}
    </div>
  </section>;
}

export function ShareDevotional({ title, slug }: { title: string; slug: string }) {
  const [message, setMessage] = useState("");
  async function share() {
    const url = getDevotionalShareUrl(window.location.origin, slug);
    try {
      if (navigator.share) { await navigator.share(getDevotionalShareData(title, url)); setMessage("Your devotional is ready to share."); showSuccess("Your devotional was shared."); }
      else { await navigator.clipboard.writeText(url); setMessage("Link copied to clipboard."); showSuccess("Devotional link copied."); }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setMessage("Sharing is unavailable here. Copy the page address from your browser."); showError("Sharing is unavailable here. You can copy the page address from your browser.");
    }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(getDevotionalShareUrl(window.location.origin, slug)); setMessage("Link copied to clipboard."); showSuccess("Devotional link copied."); }
    catch { setMessage("Copy is unavailable here. Copy the page address from your browser."); showError("Copy is unavailable here. You can copy the page address from your browser."); }
  }
  return <div className="share-controls"><button className="text-link" type="button" onClick={copy}>Copy link</button><button className="text-link" type="button" onClick={share}>Share devotional</button><span aria-live="polite" role="status">{message}</span></div>;
}
