import { useState, useMemo } from "react";
import { useStore } from "../store";
import { getWorkspace, formatTime } from "../utils";
import { SIZE_SCORE } from "../constants";
import { panCameraTo } from "../scene/WorldScene";
import { useToast } from "../ToastContext";
import type { SceneAPI } from "../scene/WorldScene";
import type { BuiltTask } from "../types";
import { CATEGORY_INFO } from "../scene/cityBuilders";

interface Props {
  sceneApi: React.MutableRefObject<SceneAPI | null>;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onCustomize?: (task: BuiltTask) => void;
  onRelocate?: (task: BuiltTask) => void;
}

export default function RecentTasks({ sceneApi, selectedId, onSelect, onCustomize, onRelocate }: Props) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [internalSelected, setInternalSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const activeId = selectedId !== undefined ? selectedId : internalSelected;
  const setSelected = (id: string | null) => {
    if (onSelect) onSelect(id);
    else setInternalSelected(id);
  };

  const ws = getWorkspace(state.workspace);
  const items = useMemo(() => {
    const ordered = [...state.built].reverse();
    if (!query.trim()) return ordered;
    const q = query.trim().toLowerCase();
    return ordered.filter(
      (b) => b.text.toLowerCase().includes(q) || (b.notes || "").toLowerCase().includes(q),
    );
  }, [state.built, query]);

  const sel = activeId ? state.built.find((b) => b.id === activeId) : null;

  function handleClick(b: BuiltTask) {
    setSelected(b.id === activeId ? null : b.id);
    if (sceneApi.current) {
      panCameraTo(sceneApi.current, b.x, b.z, state.settings.reducedMotion);
    }
  }

  function handleRemove(id: string) {
    dispatch({ type: "REMOVE_TASK", id });
    setSelected(null);
    toast("Landmark removed", "warn");
  }

  const chipClass = (s: string) => s === "small" ? "s" : s === "medium" ? "m" : s === "large" ? "l" : "e";

  return (
    <>
      <div className="recent">
        <header>
          <h3>Buildings & Tasks</h3>
          <span className="badge">{state.taskCount} total</span>
        </header>
        {state.built.length > 4 && (
          <input
            className="input recent-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter buildings..."
          />
        )}
        <div className="list">
          {items.length === 0 && (
            <p className="empty">
              {state.built.length === 0
                ? "No buildings yet. Build your first task!"
                : "No buildings match your filter."}
            </p>
          )}
          {items.map((b) => (
            <div
              key={b.id}
              className={`task-item${b.id === activeId ? " active" : ""}`}
              onClick={() => handleClick(b)}
            >
              <div className="task-item-main">
                <strong>
                  {CATEGORY_INFO[b.category || "office"]?.icon} {b.text}
                </strong>
                <span className="task-item-sub">
                  <span>+{SIZE_SCORE[b.size]} pts · {formatTime(b.t)}</span>
                  {b.notes && <em className="ti-note-flag" title={b.notes}>Notes</em>}
                  {b.custom?.primaryColor && (
                    <i className="do-color-dot" style={{ background: b.custom.primaryColor }} />
                  )}
                </span>
              </div>
              <div className="task-item-right">
                {onRelocate && (
                  <button
                    type="button"
                    className="ti-relocate-btn"
                    title="Relocate this building to another plot"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRelocate(b);
                    }}
                  >
                    📍
                  </button>
                )}
                <span className={`chip ${chipClass(b.size)}`}>{b.size}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {sel && ws && !onSelect && (
        <div className="detail-panel glass">
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{sel.text}</h3>
          <div className="obj-name">
            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--accent)" }}>
              {ws.objects[sel.size]}
            </span>
            <span className={`chip ${chipClass(sel.size)}`}>{sel.size}</span>
          </div>
          <div className="meta">
            <div className="cell">
              <span className="k">Built</span>
              <span className="v">{new Date(sel.t).toLocaleString()}</span>
            </div>
            <div className="cell">
              <span className="k">Source</span>
              <span className="v">{sel.source}</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {onCustomize && (
              <button className="build-btn" style={{ height: 38 }} onClick={() => onCustomize(sel)}>
                Customize
              </button>
            )}
            <button
              className="ghost"
              onClick={() => {
                if (sceneApi.current) panCameraTo(sceneApi.current, sel.x, sel.z, state.settings.reducedMotion);
              }}
            >
              Focus
            </button>
            <button className="ghost danger" onClick={() => handleRemove(sel.id)}>
              Remove
            </button>
          </div>
        </div>
      )}
    </>
  );
}
