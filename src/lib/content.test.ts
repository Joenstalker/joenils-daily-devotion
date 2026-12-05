import { describe, expect, it } from "vitest";
import { displayTitle, getExcerpt, hasDocumentContent, parseDocumentJson, safeHref, slugify, validateDocument, withWorkingCopy, type RichNode } from "@/lib/content";

describe("flexible devotional documents", () => {
  it("derives a display title and excerpt from the document without requiring a title field", () => {
    const document: RichNode = { type: "doc", content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "A quiet beginning" }] },
      { type: "paragraph", content: [{ type: "text", text: "A reflection written in the owner's own style." }] },
    ] };
    expect(displayTitle({ title_override: null, document })).toBe("A quiet beginning");
    expect(getExcerpt(document)).toContain("A quiet beginning");
    expect(hasDocumentContent(document)).toBe(true);
  });

  it("accepts a document with no predefined devotional sections", () => {
    const document: RichNode = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "One free-form thought." }] }] };
    expect(validateDocument(document)).toBe(true);
    expect(displayTitle({ title_override: null, document })).toBe("One free-form thought.");
  });

  it("parses and validates serialized editor documents with spacing attributes", () => {
    const serialized = JSON.stringify({
      type: "doc",
      content: [{ type: "paragraph", attrs: { spacing: "relaxed" }, content: [{ type: "text", text: "Saved safely." }] }],
    });
    expect(parseDocumentJson(serialized)).toEqual(JSON.parse(serialized));
    expect(parseDocumentJson("not-json")).toBeNull();
    expect(parseDocumentJson("x".repeat(600_001))).toBeNull();
  });

  it("preserves an intentionally blank working title while deriving its display title from the document", () => {
    const entry = { title_override: "Published override", document: { type: "doc", content: [] } as RichNode };
    const working = withWorkingCopy(entry, {
      title_override: null,
      document: { type: "doc", content: [{ type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Document heading" }] }] },
    });
    expect(working.title_override).toBeNull();
    expect(displayTitle(working)).toBe("Document heading");
  });

  it("rejects unsupported document nodes and oversized text", () => {
    expect(validateDocument({ type: "doc", content: [{ type: "script" }] })).toBe(false);
    expect(validateDocument({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x".repeat(500_001) }] }] })).toBe(false);
  });

  it("omits content that is only an empty paragraph", () => {
    const document: RichNode = { type: "doc", content: [{ type: "paragraph" }, { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "" }] }] };
    expect(hasDocumentContent(document)).toBe(false);
    expect(displayTitle({ title_override: null, document })).toBeNull();
  });

  it("accepts safe link protocols and rejects script URLs", () => {
    expect(safeHref("https://example.org/path")).toBe("https://example.org/path");
    expect(safeHref("/archive")).toBe("/archive");
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("data:text/html,hi")).toBeNull();
  });

  it("makes stable URL slugs from document labels", () => {
    expect(slugify("A Quiet Beginning — John 1:1")).toBe("a-quiet-beginning-john-1-1");
    expect(slugify("🌿")).toBe("devotional");
  });
});
