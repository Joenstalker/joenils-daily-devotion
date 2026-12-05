import { describe, expect, it } from "vitest";
import { createSerialSaveQueue } from "@/lib/save-queue";
import { isStaleRecovery, parseRecoveryCopy, synchronizeRecoveryCopy, type RecoveryCopy } from "@/lib/recovery";
import type { RichNode } from "@/lib/content";

describe("draft autosave and recovery", () => {
  it("serializes overlapping saves so writes cannot race each other", async () => {
    const queue = createSerialSaveQueue();
    const order: number[] = [];
    let active = 0;
    let maxActive = 0;
    const write = (number: number) => queue(async () => {
      active += 1;
      maxActive = Math.max(active, maxActive);
      await new Promise((resolve) => setTimeout(resolve, 4));
      order.push(number);
      active -= 1;
    });
    await Promise.all([write(1), write(2), write(3)]);
    expect(order).toEqual([1, 2, 3]);
    expect(maxActive).toBe(1);
  });

  it("continues the queue after a failed request", async () => {
    const queue = createSerialSaveQueue();
    await expect(queue(async () => { throw new Error("offline"); })).rejects.toThrow("offline");
    await expect(queue(async () => "saved")).resolves.toBe("saved");
  });

  it("offers only a valid local recovery copy that differs from the saved version", () => {
    const saved: RichNode = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Saved" }] }] };
    const changed: RichNode = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Recovered" }] }] };
    const copy = JSON.stringify({ document: changed, titleOverride: "", baseRevision: 2 });
    expect(parseRecoveryCopy(copy, saved, "")?.document).toEqual(changed);
    expect(parseRecoveryCopy(JSON.stringify({ document: saved, titleOverride: "", baseRevision: 2 }), saved, "")).toBeNull();
    expect(parseRecoveryCopy("not json", saved, "")).toBeNull();
  });

  it("detects recovery copies created from an older server revision", () => {
    const copy: RecoveryCopy = {
      document: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Recovered" }] }] },
      titleOverride: "",
      baseRevision: 4,
    };
    expect(isStaleRecovery(copy, 4)).toBe(false);
    expect(isStaleRecovery(copy, 5)).toBe(true);
  });

  it("synchronizes recovered document and title across editor state and autosave ref", () => {
    const copy: RecoveryCopy = {
      document: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Recovered words" }] }] },
      titleOverride: "A recovered title",
      baseRevision: 7,
    };
    const titleRef = { current: "Old title" };
    let stateTitle = "";
    let stateDocument: RichNode | null = null;
    let editorDocument: RichNode | null = null;
    synchronizeRecoveryCopy(copy, titleRef, (value) => { stateTitle = value; }, (value) => { stateDocument = value; }, (value) => { editorDocument = value; });
    expect(titleRef.current).toBe(copy.titleOverride);
    expect(stateTitle).toBe(copy.titleOverride);
    expect(stateDocument).toEqual(copy.document);
    expect(editorDocument).toEqual(copy.document);
  });
});
