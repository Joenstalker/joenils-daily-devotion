export function getDevotionalShareUrl(origin: string, slug: string): string {
  return new URL(`/devotions/${encodeURIComponent(slug)}`, origin).toString();
}

export function getDevotionalShareData(title: string, url: string): ShareData {
  return {
    title,
    text: `Read today’s devotional: “${title}” — Joenil’s Daily Devotion`,
    url,
  };
}
