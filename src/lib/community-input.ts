export function cleanCommunityText(value: string, limit: number): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim().slice(0, limit);
}

export function isValidCommentInput(displayName: unknown, body: unknown): boolean {
  return typeof displayName === "string" && displayName.length <= 60 && Boolean(cleanCommunityText(displayName, 60))
    && typeof body === "string" && body.length <= 2000 && Boolean(cleanCommunityText(body, 2000));
}
