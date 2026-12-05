import { describe, expect, it } from "vitest";
import { cleanCommunityText, isValidCommentInput } from "./community-input";

describe("anonymous comment input", () => {
  it("rejects empty, non-string, and overlong input", () => {
    expect(isValidCommentInput("  ", "A thought")).toBe(false);
    expect(isValidCommentInput("Reader", " ")).toBe(false);
    expect(isValidCommentInput("x".repeat(61), "A thought")).toBe(false);
    expect(isValidCommentInput("Reader", "x".repeat(2001))).toBe(false);
    expect(isValidCommentInput(null, "A thought")).toBe(false);
  });

  it("normalizes control characters and whitespace while preserving plain text", () => {
    expect(cleanCommunityText("  Grace\u0000   and peace  ", 60)).toBe("Grace and peace");
    expect(isValidCommentInput("Reader", "A kind reflection")).toBe(true);
    expect(cleanCommunityText("<script>alert(1)</script>", 60)).toBe("<script>alert(1)</script>");
  });
});
