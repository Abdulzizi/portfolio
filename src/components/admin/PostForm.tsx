"use client";

import { useActionState, useTransition, useEffect, useRef } from "react";
import { createPost, updatePost, deletePost } from "@/app/actions/posts";
import { useState } from "react";
import { TipTapEditor } from "@/components/admin/TipTapEditor";
import type { JSONContent } from "@tiptap/react";
import { labelStyle, inputStyle, selectStyle } from "./admin-styles";
import { FormStatus } from "./FormStatus";
import { DraftPreview, EditorialTools } from "./EditorialTools";

type Post = {
  id: string;
  title: string;
  excerpt: string | null;
  status: string;
  content?: unknown;
  tags: { tag: { name: string } }[];
} | null;

export function PostForm({ post }: { post?: Post }) {
  const isEdit = !!post;
  const [saved, setSaved] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();
  const [deleting, startDelete] = useTransition();
  const [autosaving, startAutosave] = useTransition();
  const [dirty, setDirty] = useState(false);
  const [draftTitle, setDraftTitle] = useState(post?.title ?? "");
  const [draftExcerpt, setDraftExcerpt] = useState(post?.excerpt ?? "");
  const [draftContent, setDraftContent] = useState((post?.content as JSONContent | null) ?? null);
  const [draftTags, setDraftTags] = useState(post?.tags?.map((t) => t.tag.name).join(", ") ?? "");
  const [status, setStatus] = useState(post?.status === "published" ? "published" : "draft");
  const [autosaveError, setAutosaveError] = useState("");
  const [changeRevision, setChangeRevision] = useState(0);
  const [autosaveRetry, setAutosaveRetry] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRevision = useRef(0);
  const autosaveInFlight = useRef<Promise<{ error?: string } | undefined> | null>(null);
  const manualSaveInFlight = useRef(false);
  const latestStatus = useRef(status);

  function markChanged() {
    latestRevision.current += 1;
    setChangeRevision(latestRevision.current);
    setDirty(true);
  }

  async function handleSubmit(_prev: { error?: string }, formData: FormData): Promise<{ error?: string }> {
    setDeleteError(undefined);
    setSaved(false);
    if (isEdit) {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
      manualSaveInFlight.current = true;
      const submittedRevision = latestRevision.current;
      try {
        // Finish an older draft save first so it cannot land after this explicit save.
        if (autosaveInFlight.current) {
          try {
            await autosaveInFlight.current;
          } catch {
            // An explicit save should still get a chance after an autosave failure.
          }
        }
        const result = await updatePost(post!.id, formData);
        if (result?.error) return result;
        setAutosaveError("");
        if (latestRevision.current === submittedRevision) {
          setDirty(false);
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
        } else if (latestStatus.current === "draft") {
          // Changes made while the submitted snapshot was saving need a fresh autosave.
          setAutosaveRetry((retry) => retry + 1);
        }
        return {};
      } finally {
        manualSaveInFlight.current = false;
      }
    } else {
      const result = await createPost(formData);
      if (result?.error) return result;
      return {};
    }
  }

  const [state, action, pending] = useActionState(handleSubmit, {} as { error?: string });

  useEffect(() => {
    if (!isEdit || post?.status !== "draft" || status !== "draft" || !dirty) return;
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      if (manualSaveInFlight.current) return;
      if (autosaveInFlight.current) return;
      const form = formRef.current;
      if (!form) return;
      const formData = new FormData(form);
      const revisionAtSave = latestRevision.current;
      const request = updatePost(post!.id, formData);
      autosaveInFlight.current = request;
      startAutosave(async () => {
        try {
          const result = await request;
          if (result?.error) {
            setAutosaveError(result.error);
          } else {
            setAutosaveError("");
            if (latestRevision.current === revisionAtSave) setDirty(false);
            else setAutosaveRetry((retry) => retry + 1);
          }
        } catch {
          setAutosaveError("Autosave failed. Try saving manually.");
        } finally {
          if (autosaveInFlight.current === request) autosaveInFlight.current = null;
        }
      });
    }, 1200);
    return () => { if (autosaveTimer.current) clearTimeout(autosaveTimer.current); };
  }, [dirty, changeRevision, draftTitle, draftExcerpt, draftContent, draftTags, status, isEdit, post, autosaveRetry]);

  return (
    <form
      ref={formRef}
      className="admin-form"
      action={action}
      onChange={markChanged}
      style={{ display: "flex", flexDirection: "column", gap: "24px", maxWidth: "560px" }}
    >
      <div>
        <label htmlFor="title" style={labelStyle}>Title</label>
        <input id="title" name="title" required value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} style={inputStyle} />
      </div>

      <div>
        <label htmlFor="excerpt" style={labelStyle}>Excerpt</label>
        <textarea id="excerpt" name="excerpt" rows={3} value={draftExcerpt} onChange={(e) => setDraftExcerpt(e.target.value)} style={{ ...inputStyle, resize: "vertical" }} />
      </div>

      <div>
        <label id="content-label" style={labelStyle}>Content</label>
        <TipTapEditor content={draftContent} onChange={(json) => { setDraftContent(json); markChanged(); }} name="content" />
      </div>

      <div>
        <label htmlFor="status" style={labelStyle}>Status</label>
        {post?.status === "scheduled" && <p role="status">Automatic scheduling is unavailable. Choose Draft or Published when saving this post.</p>}
        <select id="status" name="status" value={status} onChange={(e) => { latestStatus.current = e.target.value; setStatus(e.target.value); }} style={selectStyle}>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
        </select>
      </div>

      <div>
        <label htmlFor="tags" style={labelStyle}>Tags (comma separated)</label>
        <input id="tags" name="tags" value={draftTags} onChange={(e) => setDraftTags(e.target.value)} placeholder="Design, Engineering" style={inputStyle} />
      </div>

      <DraftPreview title={draftTitle} description={draftExcerpt} content={draftContent} />
      <EditorialTools title={draftTitle} description={draftExcerpt} content={draftContent} published={status === "published"} hasMetadata={Boolean(draftTags.trim())} />

      <div className="admin-form-actions" style={{ display: "flex", alignItems: "center", gap: "16px", borderTop: "1px solid var(--line)", paddingTop: "24px" }}>
        <button
          type="submit"
          disabled={pending || deleting}
          style={{
            padding: "12px 28px",
            fontSize: "12px",
            fontFamily: "var(--font-geist-mono), monospace",
            fontWeight: 500,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            background: "var(--ink)",
            color: "var(--paper)",
            border: "none",
            cursor: pending ? "wait" : "pointer",
            opacity: pending ? 0.6 : 1,
          }}
        >
          {pending ? "Saving..." : isEdit ? "Save" : "Create post"}
        </button>
        {isEdit && <span role="status" style={{ fontSize: 12, color: autosaveError ? "#a33" : "var(--muted)" }}>{autosaveError || (status !== "draft" ? (dirty ? "Unsaved changes" : saved ? "All changes saved" : "Autosave is off for published posts") : autosaving ? "Autosaving…" : dirty ? "Unsaved changes" : saved ? "All changes saved" : "Autosave is on")}</span>}
        <FormStatus saved={saved} error={deleteError ?? state?.error} />
        {isEdit && (
          <button
            className="admin-delete-btn"
            disabled={pending || deleting}
            type="button"
            onClick={() => {
              if (window.confirm("Delete this post? This cannot be undone.")) {
                startDelete(async () => {
                  setDeleteError(undefined);
                  const result = await deletePost(post!.id);
                  if (result?.error) setDeleteError(result.error);
                });
              }
            }}
            style={{
              marginLeft: "auto",
              padding: "12px 20px",
              fontSize: "12px",
              fontFamily: "var(--font-geist-mono), monospace",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            {deleting ? "Deleting..." : "Delete"}
          </button>
        )}
      </div>
    </form>
  );
}
