import { ImageResponse } from "next/og";
import { displayTitle, getExcerpt } from "@/lib/content";
import { getPublishedBySlug } from "@/lib/devotions";

export const dynamic = "force-dynamic";
export const alt = "Joenil’s Daily Devotion";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function formatPublishedDate(value: string | null): string {
  if (!value) return "Daily Devotional";
  try {
    return new Date(value).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "Daily Devotional";
  }
}

export default async function DevotionOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const entry = await getPublishedBySlug(slug).catch(() => null);
  const title = (entry ? displayTitle(entry) : null) ?? "Joenil’s Daily Devotion";
  const excerpt =
    (entry ? getExcerpt(entry.document, 180) : null) ??
    "A quiet space for God’s Word, reflections, and daily growth.";
  const dateLabel = formatPublishedDate(entry?.published_at ?? null);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "linear-gradient(135deg, #fbf7f0 0%, #f3ead8 55%, #eadcc3 100%)",
          color: "#2c241b",
          fontFamily: "Georgia, serif",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: "20px",
            border: "2px solid rgba(154, 118, 63, 0.28)",
            borderRadius: "20px",
            display: "flex",
          }}
        />

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "14px",
                background: "#5c4a32",
                color: "#fbf7f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "26px",
                fontWeight: 700,
              }}
            >
              J
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontFamily: "sans-serif",
              }}
            >
              <span
                style={{
                  fontSize: "16px",
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  color: "#7c5e34",
                }}
              >
                Joenil’s Daily Devotion
              </span>
            </div>
          </div>

          <div
            style={{
              fontFamily: "sans-serif",
              fontSize: "18px",
              color: "#6b5a45",
              background: "rgba(255, 255, 255, 0.65)",
              padding: "8px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(154, 118, 63, 0.25)",
              display: "flex",
            }}
          >
            {dateLabel}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "1020px",
          }}
        >
          <div
            style={{
              fontSize: title.length > 56 ? "46px" : "56px",
              fontWeight: 700,
              lineHeight: 1.15,
              color: "#221b14",
              display: "flex",
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: "24px",
              lineHeight: 1.45,
              color: "#57493a",
              fontFamily: "sans-serif",
              display: "flex",
            }}
          >
            {excerpt}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            paddingTop: "16px",
            borderTop: "1px solid rgba(154, 118, 63, 0.25)",
            fontFamily: "sans-serif",
          }}
        >
          <span style={{ fontSize: "19px", color: "#6b5a45" }}>
            A quiet space for God’s Word, reflections, and daily growth.
          </span>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              background: "#5c4a32",
              color: "#fbf7f0",
              fontSize: "18px",
              fontWeight: 600,
              padding: "12px 24px",
              borderRadius: "999px",
            }}
          >
            Read &amp; reflect →
          </div>
        </div>
      </div>
    ),
    size,
  );
}
