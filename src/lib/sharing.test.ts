import { describe, expect, it } from "vitest";
import { getDevotionalShareData, getDevotionalShareUrl } from "./sharing";

describe("devotional sharing", () => {
  it("creates a stable public URL without editor or query parameters", () => {
    expect(getDevotionalShareUrl("https://devotion.example/", "john-1-1")).toBe("https://devotion.example/devotions/john-1-1");
  });
  it("provides title and URL for native share", () => {
    expect(getDevotionalShareData("A quiet reflection", "https://example.test/devotions/quiet")).toEqual({ title: "A quiet reflection", url: "https://example.test/devotions/quiet" });
  });
});
