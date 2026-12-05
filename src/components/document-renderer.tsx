import Image from "next/image";
import { hasDocumentContent, safeHref, type RichNode } from "@/lib/content";

function Mark({ type, href, children }: { type: string; href?: string; children: React.ReactNode }) {
  switch (type) {
    case "bold": return <strong>{children}</strong>;
    case "italic": return <em>{children}</em>;
    case "underline": return <u>{children}</u>;
    case "strike": return <s>{children}</s>;
    case "code": return <code>{children}</code>;
    case "link": return href ? <a href={href} rel="noreferrer noopener">{children}</a> : <>{children}</>;
    default: return <>{children}</>;
  }
}

function renderNode(node: RichNode, key: string): React.ReactNode {
  const text = node.type === "text" ? (node.text ?? "") : null;
  if (text !== null) {
    return (node.marks ?? []).reduce<React.ReactNode>((content, mark, index) => (
      <Mark key={`${key}-mark-${index}`} type={mark.type ?? ""} href={safeHref(mark.attrs?.href) ?? undefined}>{content}</Mark>
    ), text);
  }
  if (["paragraph", "heading", "listItem", "blockquote"].includes(node.type ?? "") && !hasDocumentContent(node)) return null;
  const children = (node.content ?? []).map((child, index) => renderNode(child, `${key}-${index}`));
  const spacing = node.attrs?.spacing === "compact" || node.attrs?.spacing === "relaxed" ? node.attrs.spacing : undefined;
  switch (node.type) {
    case "doc": return <>{children}</>;
    case "paragraph": return <p key={key} data-spacing={spacing}>{children.length ? children : <br />}</p>;
    case "heading": {
      const level = Math.max(1, Math.min(3, Number(node.attrs?.level) || 2));
      if (level === 1) return <h1 key={key} data-spacing={spacing}>{children}</h1>;
      if (level === 3) return <h3 key={key} data-spacing={spacing}>{children}</h3>;
      return <h2 key={key} data-spacing={spacing}>{children}</h2>;
    }
    case "bulletList": return <ul key={key}>{children}</ul>;
    case "orderedList": return <ol key={key} start={Number(node.attrs?.start) || 1}>{children}</ol>;
    case "listItem": return <li key={key}>{children}</li>;
    case "blockquote": return <blockquote key={key}>{children}</blockquote>;
    case "hardBreak": return <br key={key} />;
    case "horizontalRule": return <hr key={key} />;
    case "image": {
      const src = safeHref(node.attrs?.src);
      if (!src || src.startsWith("mailto:")) return null;
      const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "";
      return <Image key={key} src={src} alt={alt} width={1200} height={800} unoptimized />;
    }
    default: return null;
  }
}

export function DocumentRenderer({ document, className = "" }: { document: RichNode; className?: string }) {
  return <div className={`document-content ${className}`}>{renderNode(document, "root")}</div>;
}
