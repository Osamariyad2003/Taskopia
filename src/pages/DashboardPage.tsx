import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useStore } from "../store";
import { useToast } from "../ToastContext";
import { getWorkspace, getActiveCity } from "../utils";
import { SIZES, CATEGORIES } from "../constants";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import BuildingCustomizer from "../components/BuildingCustomizer";
import NotionTaskDrawer, { type NotionDrawerTarget } from "../components/NotionTaskDrawer";
import type { BuildCategory, BuildingCustom, BuiltTask, Size, TodoItem, TodoPriority } from "../types";

const BuildingPreview3D = lazy(() => import("../components/BuildingPreview3D"));

function DeferredBuildingPreview(props: {
  category: BuildCategory;
  size: Size;
  custom?: BuildingCustom;
  seed?: number;
  height: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let timer = 0;
    const deferLoad = () => {
      timer = window.setTimeout(() => setShouldLoad(true), 350);
    };

    if (typeof IntersectionObserver === "undefined") {
      deferLoad();
      return () => window.clearTimeout(timer);
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        deferLoad();
      }
    }, { rootMargin: "100px" });
    observer.observe(host);

    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div ref={hostRef} style={{ height: props.height }}>
      {shouldLoad ? (
        <Suspense fallback={<div role="status" style={{ height: props.height, display: "grid", placeItems: "center" }}>Loading 3D preview...</div>}>
          <BuildingPreview3D {...props} />
        </Suspense>
      ) : (
        <div role="status" style={{ height: props.height, display: "grid", placeItems: "center" }}>Loading 3D preview...</div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const navigate = useNavigate();

  const ws = getWorkspace(state.workspace);
  const activeCity = getActiveCity(state);

  const [quickText, setQuickText] = useState("");
  const [quickSize, setQuickSize] = useState<Size>("medium");
  const [quickCategory, setQuickCategory] = useState<BuildCategory>("office");
  const [quickPriority, setQuickPriority] = useState<TodoPriority>("medium");
  const [quickCustom, setQuickCustom] = useState<BuildingCustom | undefined>(undefined);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [editingBuilt, setEditingBuilt] = useState<BuiltTask | null>(null);
  const [showQuickOptions, setShowQuickOptions] = useState(false);
  const [openTask, setOpenTask] = useState<NotionDrawerTarget | null>(null);
  const [editingTodo, setEditingTodo] = useState<TodoItem | null>(null);

  const isSimpleFirstRun = state.built.length === 0;

  const openTodos = useMemo(
    () => state.todos.filter((t) => t.status !== "done").slice(0, 6),
    [state.todos],
  );
  const recentBuilt = useMemo(() => state.built.slice(-5).reverse(), [state.built]);
  const showcaseTask = recentBuilt[0] || null;

  function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!quickText.trim()) return;
    dispatch({
      type: "ADD_TODO",
      text: quickText.trim(),
      size: quickSize,
      category: quickCategory,
      priority: quickPriority,
      custom: quickCustom,
    });
    toast("Added to your task queue", "ok");
    setQuickText("");
    setQuickCustom(undefined);
  }

  return (
    <div className="dash-overview">
      {/* Header */}
      <header className="do-header">
        <div>
          <div className="do-breadcrumbs">
            <span>{activeCity?.name || ws?.city || "Taskopia"}</span>
            <span>/</span>
            <span className="current">{isSimpleFirstRun ? "Start" : "Dashboard"}</span>
          </div>
          <h1>{isSimpleFirstRun ? "Start with your first task" : `Welcome back, ${ws?.role || "Builder"}`}</h1>
          <p className="do-sub">
            {isSimpleFirstRun ? (
              "Add a task below and check it off — or build a landmark right away."
            ) : (
              `${state.built.length} landmark${state.built.length === 1 ? "" : "s"} in your city`
            )}
          </p>
        </div>

        <div className="do-header-actions">
          <Link to="/city" className="build-btn" style={{ textDecoration: "none" }}>
            Open 3D City →
          </Link>
        </div>
      </header>

      {/* Main Content 2-Column Grid */}
      <section className="do-main-grid">
        <div className="do-col">
          {/* Quick Task & Building Composer */}
          <form className="do-card glass" onSubmit={handleQuickSubmit}>
            <div className="do-card-head">
              <h3>{isSimpleFirstRun ? "Add Your First Task" : "Quick Capture"}</h3>
            </div>

            <div className="do-composer-row">
              <input
                className="input do-composer-input"
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder="What do you want to get done?"
              />
              {showQuickOptions && (
                <>
                  <select className="select do-composer-select" value={quickSize} onChange={(e) => setQuickSize(e.target.value as Size)}>
                    {SIZES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <select
                    className="select do-composer-select"
                    value={quickPriority}
                    onChange={(e) => setQuickPriority(e.target.value as TodoPriority)}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </>
              )}
              {!showQuickOptions && (
                <button type="submit" className="build-btn" style={{ height: 42, flexShrink: 0 }}>
                  Add Task
                </button>
              )}
            </div>

            <div className="do-options-bar">
              <button
                type="button"
                className="do-options-toggle"
                onClick={() => setShowQuickOptions((v) => !v)}
              >
                {showQuickOptions ? "Hide options" : `More options · ${CATEGORY_INFO[quickCategory].label} · ${quickSize}`}
              </button>
            </div>

            {showQuickOptions && (
              <div className="do-composer-foot">
                <div className="category-picker" style={{ flex: 1 }}>
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`category-chip${quickCategory === cat ? " active" : ""}`}
                      onClick={() => setQuickCategory(cat)}
                    >
                      <span className="category-icon">{CATEGORY_INFO[cat].icon}</span>
                      <span className="category-label">{CATEGORY_INFO[cat].label}</span>
                    </button>
                  ))}
                </div>
                <div className="do-composer-btns">
                  <button
                    type="button"
                    className={`ghost${quickCustom ? " has-custom" : ""}`}
                    style={{ height: 40 }}
                    onClick={() => setShowCustomizer(true)}
                  >
                    {quickCustom ? "Customized ✓" : "Customize 3D"}
                  </button>
                  <button type="submit" className="build-btn" style={{ height: 40 }}>
                    Add Task
                  </button>
                </div>
              </div>
            )}
          </form>

          {/* Planned Tasks Queue */}
          <div className="do-card glass">
            <div className="do-card-head">
              <h3>Up Next — Action Queue</h3>
              <Link to="/tasks" className="do-link">View all board →</Link>
            </div>

            {openTodos.length === 0 ? (
              <div className="do-empty">
                No pending tasks. Add one above or switch to <Link to="/tasks" className="do-link">Tasks & Board</Link>.
              </div>
            ) : (
              <div className="do-todo-list">
                {openTodos.map((t) => (
                  <div
                    key={t.id}
                    className="do-todo-row clickable"
                    onClick={() => setOpenTask({ kind: "todo", id: t.id })}
                  >
                    <button
                      type="button"
                      className="do-check-btn"
                      title="Complete & Build in City"
                      onClick={(e) => {
                        e.stopPropagation();
                        dispatch({ type: "COMPLETE_TODO", id: t.id });
                        toast(`Completed "${t.text}" & built ${CATEGORY_INFO[t.category].label}!`, "ok");
                      }}
                    >
                      <span className="do-check-box" />
                    </button>
                    <div className="do-todo-main">
                      <span className="do-todo-title">{t.text}</span>
                      <span className="do-todo-meta">
                        {CATEGORY_INFO[t.category]?.icon} {CATEGORY_INFO[t.category]?.label} · {t.size}
                        {t.dueDate && ` · 📅 ${t.dueDate}`}
                        {t.custom?.primaryColor && (
                          <i className="do-color-dot" style={{ background: t.custom.primaryColor }} />
                        )}
                      </span>
                    </div>
                    <span className={`prio-badge ${t.priority}`}>{t.priority}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        <div className="do-col">
          {/* Featured 3D Building Showcase */}
          <div className="do-card glass">
            <div className="do-card-head">
              <h3>{showcaseTask ? `Latest: ${showcaseTask.text}` : "Your Next Landmark"}</h3>
              <Link to="/city" className="do-link">Full 3D Map →</Link>
            </div>

            <DeferredBuildingPreview
              category={showcaseTask?.category || quickCategory}
              size={showcaseTask?.size || quickSize}
              custom={showcaseTask?.custom || quickCustom}
              seed={showcaseTask?.seed || 42}
              height={220}
            />

            <div className="do-showcase-foot">
              <span className="do-showcase-sub">
                {showcaseTask
                  ? `${CATEGORY_INFO[showcaseTask.category || "office"]?.label} · ${showcaseTask.size}`
                  : "Complete a task to raise this building"}
              </span>
              {showcaseTask ? (
                <button
                  type="button"
                  className="ghost"
                  style={{ height: 34, fontSize: 12 }}
                  onClick={() => setEditingBuilt(showcaseTask)}
                >
                  Edit Style
                </button>
              ) : (
                <button
                  type="button"
                  className="ghost"
                  style={{ height: 34, fontSize: 12 }}
                  onClick={() => setShowCustomizer(true)}
                >
                  Customize
                </button>
              )}
            </div>
          </div>

        </div>
      </section>

      {showCustomizer && (
        <BuildingCustomizer
          title="Design Planned Building"
          submitLabel="Save Design to Form"
          initialText={quickText}
          initialSize={quickSize}
          initialCategory={quickCategory}
          initialCustom={quickCustom}
          onClose={() => setShowCustomizer(false)}
          onApply={(res) => {
            setQuickText(res.text);
            setQuickSize(res.size);
            setQuickCategory(res.category);
            setQuickCustom(res.custom);
            setShowCustomizer(false);
          }}
        />
      )}

      {editingBuilt && (
        <BuildingCustomizer
          title={`Customize: ${editingBuilt.text}`}
          submitLabel="Save Building Changes"
          initialText={editingBuilt.text}
          initialSize={editingBuilt.size}
          initialCategory={editingBuilt.category || "office"}
          initialCustom={editingBuilt.custom}
          seed={editingBuilt.seed}
          onClose={() => setEditingBuilt(null)}
          onApply={(res) => {
            dispatch({
              type: "UPDATE_TASK",
              id: editingBuilt.id,
              patch: { text: res.text, size: res.size, category: res.category, custom: res.custom },
            });
            toast("Building updated in 3D city", "ok");
            setEditingBuilt(null);
          }}
        />
      )}

      {editingTodo && (
        <BuildingCustomizer
          title={`Design Building: ${editingTodo.text}`}
          submitLabel="Save Planned Design"
          initialText={editingTodo.text}
          initialSize={editingTodo.size}
          initialCategory={editingTodo.category}
          initialCustom={editingTodo.custom}
          onClose={() => setEditingTodo(null)}
          onApply={(res) => {
            dispatch({
              type: "UPDATE_TODO",
              id: editingTodo.id,
              patch: { text: res.text, size: res.size, category: res.category, custom: res.custom },
            });
            toast("Planned task building updated", "ok");
            setEditingTodo(null);
          }}
        />
      )}

      {openTask && (
        <NotionTaskDrawer
          target={openTask}
          onClose={() => setOpenTask(null)}
          onCustomizeBuilding={(res) => {
            setOpenTask(null);
            if (res.kind === "todo") setEditingTodo(res.item);
            else setEditingBuilt(res.item);
          }}
          onOpenInCity={(builtId) => {
            setOpenTask(null);
            navigate(`/city?select=${builtId}`);
          }}
        />
      )}
    </div>
  );
}
