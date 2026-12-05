"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Extension } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import { publishDevotion, saveDraft, unpublishDevotion } from "@/app/actions";
import { DevotionalReading } from "@/components/devotional-reading";
import { hasDocumentContent, type Devotion, type RichNode } from "@/lib/content";
import { createSerialSaveQueue } from "@/lib/save-queue";
import { isStaleRecovery, parseRecoveryCopy, synchronizeRecoveryCopy, type RecoveryCopy } from "@/lib/recovery";
import { dismissNotification, showConfirm, showError, showLoading, showPrompt, showSuccess } from "@/lib/notifications";

const ContentSpacing = Extension.create({
  name: "contentSpacing",
  addGlobalAttributes() {
    return [{
      types: ["paragraph", "heading"],
      attributes: {
        spacing: {
          default: "normal",
          parseHTML: (element) => element.getAttribute("data-spacing") ?? "normal",
          renderHTML: (attributes) => attributes.spacing === "normal" ? {} : { "data-spacing": attributes.spacing },
        },
      },
    }];
  },
});

type SaveState = "saved" | "saving" | "unsaved" | "error" | "conflict";

function ToolbarButton({ label, pressed, children, onClick }: { label: string; pressed?: boolean; children: React.ReactNode; onClick: () => void }) {
  return <button type="button" aria-label={label} title={label} aria-pressed={pressed} onMouseDown={(event) => event.preventDefault()} onClick={onClick}>{children}</button>;
}

