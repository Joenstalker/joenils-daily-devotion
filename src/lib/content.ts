import type { JSONContent } from "@tiptap/core";

export type RichNode = JSONContent;

export type Devotion = {
  id: string;
  slug: string;
  title_override: string | null;
  document: RichNode;
  status: "draft" | "published";
  revision: number;
  published_at: string | null;
  updated_at: string;
};

export const EMPTY_DOCUMENT: RichNode = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

const allowedNodes = new Set([
  "doc", "paragraph", "heading", "text", "hardBreak", "horizontalRule",
  "bulletList", "orderedList", "listItem", "blockquote", "image",
]);
const allowedMarks = new Set(["bold", "italic", "underline", "strike", "code", "link"]);

export function validateDocument(value: unknown): value is RichNode {
  if (!value || typeof value !== "object") return false;
  let nodeCount = 0;
  let textLength = 0;
  const visit = (node: unknown, depth: number): boolean => {
    if (!node || typeof node !== "object" || depth > 14 || ++nodeCount > 6000) return false;
    const item = node as RichNode;
    if (!item.type || !allowedNodes.has(item.type)) return false;
    if (item.type === "heading" && ![1, 2, 3].includes(Number(item.attrs?.level))) return false;
    if (item.attrs?.spacing !== undefined && !["normal", "compact", "relaxed"].includes(String(item.attrs.spacing))) return false;
    if (item.type === "image") {
      const src = safeHref(item.attrs?.src);
      if (!src || src.startsWith("mailto:") || (typeof item.attrs?.alt === "string" && item.attrs.alt.length > 500)) return false;
    }
    if (item.text !== undefined) {
      if (typeof item.text !== "string") return false;
      textLength += item.text.length;
      if (textLength > 500_000) return false;
    }
    if (item.marks && (!Array.isArray(item.marks) || item.marks.some((mark) => {
      if (!mark || !mark.type || !allowedMarks.has(mark.type)) return true;
      if (mark.type !== "link") return false;
      const href = safeHref(mark.attrs?.href);
      return !href || href.length > 2048;
    }))) return false;
    if (item.content && (!Array.isArray(item.content) || !item.content.every((child) => visit(child, depth + 1)))) return false;
    return true;
  };
  return visit(value, 0);
}

export function parseDocumentJson(value: unknown): RichNode | null {
  if (typeof value !== "string" || value.length > 600_000) return null;
  try {
    const document: unknown = JSON.parse(value);
    return validateDocument(document) ? document : null;
  } catch {
    return null;
  }
}

export function plainText(document: RichNode): string {
  if (document.type === "text") return document.text ?? "";
  return (document.content ?? []).map(plainText).join(document.type === "paragraph" || document.type === "heading" || document.type === "listItem" ? " " : "");
}

export function hasDocumentContent(document: RichNode): boolean {
  if (document.type === "text") return Boolean(document.text?.trim());
  if (document.type === "image") return typeof document.attrs?.src === "string";
  return (document.content ?? []).some(hasDocumentContent);
}

export function firstHeading(document: RichNode): string | null {
  for (const node of document.content ?? []) {
    if (node.type === "heading") {
      const value = plainText(node).trim();
      if (value) return value;
    }
  }
  return null;
}

export function getExcerpt(document: RichNode, limit = 170): string | null {
  const value = plainText(document).replace(/\s+/g, " ").trim();
  if (!value) return null;
  return value.length > limit ? `${value.slice(0, limit).trimEnd()}…` : value;
}

export function displayTitle(entry: Pick<Devotion, "title_override" | "document">): string | null {
  return entry.title_override?.trim() || firstHeading(entry.document) || getExcerpt(entry.document, 68);
}

export function withWorkingCopy<T extends Pick<Devotion, "document" | "title_override">>(
  entry: T,
  workingCopy: { document: RichNode; title_override: string | null } | null | undefined,
): T {
  return workingCopy
    ? { ...entry, document: workingCopy.document, title_override: workingCopy.title_override }
    : entry;
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72) || "devotional";
}

export function safeHref(href: unknown): string | null {
  if (typeof href !== "string") return null;
  const value = href.trim();
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    return ["https:", "http:", "mailto:"].includes(url.protocol) ? value : null;
  } catch {
    return null;
  }
}
