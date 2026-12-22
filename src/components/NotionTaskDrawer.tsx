import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../store";
import { useToast } from "../ToastContext";
import { SIZES, CATEGORIES, SIZE_SCORE, SIZE_CO2 } from "../constants";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import { getSectionForCategory } from "../scene/cityGrid";
import { formatTime, getActiveCity, getWorkspace } from "../utils";
import type { BuildCategory, BuiltTask, Size, SubtaskItem, TodoItem, TodoPriority, TodoStatus } from "../types";

export type NotionDrawerTarget =
  | { kind: "todo"; id: string }
  | { kind: "built"; id: string };

interface Props {
  target: NotionDrawerTarget;
  onChangeTarget?: (next: NotionDrawerTarget) => void;
  onClose: () => void;
  onCustomizeBuilding?: (item: { kind: "todo"; item: TodoItem } | { kind: "built"; item: BuiltTask }) => void;
  onOpenInCity?: (builtId: string) => void;
}

export default function NotionTaskDrawer({
  target,
  onChangeTarget,
  onClose,
  onCustomizeBuilding,
  onOpenInCity,
}: Props) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const navigate = useNavigate();

  const todo = target.kind === "todo" ? state.todos.find((t) => t.id === target.id) || null : null;
  const built = target.kind === "built" ? state.built.find((b) => b.id === target.id) || null : null;
  const item = todo || built;
  const linkedNotionPage = built?.notionId
    ? state.notionPages.find((p) => p.id === built.notionId) || null
    : null;

  const [titleDraft, setTitleDraft] = useState(item?.text || "");
  const [notesDraft, setNotesDraft] = useState(item?.notes || "");
  const [newSubtask, setNewSubtask] = useState("");
  const [newTag, setNewTag] = useState("");

  useEffect(() => {
    setTitleDraft(item?.text || "");
    setNotesDraft(item?.notes || "");
  }, [target.kind, target.id, item?.text, item?.notes]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!item) return null;

  const ws = getWorkspace(state.workspace);
  const activeCity = getActiveCity(state);
  const category = item.category || "office";
  const section = getSectionForCategory(category);
  const subtasks = item.subtasks || [];
  const tags = item.tags || [];
  const doneSubs = subtasks.filter((s) => s.done).length;
  const timestamp = todo ? todo.createdAt : built!.t;

  function patchItem(patch: {
    text?: string;
    notes?: string;
    dueDate?: string;
    tags?: string[];
    subtasks?: SubtaskItem[];
    priority?: TodoPriority;
    size?: Size;
    category?: BuildCategory;
    status?: TodoStatus;
  }) {
    if (todo) {
      if (patch.status === "done") {
        dispatch({ type: "COMPLETE_TODO", id: todo.id });
        toast(`Completed "${todo.text}" & built landmark!`, "ok");
        onClose();
        return;
      }
      dispatch({ type: "UPDATE_TODO", id: todo.id, patch });
    } else if (built) {
      const { status: _ignored, ...builtPatch } = patch;
      dispatch({ type: "UPDATE_TASK", id: built.id, patch: builtPatch });
    }
  }

  function commitTitle() {
    const clean = titleDraft.trim();
    if (!clean) {
      setTitleDraft(item!.text);
      return;
    }
    if (clean !== item!.text) {
      patchItem({ text: clean });
    }
  }

  function commitNotes() {
    if ((notesDraft || "") !== (item!.notes || "")) {
      patchItem({ notes: notesDraft });
    }
  }

  function handleAddSubtask(e: React.FormEvent) {
    e.preventDefault();
    const clean = newSubtask.trim();
    if (!clean) return;
    const next: SubtaskItem[] = [
      ...subtasks,
      { id: "sub_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text: clean, done: false },
    ];
    patchItem({ subtasks: next });
    setNewSubtask("");
  }

  function toggleSubtask(subId: string) {
    const next = subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s));
    patchItem({ subtasks: next });
  }

  function deleteSubtask(subId: string) {
    patchItem({ subtasks: subtasks.filter((s) => s.id !== subId) });
  }

  function handleAddTag(e: React.FormEvent) {
    e.preventDefault();
    const clean = newTag.trim().replace(/^#/, "").slice(0, 20);
    if (!clean) return;
    if (!tags.includes(clean)) {
      patchItem({ tags: [...tags, clean] });
    }
    setNewTag("");
  }

  function removeTag(tag: string) {
    patchItem({ tags: tags.filter((t) => t !== tag) });
  }

  function handleCompleteTodo() {
    if (!todo) return;
    dispatch({ type: "COMPLETE_TODO", id: todo.id });
    toast(`Completed "${todo.text}" & built ${CATEGORY_INFO[category].label}!`, "ok");
    onClose();
  }

  function handleDelete() {
    if (todo) {
      dispatch({ type: "DELETE_TODO", id: todo.id });
      toast("Task deleted", "warn");
    } else if (built) {
      dispatch({ type: "REMOVE_TASK", id: built.id });
      toast("Landmark removed", "warn");
    }
    onClose();
  }

  return (
    <div className="np-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="np-drawer" aria-label="Task page">
        {/* Top Notion Breadcrumb & Action Bar */}
        <header className="np-topbar">
          <div className="np-breadcrumbs">
            <span>{activeCity?.name || ws?.city || "Taskopia"}</span>
            <span>/</span>
            <span>{section.label}</span>
            <span>/</span>
            <span className="np-crumb-cur" dir="auto">{titleDraft || "Untitled"}</span>
          </div>

          <div className="np-top-actions">
            {todo && (
              <button type="button" className="build-btn" style={{ height: 32, padding: "0 12px", fontSize: 12 }} onClick={handleCompleteTodo}>
                Complete & Build
              </button>
            )}
            {linkedNotionPage && (
              <button
                type="button"
                className="ghost"
                style={{ height: 32, padding: "0 10px", fontSize: 12 }}
                onClick={() => {
                  onClose();
                  navigate(`/notion/${linkedNotionPage.id}`);
                }}
              >
                Open Notion Page
              </button>
            )}
            {built && onOpenInCity && (
              <button type="button" className="ghost" style={{ height: 32, padding: "0 10px", fontSize: 12 }} onClick={() => onOpenInCity(built.id)}>
                View in 3D
              </button>
            )}
            {onCustomizeBuilding && (
              <button
                type="button"
                className="ghost"
                style={{ height: 32, padding: "0 10px", fontSize: 12 }}
                onClick={() =>
                  todo
                    ? onCustomizeBuilding({ kind: "todo", item: todo })
                    : onCustomizeBuilding({ kind: "built", item: built! })
                }
              >
                Style 3D
              </button>
            )}
            <button type="button" className="icon-btn-sm" onClick={handleDelete} title="Delete task">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="14" height="14">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
              </svg>
            </button>
            <button type="button" className="icon-btn-sm" onClick={onClose} title="Close (Esc)">
              ×
            </button>
          </div>
        </header>

        <div className="np-body">
          {/* Icon + Editable Notion Title */}
          <div className="np-title-block">
            <span className="np-page-icon">{CATEGORY_INFO[category]?.icon}</span>
            <input
              className="np-title-input"
              dir="auto"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  (e.target as HTMLInputElement).blur();
                }
              }}
              placeholder="Untitled task"
              maxLength={100}
            />
          </div>

          {/* Notion Properties Grid */}
          <div className="np-props">
            <div className="np-prop-row">
              <span className="np-prop-key">Status</span>
              <div className="np-prop-val">
                {todo ? (
                  <select
                    className="np-prop-select"
                    value={todo.status}
                    onChange={(e) => patchItem({ status: e.target.value as TodoStatus })}
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Built in City</option>
                  </select>
                ) : (
                  <span className="np-status-done">Built in City · +{SIZE_SCORE[item.size]} pts · +{SIZE_CO2[item.size]}g CO₂</span>
                )}
              </div>
            </div>

            <div className="np-prop-row">
              <span className="np-prop-key">Priority</span>
              <div className="np-prop-val">
                <select
                  className="np-prop-select"
                  value={item.priority || "medium"}
                  onChange={(e) => patchItem({ priority: e.target.value as TodoPriority })}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>

            <div className="np-prop-row">
              <span className="np-prop-key">District</span>
              <div className="np-prop-val">
                <select
                  className="np-prop-select"
                  value={category}
                  onChange={(e) => patchItem({ category: e.target.value as BuildCategory })}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_INFO[c].icon} {CATEGORY_INFO[c].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="np-prop-row">
              <span className="np-prop-key">Size</span>
              <div className="np-prop-val">
                <select
                  className="np-prop-select"
                  value={item.size}
                  onChange={(e) => patchItem({ size: e.target.value as Size })}
                >
                  {SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s} (+{SIZE_SCORE[s]} pts)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="np-prop-row">
              <span className="np-prop-key">Due Date</span>
              <div className="np-prop-val np-date-wrap">
                <input
                  type="date"
                  className="np-prop-date"
                  value={item.dueDate || ""}
                  onChange={(e) => patchItem({ dueDate: e.target.value })}
                />
                {item.dueDate && (
                  <button
                    type="button"
                    className="np-clear-btn"
                    onClick={() => patchItem({ dueDate: "" })}
                    title="Clear date"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            <div className="np-prop-row">
              <span className="np-prop-key">Tags</span>
              <div className="np-prop-val np-tags-wrap">
                {tags.map((tag) => (
                  <span key={tag} className="np-tag">
                    {tag}
                    <button type="button" onClick={() => removeTag(tag)} aria-label={`Remove ${tag}`}>×</button>
                  </span>
                ))}
                <form className="np-tag-form" onSubmit={handleAddTag}>
                  <input
                    className="np-tag-input"
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    placeholder="+ Add tag"
                    maxLength={20}
                  />
                </form>
              </div>
            </div>

            <div className="np-prop-row">
              <span className="np-prop-key">{built ? "Built" : "Created"}</span>
              <div className="np-prop-val np-prop-muted">
                {new Date(timestamp).toLocaleString()} ({formatTime(timestamp)})
              </div>
            </div>
          </div>

          <div className="np-divider" />

          {/* Notion Subtasks Checklist */}
          <section className="np-section">
            <div className="np-section-head">
              <h4>Checklist</h4>
              {subtasks.length > 0 && (
                <span className="badge">{doneSubs}/{subtasks.length}</span>
              )}
            </div>

            <div className="np-subtasks">
              {subtasks.map((sub) => (
                <div key={sub.id} className={`np-subtask-row${sub.done ? " done" : ""}`}>
                  <button
                    type="button"
                    className={`np-check${sub.done ? " checked" : ""}`}
                    onClick={() => toggleSubtask(sub.id)}
                    aria-label={sub.done ? "Mark undone" : "Mark done"}
                  >
                    {sub.done && "✓"}
                  </button>
                  <span className="np-subtask-text">{sub.text}</span>
                  <button type="button" className="np-sub-del" onClick={() => deleteSubtask(sub.id)} title="Remove">
                    ×
                  </button>
                </div>
              ))}
              <form className="np-subtask-add" onSubmit={handleAddSubtask}>
                <span className="np-check ghost-box" />
                <input
                  className="np-subtask-input"
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  placeholder="Add a to-do item and press Enter..."
                  maxLength={120}
                />
              </form>
            </div>
          </section>

          <div className="np-divider" />

          {/* Notion Page Notes */}
          <section className="np-section">
            <div className="np-section-head">
              <h4>Notes</h4>
            </div>
            <textarea
              className="np-notes-area"
              dir="auto"
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              onBlur={commitNotes}
              placeholder="Write task details, links, meeting notes, or context..."
              rows={6}
              maxLength={2000}
            />
          </section>
        </div>

        {/* Keep onChangeTarget referenced cleanly if unused */}
        {onChangeTarget && null}
      </aside>
    </div>
  );
}
