"use client";

import { useActionState, useTransition, useEffect, useRef } from "react";
import {
  createProject,
  updateProject,
  deleteProject,
} from "@/app/actions/projects";
import { useState } from "react";
import { labelStyle, inputStyle, selectStyle } from "./admin-styles";
import { FormStatus } from "./FormStatus";
import { TipTapEditor } from "./TipTapEditor";
import type { JSONContent } from "@tiptap/react";
import { PROJECT_TINTS } from "@/lib/project-art-variant";
import { DraftPreview, EditorialTools } from "./EditorialTools";

type Project = {
  id: string;
  name: string;
  kind: string | null;
  year: number;
  status: string;
  visibility: string;
  tint: string | null;
  artVariant: number | null;
  stack: string[];
  repoUrl: string | null;
  liveUrl: string | null;
  privateNotes: string | null;
  content?: unknown;
  isFeatured: boolean;
} | null;

export function ProjectForm({ project }: { project?: Project }) {
  const isEdit = !!project;
  const [saved, setSaved] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();
  const [deleting, startDelete] = useTransition();
  const [autosaving, startAutosave] = useTransition();
  const [dirty, setDirty] = useState(false);
  const [changeRevision, setChangeRevision] = useState(0);
  const [autosaveRetry, setAutosaveRetry] = useState(0);
  const [autosaveError, setAutosaveError] = useState("");
  const [name, setName] = useState(project?.name ?? "");
  const [visibility, setVisibility] = useState(project?.visibility ?? "draft");
  const [content, setContent] = useState((project?.content as JSONContent | null) ?? null);
  const [kind, setKind] = useState(project?.kind ?? "");
  const [year, setYear] = useState(String(project?.year ?? new Date().getFullYear()));
  const formRef = useRef<HTMLFormElement>(null);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRevision = useRef(0);
  const autosaveInFlight = useRef<Promise<{ error?: string } | undefined> | null>(null);
  const manualSaveInFlight = useRef(false);

  function markChanged() {
    latestRevision.current += 1;
    setChangeRevision(latestRevision.current);
    setDirty(true);
  }

  async function handleSubmit(
    _prev: { error?: string },
    formData: FormData,
  ): Promise<{ error?: string }> {
    setDeleteError(undefined);
    setSaved(false);
    if (isEdit) {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
      manualSaveInFlight.current = true;
      const submittedRevision = latestRevision.current;
      try {
        if (autosaveInFlight.current) {
          try { await autosaveInFlight.current; } catch { /* continue with explicit save */ }
        }
        const result = await updateProject(project!.id, formData);
        if (result?.error) return result;
        setAutosaveError("");
        if (latestRevision.current === submittedRevision) {
          setDirty(false);
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
        } else if (visibility === "draft") {
          setAutosaveRetry((retry) => retry + 1);
        }
        return {};
      } finally {
        manualSaveInFlight.current = false;
      }
    } else {
      const result = await createProject(formData);
      if (result?.error) return result;
      return {};
    }
  }

  const [state, action, pending] = useActionState(
    handleSubmit,
    {} as { error?: string },
  );

  const summary = textFromJson(content).slice(0, 180);
  useEffect(() => {
    if (!isEdit || visibility !== "draft" || !dirty) return;
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      if (manualSaveInFlight.current || autosaveInFlight.current) return;
      const form = formRef.current;
      if (!form) return;
      const formData = new FormData(form);
      const revisionAtSave = changeRevision;
      const request = updateProject(project!.id, formData);
      autosaveInFlight.current = request;
      startAutosave(async () => {
        try {
          const result = await request;
          if (result?.error) setAutosaveError(result.error);
          else {
            setAutosaveError("");
            if (revisionAtSave === latestRevision.current) setDirty(false);
            else if (visibility === "draft") setAutosaveRetry((retry) => retry + 1);
          }
        } catch {
          setAutosaveError("Autosave failed. Try saving manually.");
        } finally {
          if (autosaveInFlight.current === request) autosaveInFlight.current = null;
        }
      });
    }, 1200);
    return () => { if (autosaveTimer.current) clearTimeout(autosaveTimer.current); };
  }, [dirty, changeRevision, name, visibility, content, kind, year, isEdit, project, autosaveRetry]);

  return (
    <form
      ref={formRef}
      className="admin-form"
      action={action}
      onChange={(event) => {
        const target = event.target as unknown as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
        if (target.name === "name") setName(target.value);
        if (target.name === "visibility") setVisibility(target.value);
        if (target.name === "kind") setKind(target.value);
        if (target.name === "year") setYear(target.value);
        markChanged();
      }}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "24px",
        maxWidth: "560px",
      }}
    >
      <div
        className="admin-form-grid"
        style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}
      >
        <div style={{ gridColumn: "1 / -1" }}>
          <label htmlFor="name" style={labelStyle}>Name</label>
          <input
            id="name" name="name"
            required
            value={name} onChange={(e) => setName(e.target.value)}
            style={inputStyle}
          />
        </div>
        <div>
          <label htmlFor="kind" style={labelStyle}>Kind</label>
          <input
            id="kind" name="kind"
            value={kind} onChange={(e) => setKind(e.target.value)}
            placeholder="e.g. Web App, Mobile"
            style={inputStyle}
          />
        </div>
        <div>
          <label htmlFor="year" style={labelStyle}>Year</label>
          <input
            id="year" name="year"
            type="number"
            required
            value={year} onChange={(e) => setYear(e.target.value)}
            style={inputStyle}
          />
        </div>
        <div>
          <label htmlFor="status" style={labelStyle}>Status</label>
          <select
            id="status" name="status"
            defaultValue={project?.status ?? "planning"}
            style={selectStyle}
          >
            <option value="planning">Planning</option>
            <option value="in_progress">In Progress</option>
            <option value="done">Done</option>
            <option value="archived">Archived</option>
          </select>
        </div>
        <div>
          <label htmlFor="visibility" style={labelStyle}>Visibility</label>
          <select
            id="visibility" name="visibility"
            value={visibility} onChange={(e) => setVisibility(e.target.value)}
            style={selectStyle}
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="stack" style={labelStyle}>Stack (comma separated)</label>
        <input
          id="stack" name="stack"
          defaultValue={project?.stack?.join(", ") ?? ""}
          placeholder="Laravel, React, Postgres"
          style={inputStyle}
        />
      </div>

      <div>
        <label htmlFor="tint" style={labelStyle}>Tint color</label>
        <select
          id="tint" name="tint"
          defaultValue={
            PROJECT_TINTS.includes(project?.tint ?? "")
              ? project!.tint!
              : PROJECT_TINTS[0]
          }
          style={{ ...selectStyle, maxWidth: "220px" }}
        >
          {PROJECT_TINTS.map((tint) => (
            <option key={tint} value={tint}>
              {tint}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="artVariant" style={labelStyle}>Artwork composition</label>
        <select
          id="artVariant" name="artVariant"
          defaultValue={project?.artVariant ?? ""}
          style={{ ...selectStyle, maxWidth: "220px" }}
        >
          <option value="">Automatic</option>
          {Array.from({ length: 6 }, (_, variant) => (
            <option key={variant} value={variant}>
              Composition {variant + 1}
            </option>
          ))}
        </select>
      </div>

      <div
        className="admin-form-grid"
        style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}
      >
        <div>
          <label htmlFor="repoUrl" style={labelStyle}>Repo URL</label>
          <input
            id="repoUrl" name="repoUrl"
            type="url"
            defaultValue={project?.repoUrl ?? ""}
            style={inputStyle}
          />
        </div>
        <div>
          <label htmlFor="liveUrl" style={labelStyle}>Live URL</label>
          <input
            id="liveUrl" name="liveUrl"
            type="url"
            defaultValue={project?.liveUrl ?? ""}
            style={inputStyle}
          />
        </div>
      </div>

      <div>
        <label id="content-label" style={labelStyle}>Public case study</label>
        <TipTapEditor content={content} onChange={(json) => { setContent(json); markChanged(); }} name="content" />
      </div>

      <DraftPreview title={name} description={summary} content={content} project />
      <EditorialTools title={name} description={summary} content={content} project published={visibility === "published"} hasMetadata={Boolean(kind.trim() && year.trim())} />

      <div>
        <label htmlFor="privateNotes" style={labelStyle}>Private notes</label>
        <textarea
          id="privateNotes" name="privateNotes"
          rows={3}
          defaultValue={project?.privateNotes ?? ""}
          style={{ ...inputStyle, resize: "vertical" }}
        />
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <input
          type="checkbox"
          name="isFeatured"
          id="isFeatured"
          defaultChecked={project?.isFeatured ?? false}
          style={{
            width: "16px",
            height: "16px",
            accentColor: "var(--accent)",
          }}
        />
        <label htmlFor="isFeatured" style={{ ...labelStyle, marginBottom: 0 }}>
          Featured on homepage
        </label>
      </div>

      <div
        className="admin-form-actions"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "16px",
          borderTop: "1px solid var(--line)",
          paddingTop: "24px",
        }}
      >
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
          {pending ? "Saving..." : isEdit ? "Save" : "Create project"}
        </button>
        <FormStatus saved={saved} error={deleteError ?? state?.error} />
        {isEdit && visibility === "draft" && <span role="status" style={{ fontSize: 12, color: autosaveError ? "#a33" : "var(--muted)" }}>{autosaveError || (autosaving ? "Autosaving…" : dirty ? "Unsaved changes" : saved ? "All changes saved" : "Autosave is on")}</span>}
        {isEdit && (
          <button
            className="admin-delete-btn"
            disabled={pending || deleting}
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  "Delete this project and all its tasks? This cannot be undone.",
                )
              ) {
                startDelete(async () => {
                  setDeleteError(undefined);
                  const result = await deleteProject(project!.id);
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

function textFromJson(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const node = value as { text?: unknown; content?: unknown };
  return [typeof node.text === "string" ? node.text : "", ...(Array.isArray(node.content) ? node.content.map(textFromJson) : [])].filter(Boolean).join(" ");
}
