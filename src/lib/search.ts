export function normalizeSearchQuery(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, 100) : "";
}

export function isSearchableQuery(value: unknown): boolean {
  return normalizeSearchQuery(value).length >= 2;
}
