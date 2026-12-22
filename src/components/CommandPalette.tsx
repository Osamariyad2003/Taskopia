import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../store";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import type { BuildingBlueprint } from "../types";

interface Props {
  open: boolean;
  onClose: () => void;
  onOpenCustomizer: (blueprint?: BuildingBlueprint) => void;
}

export default function CommandPalette({ open, onClose, onOpenCustomizer }: Props) {
  if (!open) return null;
  return <CommandPaletteModal onClose={onClose} onOpenCustomizer={onOpenCustomizer} />;
}

function CommandPaletteModal({
  onClose,
  onOpenCustomizer,
}: {
  onClose: () => void;
  onOpenCustomizer: (blueprint?: BuildingBlueprint) => void;
}) {
  const { state, dispatch } = useStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    const pages = [
      { id: "p-dash", label: "Dashboard", sub: "Overview, daily goals & quick actions", kind: "Page", action: () => navigate("/") },
      { id: "p-city", label: "3D City World", sub: "Explore and place landmarks in 3D", kind: "Page", action: () => navigate("/city") },
      { id: "p-social", label: "City Social", sub: "Discover, visit and follow other cities", kind: "Page", action: () => navigate("/social") },
      { id: "p-tasks", label: "Tasks & Board", sub: "Notion-style table & kanban planner", kind: "Page", action: () => navigate("/tasks") },
      { id: "p-focus", label: "Deep Focus", sub: "Timed focus sessions", kind: "Page", action: () => navigate("/focus") },
      { id: "p-analytics", label: "Analytics", sub: "Streaks, trends & city stats", kind: "Page", action: () => navigate("/analytics") },
      { id: "p-settings", label: "Settings", sub: "Workspace, theme & backups", kind: "Page", action: () => navigate("/settings") },
    ];

    const actions = [
      { id: "a-build", label: "Customize & Build Landmark", sub: "Open 3D Building Studio", kind: "Action", action: () => onOpenCustomizer() },
      {
        id: "a-night",
        label: state.settings.night ? "Switch to Day Mode" : "Switch to Night Mode",
        sub: "Toggle 3D city lighting",
        kind: "Action",
        action: () => dispatch({ type: "SET_SETTING", key: "night", value: !state.settings.night }),
      },
    ];

    const bps = state.blueprints.map((bp) => ({
      id: `bp-${bp.id}`,
      label: `${CATEGORY_INFO[bp.category]?.icon || "🏢"} ${bp.name}`,
      sub: `${bp.size} ${CATEGORY_INFO[bp.category]?.label || bp.category} blueprint`,
      kind: "Blueprint",
      action: () => onOpenCustomizer(bp),
    }));

    const todos = state.todos
      .filter((t) => t.status !== "done")
      .slice(0, 8)
      .map((t) => ({
        id: `td-${t.id}`,
        label: t.text,
        sub: `Planned · ${t.status === "in_progress" ? "In Progress" : "To Do"}`,
        kind: "Task",
        action: () => navigate("/tasks"),
      }));

    const landmarks = state.built.slice(-10).reverse().map((b) => ({
      id: `lm-${b.id}`,
      label: `${CATEGORY_INFO[b.category || "office"]?.icon || "🏢"} ${b.text}`,
      sub: `Built ${b.size} ${CATEGORY_INFO[b.category || "office"]?.label || "building"}`,
      kind: "Landmark",
      action: () => navigate("/city"),
    }));

    const notionPages = state.notionPages.map((p) => ({
      id: `np-${p.id}`,
      label: `${p.icon && p.iconType !== "image" ? p.icon + " " : ""}${p.title || "Untitled"}`,
      sub: `Notion page · ${p.blocks.length} block${p.blocks.length === 1 ? "" : "s"}`,
      kind: "Notion",
      action: () => navigate(`/notion/${p.id}`),
    }));

    const all = [...pages, ...notionPages, ...actions, ...bps, ...todos, ...landmarks];
    if (!q) return all.slice(0, 12);
    return all.filter((item) => item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q) || item.kind.toLowerCase().includes(q)).slice(0, 14);
  }, [query, navigate, onOpenCustomizer, dispatch, state.settings.night, state.blueprints, state.todos, state.built, state.notionPages]);

  return (
    <div className="modal-backdrop cmdk-backdrop" onClick={onClose}>
      <div className="cmdk-card" onClick={(e) => e.stopPropagation()}>
        <div className="cmdk-input-wrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="17" height="17">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            className="cmdk-input"
            placeholder="Search pages, tasks, blueprints, or actions..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "Enter" && results[0]) {
                results[0].action();
                onClose();
              }
            }}
          />
          <kbd className="cmdk-kbd">ESC</kbd>
        </div>

        <div className="cmdk-list">
          {results.length === 0 && (
            <div className="cmdk-empty">No matching items found.</div>
          )}
          {results.map((item) => (
            <button
              key={item.id}
              className="cmdk-item"
              onClick={() => {
                item.action();
                onClose();
              }}
            >
              <div className="cmdk-item-main">
                <span className="cmdk-item-label">{item.label}</span>
                <span className="cmdk-item-sub">{item.sub}</span>
              </div>
              <span className="cmdk-item-kind">{item.kind}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
