import { validateDocument, type RichNode } from "@/lib/content";

export type RecoveryCopy = { document: RichNode; titleOverride: string; baseRevision: number };

export function isStaleRecovery(copy: RecoveryCopy, latestRevision: number): boolean {
  return copy.baseRevision !== latestRevision;
}

export function synchronizeRecoveryCopy(
  copy: RecoveryCopy,
  titleRef: { current: string },
  setTitle: (title: string) => void,
  setDocument: (document: RichNode) => void,
  setEditorContent: (document: RichNode) => void,
): void {
  titleRef.current = copy.titleOverride;
  setTitle(copy.titleOverride);
  setDocument(copy.document);
  setEditorContent(copy.document);
}

export function parseRecoveryCopy(value: string | null, document: RichNode, titleOverride: string): RecoveryCopy | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<RecoveryCopy>;
    if (!parsed || !validateDocument(parsed.document) || typeof parsed.titleOverride !== "string" || !Number.isInteger(parsed.baseRevision)) return null;
    const sameDocument = JSON.stringify(parsed.document) === JSON.stringify(document);
    return sameDocument && parsed.titleOverride === titleOverride ? null : parsed as RecoveryCopy;
  } catch {
    return null;
  }
}
