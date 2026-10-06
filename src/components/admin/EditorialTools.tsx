"use client";

import { hasImageWithoutAlt } from "@/lib/content-validation";
import { useEditor, EditorContent, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { useEffect } from "react";

/** Live editorial preview and a short checklist for the currently edited entry. */
export function EditorialTools({
  title,
  description,
  content,
  published,
  project = false,
  hasMetadata = true,
}: {
  title: string;
  description: string;
  content: unknown;
  published: boolean;
  project?: boolean;
  hasMetadata?: boolean;
}) {
  const imageAltMissing = hasImageWithoutAlt(content);
  const missing: string[] = [];
  if (!title.trim()) missing.push(project ? "Project name" : "Post title");
  if (!description.trim()) missing.push(project ? "Case study summary" : "Excerpt (used in social previews)");
  if (imageAltMissing) missing.push("Alternative text for every image");
  if (!hasMetadata) missing.push(project ? "Project type and year" : "Tags");

  return (
    <section aria-label="Editorial preview and checks" style={{ border: "1px solid var(--line)", padding: 16, display: "grid", gap: 16 }}>
      <div>
        <p style={{ ...mono, margin: "0 0 8px" }}>SOCIAL CARD PREVIEW</p>
        <div style={{ border: "1px solid var(--line)", padding: 16, background: "var(--paper)" }}>
          <strong style={{ display: "block", fontSize: 18 }}>{title.trim() || "Your title will appear here"}</strong>
          <p style={{ color: "var(--muted)", margin: "8px 0 0", fontSize: 13 }}>{description.trim() || "Add a summary to improve link previews."}</p>
          <small style={{ display: "block", marginTop: 12, color: "var(--muted)" }}>YOUR SITE · {project ? "PROJECT" : "ARTICLE"}</small>
        </div>
      </div>
      {published && (
        <div aria-live="polite">
          <p style={{ ...mono, margin: "0 0 6px" }}>PUBLISH CHECK</p>
          {missing.length ? (
            <p style={{ margin: 0 }}>Before publishing, add: {missing.join(", ")}.</p>
          ) : (
            <p style={{ margin: 0 }}>Ready to publish. Required content and image alt text are present.</p>
          )}
        </div>
      )}
    </section>
  );
}

export function DraftPreview({
  title,
  description,
  content,
  project = false,
}: {
  title: string;
  description: string;
  content: unknown;
  project?: boolean;
}) {
  const previewEditor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, link: false }), Link, Image],
    content: (content as JSONContent | null) ?? { type: "doc", content: [] },
    editable: false,
    immediatelyRender: false,
  });
  useEffect(() => {
    if (previewEditor) previewEditor.commands.setContent((content as JSONContent | null) ?? { type: "doc", content: [] });
  }, [previewEditor, content]);
  return (
    <details style={{ border: "1px solid var(--line)", padding: 14 }}>
      <summary style={{ cursor: "pointer", ...mono }}>PREVIEW DRAFT</summary>
      <article style={{ maxWidth: 680, padding: "24px 4px" }}>
        <p style={mono}>{project ? "CASE STUDY PREVIEW" : "ARTICLE PREVIEW"}</p>
        <h2 style={{ fontSize: 30, lineHeight: 1.15 }}>{title || "Untitled"}</h2>
        {description && <p style={{ color: "var(--muted)" }}>{description}</p>}
        <div className="tiptap-editor-content" style={{ minHeight: 80, lineHeight: 1.7 }}>
          <EditorContent editor={previewEditor} />
          {!previewEditor?.getText().trim() && <p style={{ color: "var(--muted)" }}>Your content preview will appear here.</p>}
        </div>
      </article>
    </details>
  );
}


const mono: React.CSSProperties = { fontFamily: "var(--font-geist-mono), monospace", fontSize: 11, letterSpacing: ".05em", color: "var(--muted)" };