export function DevotionEditor({ entry }: { entry: Devotion }) {
  const router = useRouter();
  const [document, setDocument] = useState<RichNode>(entry.document);
  const [titleOverride, setTitleOverride] = useState(entry.title_override ?? "");
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [errorMessage, setErrorMessage] = useState("");
  const [recovery, setRecovery] = useState<RecoveryCopy | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [mobilePane, setMobilePane] = useState<"editor" | "preview">("editor");
  const revisionRef = useRef(entry.revision);
  const [latestRevision, setLatestRevision] = useState(entry.revision);
  const editVersionRef = useRef(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveQueue = useRef(createSerialSaveQueue());
  const titleOverrideRef = useRef(entry.title_override ?? "");
  const conflictRef = useRef(false);
  const saveErrorNotifiedRef = useRef(false);
  const retrySaveRef = useRef<() => void>(() => undefined);
  const localKey = `jdd-recovery-${entry.id}`;

  const persist = useCallback(async (nextDocument: RichNode, nextTitle: string) => {
    const requestedVersion = editVersionRef.current;
    return saveQueue.current(async () => {
      if (conflictRef.current) {
        setSaveState("conflict");
        return false;
      }
      const expectedRevision = revisionRef.current;
      if (requestedVersion === editVersionRef.current) {
        setSaveState("saving");
        setErrorMessage("");
      }
      let result: Awaited<ReturnType<typeof saveDraft>>;
      try {
        result = await saveDraft({ id: entry.id, documentJson: JSON.stringify(nextDocument), titleOverride: nextTitle, expectedRevision });
      } catch {
        if (requestedVersion === editVersionRef.current) {
          setSaveState("error");
          setErrorMessage("The connection interrupted this save. Your local recovery copy is still available.");
          if (!saveErrorNotifiedRef.current) {
            saveErrorNotifiedRef.current = true;
            showError("Your latest writing could not be saved. The local recovery copy is safe.", { label: "Retry save", onClick: () => retrySaveRef.current() });
          }
        }
        return false;
      }
      if (result.error) {
        const conflict = result.error.includes("changed elsewhere");
        conflictRef.current = conflict;
        if (requestedVersion === editVersionRef.current) {
          setSaveState(conflict ? "conflict" : "error");
          setErrorMessage(result.error);
          if (!conflict && !saveErrorNotifiedRef.current) {
            saveErrorNotifiedRef.current = true;
            showError(result.error, { label: "Retry save", onClick: () => retrySaveRef.current() });
          }
        }
        return false;
      }
      if (typeof result.revision !== "number") {
        if (requestedVersion === editVersionRef.current) {
          setSaveState("error");
          setErrorMessage("The save response was incomplete. Your local recovery copy is still available.");
          if (!saveErrorNotifiedRef.current) {
            saveErrorNotifiedRef.current = true;
            showError("The save could not be confirmed. Your local recovery copy is safe.", { label: "Retry save", onClick: () => retrySaveRef.current() });
          }
        }
        return false;
      }
      revisionRef.current = result.revision;
      setLatestRevision(result.revision);
      if (requestedVersion === editVersionRef.current) {
        setSaveState("saved");
        setErrorMessage("");
        saveErrorNotifiedRef.current = false;
      }
      try {
        const saved = localStorage.getItem(localKey);
        if (saved) {
          const pending = JSON.parse(saved) as RecoveryCopy;
          if (JSON.stringify(pending.document) === JSON.stringify(nextDocument) && pending.titleOverride === nextTitle) localStorage.removeItem(localKey);
          else if (pending.baseRevision === expectedRevision) {
            localStorage.setItem(localKey, JSON.stringify({ ...pending, baseRevision: result.revision } satisfies RecoveryCopy));
          }
        }
      } catch { /* A failed local recovery cleanup does not affect the saved draft. */ }
      return true;
    });
  }, [entry.id, localKey]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false, underline: false }),
      Underline,
      ContentSpacing,
      Link.configure({ openOnClick: false, autolink: true, protocols: ["http", "https", "mailto"] }),
      Image.configure({ allowBase64: false }),
      Placeholder.configure({ placeholder: "Begin wherever you like. Add a heading, a verse, a thought, or simply start writing…" }),
    ],
    content: entry.document,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { class: "editor-content", "aria-label": "Devotional document" } },
    onUpdate({ editor: currentEditor }) {
      const nextDocument = currentEditor.getJSON() as RichNode;
      editVersionRef.current += 1;
      setDocument(nextDocument);
      setSaveState("unsaved");
      const recoveryCopy = { document: nextDocument, titleOverride: titleOverrideRef.current, baseRevision: revisionRef.current } satisfies RecoveryCopy;
      try { localStorage.setItem(localKey, JSON.stringify(recoveryCopy)); } catch { /* The server autosave remains available if browser storage is unavailable. */ }
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => void persist(nextDocument, titleOverrideRef.current), 700);
    },
  });

  const retrySave = useCallback(async () => {
    if (!editor || conflictRef.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    const latestDocument = editor.getJSON() as RichNode;
    const toastId = "draft-save-retry";
    showLoading("Saving your latest writing…", toastId);
    const saved = await persist(latestDocument, titleOverrideRef.current);
    dismissNotification(toastId);
    if (saved) showSuccess("Your devotional is safely saved.");
  }, [editor, persist]);

  useEffect(() => {
    retrySaveRef.current = () => { void retrySave(); };
  }, [retrySave]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const stored = localStorage.getItem(localKey);
      if (!stored) return;
      const copy = parseRecoveryCopy(stored, entry.document, entry.title_override ?? "");
      if (copy) timer = setTimeout(() => setRecovery(copy), 0);
    } catch {
      try { localStorage.removeItem(localKey); } catch { /* Recovery storage is optional. */ }
    }
    return () => { if (timer) clearTimeout(timer); };
  }, [entry.document, entry.title_override, localKey]);

  useEffect(() => {
    if (entry.revision > revisionRef.current) {
      revisionRef.current = entry.revision;
      setLatestRevision(entry.revision);
    }
  }, [entry.revision]);

  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);

  function updateTitleOverride(value: string) {
    titleOverrideRef.current = value;
    setTitleOverride(value);
    editVersionRef.current += 1;
    setSaveState("unsaved");
    try { localStorage.setItem(localKey, JSON.stringify({ document, titleOverride: value, baseRevision: revisionRef.current } satisfies RecoveryCopy)); } catch { /* Continue with server autosave. */ }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void persist(document, value), 700);
  }

  async function restoreRecovery() {
    if (!recovery || !editor) return;
    if (isStaleRecovery(recovery, revisionRef.current)) {
      const confirmed = await showConfirm({
        title: "Restore an earlier draft?",
        message: "This recovery copy is older than the server version. Restoring it will replace the newer writing in the editor. Download or compare both versions before continuing.",
        confirmLabel: "Restore this copy",
        danger: true,
      });
      if (!confirmed) return;
    }
    synchronizeRecoveryCopy(
      recovery,
      titleOverrideRef,
      setTitleOverride,
      setDocument,
      (recoveredDocument) => editor.commands.setContent(recoveredDocument as never),
    );
    editVersionRef.current += 1;
    setRecovery(null);
    if (await persist(recovery.document, recovery.titleOverride)) showSuccess("Recovery copy restored and saved.");
  }

  function downloadRecovery() {
    if (!recovery) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(recovery, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `devotional-recovery-${entry.id}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function publish() {
    if (!editor || publishing) return;
    setPublishing(true);
    setErrorMessage("");
    const toastId = "devotion-publish";
    showLoading(entry.status === "published" ? "Preparing your updated devotional…" : "Preparing your devotional for readers…", toastId);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    const currentDocument = editor.getJSON() as RichNode;
    try {
      const saved = await persist(currentDocument, titleOverride);
      if (!saved) { dismissNotification(toastId); setPublishing(false); return; }
      const result = await publishDevotion({ id: entry.id, expectedRevision: revisionRef.current, titleOverride });
      if (result.error) {
        dismissNotification(toastId);
        setErrorMessage(result.error);
        setSaveState("error");
        showError(result.error);
        setPublishing(false);
        return;
      }
      try { localStorage.removeItem(localKey); } catch { /* Publishing succeeded; local cache is optional. */ }
      revisionRef.current += 1;
      setLatestRevision(revisionRef.current);
      setSaveState("saved");
      setPublishing(false);
      dismissNotification(toastId);
      showSuccess(entry.status === "published" ? "Your devotional is updated for readers." : "Your devotional is now published.");
      router.refresh();
    } catch {
      dismissNotification(toastId);
      setErrorMessage("The devotional could not be published. Your saved draft is still available.");
      setSaveState("error");
      showError("The devotional could not be published. Your saved draft is still available.");
      setPublishing(false);
    }
  }

  async function unpublish() {
    if (!editor || publishing) return;
    const confirmed = await showConfirm({
      title: "Unpublish this devotional?",
      message: "It will disappear from the public homepage, archive, and its reading page. Your saved writing remains in the owner workspace.",
      confirmLabel: "Unpublish devotional",
      danger: true,
    });
    if (!confirmed) return;
    setPublishing(true);
    const toastId = "devotion-unpublish";
    showLoading("Returning this devotional to your private room…", toastId);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    try {
      const saved = await persist(editor.getJSON() as RichNode, titleOverride);
      if (!saved) { dismissNotification(toastId); setPublishing(false); return; }
      const result = await unpublishDevotion(entry.id, revisionRef.current);
      if (result.error) {
        dismissNotification(toastId);
        setErrorMessage(result.error);
        showError(result.error);
        setPublishing(false);
      } else {
      try { localStorage.removeItem(localKey); } catch { /* Optional local cleanup. */ }
      dismissNotification(toastId);
      showSuccess("This devotional is now private. Its saved writing is safe.");
      router.push("/admin/devotions");
      }
    } catch {
      dismissNotification(toastId);
      showError("The devotional could not be unpublished. Please try again.");
      setPublishing(false);
    }
  }

  async function insertLink() {
    if (!editor) return;
    const current = editor.getAttributes("link").href as string | undefined;
    const href = await showPrompt({ title: current ? "Edit this link" : "Add a link", message: "Enter a website address or email link.", value: current ?? "https://", placeholder: "https://example.com", confirmLabel: "Apply link" });
    if (href === null) return;
    if (!href.trim()) editor.chain().focus().unsetLink().run();
    else editor.chain().focus().setLink({ href: href.trim() }).run();
  }

  async function insertImage() {
    if (!editor) return;
    const src = await showPrompt({ title: "Add an image", message: "Use an https image URL or a site-relative path.", placeholder: "https://…", confirmLabel: "Continue" });
    if (!src?.trim()) return;
    const alt = await showPrompt({ title: "Describe the image", message: "A short description helps readers who use a screen reader.", placeholder: "Image description", confirmLabel: "Insert image" });
    if (alt === null) return;
    editor.chain().focus().setImage({ src: src.trim(), alt }).run();
  }

  if (!editor) return <div className="admin-message">Opening your document…</div>;

  return (
    <main className="editor-workspace">
      <div className="editor-toolbar-top">
        <div className="editor-doc-name">
          <strong>Devotional document</strong>
          <span className="save-state" aria-live="polite">
            {saveState === "saving" ? "Saving" : saveState === "saved" ? "Saved" : saveState === "unsaved" ? "Unsaved changes" : saveState === "conflict" ? "Newer version found" : "Save failed"}
          </span>
        </div>
        <div className="editor-top-actions">
          <label className="field" style={{ marginTop: 0, minWidth: 180 }}>
            <span className="sr-only">Optional publishing title</span>
            <input aria-label="Optional publishing title" maxLength={120} placeholder="Title for sharing (optional)" value={titleOverride} onChange={(event) => updateTitleOverride(event.target.value)} />
          </label>
          {entry.status === "published" ? <a className="button-secondary button-small" href={`/devotions/${entry.slug}`} target="_blank" rel="noreferrer">Published version ↗</a> : <span className="save-state">Private preview at right</span>}
          {entry.status === "published" ? <button className="button-secondary button-small" type="button" onClick={unpublish} disabled={publishing}>{publishing ? "Working…" : "Unpublish"}</button> : null}
          <button className="button button-small" type="button" onClick={publish} disabled={publishing || saveState === "conflict"}>{publishing ? "Publishing…" : entry.status === "published" ? "Save & publish" : "Publish"}</button>
        </div>
      </div>
      {recovery ? <div className="editor-error" role="status">
        {isStaleRecovery(recovery, latestRevision)
          ? `A recovery copy from revision ${recovery.baseRevision} is available, but the server now has revision ${latestRevision}. Download it or compare before restoring.`
          : "An unsaved local recovery copy is available."}
        <button className="text-link" type="button" onClick={restoreRecovery}>{isStaleRecovery(recovery, latestRevision) ? "Restore this older copy…" : "Restore it"}</button>
        {isStaleRecovery(recovery, latestRevision) ? <button className="text-link" type="button" onClick={downloadRecovery}>Download recovery copy</button> : null}
        <button className="text-link" type="button" onClick={() => { try { localStorage.removeItem(localKey); } catch { /* Local recovery storage is optional. */ } setRecovery(null); }}>Discard</button>
      </div> : null}
      {errorMessage ? <div className="editor-error" role="alert">{errorMessage} {saveState === "conflict" ? <button className="text-link" type="button" onClick={() => window.location.reload()}>Reload the latest version</button> : saveState === "error" ? <button className="text-link" type="button" onClick={retrySave}>Retry save</button> : null}</div> : null}
      <div className="editor-mobile-switch" role="group" aria-label="Choose editor or preview">
        <button type="button" aria-pressed={mobilePane === "editor"} onClick={() => setMobilePane("editor")}>Editor</button>
        <button type="button" aria-pressed={mobilePane === "preview"} onClick={() => setMobilePane("preview")}>Preview</button>
      </div>
      <div className="editor-layout">
        <section className="editor-pane" data-inactive-mobile={mobilePane !== "editor"} aria-label="Document editor">
          <div className="pane-header"><span>Write your document</span><span>One canvas · your structure</span></div>
          <div className="toolbar" role="toolbar" aria-label="Text formatting">
            <select aria-label="Text style" value={editor.isActive("heading", { level: 1 }) ? "1" : editor.isActive("heading", { level: 2 }) ? "2" : editor.isActive("heading", { level: 3 }) ? "3" : "p"} onChange={(event) => {
              if (event.target.value === "p") editor.chain().focus().setParagraph().run();
              else editor.chain().focus().setHeading({ level: Number(event.target.value) as 1 | 2 | 3 }).run();
            }}><option value="p">Paragraph</option><option value="1">Heading 1</option><option value="2">Heading 2</option><option value="3">Heading 3</option></select>
            <select aria-label="Paragraph spacing" value={editor.getAttributes(editor.isActive("heading") ? "heading" : "paragraph").spacing ?? "normal"} onChange={(event) => editor.chain().focus().updateAttributes(editor.isActive("heading") ? "heading" : "paragraph", { spacing: event.target.value }).run()}><option value="compact">Compact</option><option value="normal">Default spacing</option><option value="relaxed">Relaxed</option></select>
            <span className="toolbar-divider" />
            <ToolbarButton label="Bold" pressed={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}><strong>B</strong></ToolbarButton>
            <ToolbarButton label="Italic" pressed={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}><em>I</em></ToolbarButton>
            <ToolbarButton label="Underline" pressed={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}><u>U</u></ToolbarButton>
            <span className="toolbar-divider" />
            <ToolbarButton label="Bullet list" pressed={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>• List</ToolbarButton>
            <ToolbarButton label="Numbered list" pressed={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>1. List</ToolbarButton>
            <ToolbarButton label="Block quote" pressed={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}>“ Quote</ToolbarButton>
            <span className="toolbar-divider" />
            <ToolbarButton label="Add or edit link" pressed={editor.isActive("link")} onClick={insertLink}>↗ Link</ToolbarButton>
            <ToolbarButton label="Insert image from URL" onClick={insertImage}>URL</ToolbarButton>
            <ToolbarButton label="Undo" onClick={() => editor.chain().focus().undo().run()}>↶</ToolbarButton>
            <ToolbarButton label="Redo" onClick={() => editor.chain().focus().redo().run()}>↷</ToolbarButton>
          </div>
          <div className="editor-scroll"><EditorContent editor={editor} /></div>
        </section>
        <section className="preview-pane" data-inactive-mobile={mobilePane !== "preview"} aria-label="Live public preview">
          <div className="pane-header"><span>Live preview</span><span>Updates as you write</span></div>
          <div className="preview-scroll"><article className="preview-page">
            {!hasDocumentContent(document)
              ? <div className="preview-empty">Your public reading page will take shape here.</div>
              : <DevotionalReading entry={{ document, title_override: titleOverride.trim() || null, published_at: entry.published_at }} />}
          </article></div>
        </section>
      </div>
    </main>
  );
}
