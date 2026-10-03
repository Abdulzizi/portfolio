"use client";

import { useActionState, useTransition, useState } from "react";
import { createTask, deleteTask, toggleTaskStatus } from "@/app/actions/tasks";

const statusLabel: Record<string, string> = { todo: "To do", doing: "Doing", done: "Done" };
const priorityColor: Record<string, string> = { low: "var(--muted)", medium: "var(--accent)", high: "var(--danger)" };

type Task = {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate: Date | null;
  notes: string | null;
};

const inputStyle: React.CSSProperties = {
  padding: "8px 12px",
  fontSize: "13px",
  border: "1px solid var(--line)",
  background: "transparent",
  color: "var(--ink)",
  fontFamily: "inherit",
  outline: "none",
  flex: 1,
};

export function TaskList({ tasks, projectId }: { tasks: Task[]; projectId: string }) {
  const [mutationError, setMutationError] = useState<string>();
  async function handleCreate(_prev: { error?: string }, formData: FormData): Promise<{ error?: string }> {
    setMutationError(undefined);
    return (await createTask(projectId, formData)) ?? {};
  }

  const [state, action, pending] = useActionState(handleCreate, {});
  const [toggling, startToggle] = useTransition();
  const [deleting, startDelete] = useTransition();

  return (
    <div style={{ marginTop: "48px" }}>
      <div
        style={{
          fontFamily: "var(--font-geist-mono), monospace",
          fontSize: "11px",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "var(--muted)",
          marginBottom: "16px",
        }}
      >
        Tasks ({tasks.length})
      </div>

      <form className="admin-task-form" action={action} style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
        <input aria-label="Task title" name="title" required placeholder="New task..." style={inputStyle} />
        <select aria-label="Task priority" name="priority" defaultValue="medium" style={{ ...inputStyle, flex: "none", width: "100px" }}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        <button
          type="submit"
          disabled={pending || toggling || deleting}
          style={{
            padding: "8px 16px",
            fontSize: "11px",
            fontFamily: "var(--font-geist-mono), monospace",
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            background: "var(--ink)",
            color: "var(--paper)",
            border: "none",
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          Add
        </button>
      </form>

      {(mutationError ?? state.error) && <p role="alert" style={{ color: "var(--danger)" }}>{mutationError ?? state.error}</p>}

      {tasks.length === 0 ? (
        <div style={{ padding: "20px", border: "1px solid var(--line)", textAlign: "center", fontFamily: "var(--font-geist-mono), monospace", fontSize: "12px", color: "var(--muted)" }}>
          No tasks yet
        </div>
      ) : (
        <div style={{ border: "1px solid var(--line)" }}>
          {tasks.map((t) => (
            <div
              className="admin-task-row"
              key={t.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                padding: "12px 16px",
                borderBottom: "1px solid var(--line)",
                textDecoration: t.status === "done" ? "line-through" : "none",
                opacity: t.status === "done" ? 0.5 : 1,
              }}
            >
              <button
                className="admin-task-toggle"
                type="button"
                aria-label={`Mark ${t.title} as ${
                  t.status === "done"
                    ? "to do"
                    : t.status === "todo"
                      ? "in progress"
                      : "done"
                }`}
                onClick={() => startToggle(async () => { setMutationError(undefined); const result = await toggleTaskStatus(t.id, projectId); if (result?.error) setMutationError(result.error); })}
                disabled={pending || toggling || deleting}
                style={{
                  width: "18px",
                  height: "18px",
                  border: "1.5px solid var(--line)",
                  background: t.status === "done" ? "var(--accent)" : "transparent",
                  cursor: "pointer",
                  flexShrink: 0,
                  opacity: toggling ? 0.5 : undefined,
                }}
              />
              <span style={{ flex: 1, fontSize: "14px" }}>{t.title}</span>
              <span
                style={{
                  fontFamily: "var(--font-geist-mono), monospace",
                  fontSize: "10px",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: "var(--muted)",
                }}
              >
                {statusLabel[t.status]}
              </span>
              <span
                style={{
                  fontFamily: "var(--font-geist-mono), monospace",
                  fontSize: "10px",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: priorityColor[t.priority],
                }}
              >
                {t.priority}
              </span>
              <button
                className="admin-task-delete"
                type="button"
                aria-label={`Delete ${t.title}`}
                onClick={() => {
                  if (window.confirm("Delete this task?")) {
                    startDelete(async () => { setMutationError(undefined); const result = await deleteTask(t.id, projectId); if (result?.error) setMutationError(result.error); });
                  }
                }}
                disabled={pending || toggling || deleting}
                style={{
                  padding: "4px 8px",
                  fontSize: "10px",
                  fontFamily: "var(--font-geist-mono), monospace",
                  background: "transparent",
                  color: "var(--muted)",
                  border: "1px solid var(--line)",
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
