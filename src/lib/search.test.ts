import { describe, expect, it } from "vitest";
import { isSearchableQuery, normalizeSearchQuery } from "./search";

describe("public devotional search input", () => {
  it("normalizes whitespace and bounds the query", () => {
    expect(normalizeSearchQuery("  John   1:1  ")).toBe("John 1:1");
    expect(normalizeSearchQuery("x".repeat(140))).toHaveLength(100);
    expect(normalizeSearchQuery(null)).toBe("");
  });

  it("requires at least two characters", () => {
    expect(isSearchableQuery("J")).toBe(false);
    expect(isSearchableQuery("  ")).toBe(false);
    expect(isSearchableQuery("John 1:1")).toBe(true);
  });
});
