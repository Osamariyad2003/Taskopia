import { useState, useMemo, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useStore, useBuildTask } from "../store";
import { useToast } from "../ToastContext";
import { usePhoneView } from "../PhoneViewContext";
import { getWorkspace, formatTime } from "../utils";
import { SIZE_SCORE, SIZES, CATEGORIES } from "../constants";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import BuildingCustomizer from "../components/BuildingCustomizer";
import NotionTaskDrawer, { type NotionDrawerTarget } from "../components/NotionTaskDrawer";
import type { BuildCategory, BuildingCustom, BuiltTask, Size, TodoItem, TodoPriority, TodoStatus } from "../types";

type SortKey = "time" | "name" | "size" | "source";
type SortDir = "asc" | "desc";
type FilterSize = "all" | Size;
type FilterCategory = "all" | BuildCategory;
type ViewMode = "board" | "table";

const SIZE_ORDER: Record<Size, number> = { small: 0, medium: 1, large: 2, epic: 3 };
const PAGE_SIZE = 50;

function pageSlice<T>(items: T[], page: number): T[] {
  const lastPage = Math.max(0, Math.ceil(items.length / PAGE_SIZE) - 1);
  const safePage = Math.min(Math.max(page, 0), lastPage);
  return items.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
}

function PaginationControls({
  total,
  page,
  label,
  onPageChange,
}: {
  total: number;
  page: number;
  label: string;
  onPageChange: (page: number) => void;
}) {
  const pageCount = Math.ceil(total / PAGE_SIZE);
  if (pageCount <= 1) return null;

  const currentPage = Math.min(Math.max(page, 0), pageCount - 1);
  const firstItem = currentPage * PAGE_SIZE + 1;
  const lastItem = Math.min((currentPage + 1) * PAGE_SIZE, total);

  return (
    <nav className="tasks-pagination" aria-label={`${label} pagination`}>
      <span aria-live="polite">Showing {firstItem}–{lastItem} of {total}</span>
      <button type="button" className="ghost" disabled={currentPage === 0} onClick={() => onPageChange(currentPage - 1)}>
        Previous
      </button>
      <span>Page {currentPage + 1} of {pageCount}</span>
      <button type="button" className="ghost" disabled={currentPage === pageCount - 1} onClick={() => onPageChange(currentPage + 1)}>
        Next
      </button>
    </nav>
  );
}

export default function TasksPage() {
  const { state, dispatch } = useStore();
  const buildTask = useBuildTask();
  const toast = useToast();
  const { isPhoneView } = usePhoneView();
  const ws = getWorkspace(state.workspace);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialCat = (searchParams.get("category") as FilterCategory) || "all";
  const [viewMode, setViewMode] = useState<ViewMode>("board");
  const [mobileTab, setMobileTab] = useState<"todo" | "in_progress" | "done" | "all">("todo");
  const [filterSize, setFilterSize] = useState<FilterSize>("all");
  const [filterCategory, setFilterCategory] = useState<FilterCategory>(initialCat);
  const [sortKey, setSortKey] = useState<SortKey>("time");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [todoPage, setTodoPage] = useState(0);
  const [progressPage, setProgressPage] = useState(0);
  const [builtPage, setBuiltPage] = useState(0);
  const [mobileTodoPage, setMobileTodoPage] = useState(0);

  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSize, setNewSize] = useState<Size>("medium");
  const [newCat, setNewCat] = useState<BuildCategory>("office");
  const [newPriority, setNewPriority] = useState<TodoPriority>("medium");
  const [newCustom, setNewCustom] = useState<BuildingCustom | undefined>(undefined);
  const [addMode, setAddMode] = useState<"todo" | "build">("todo");

  const [customizeNewOpen, setCustomizeNewOpen] = useState(false);
  const [editingBuilt, setEditingBuilt] = useState<BuiltTask | null>(null);
  const [editingTodo, setEditingTodo] = useState<TodoItem | null>(null);
  const [openTask, setOpenTask] = useState<NotionDrawerTarget | null>(null);

  useEffect(() => {
    const paramCat = searchParams.get("category") as FilterCategory | null;
    if (paramCat && (paramCat === "all" || CATEGORIES.includes(paramCat))) {
      setFilterCategory(paramCat);
    }
  }, [searchParams]);

  const filteredBuilt = useMemo(() => {
    let items = [...state.built];
    if (filterSize !== "all") items = items.filter((b) => b.size === filterSize);
    if (filterCategory !== "all") items = items.filter((b) => (b.category || "office") === filterCategory);
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter((b) => b.text.toLowerCase().includes(q));
    }
    items.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "time": cmp = a.t - b.t; break;
        case "name": cmp = a.text.localeCompare(b.text); break;
        case "size": cmp = SIZE_ORDER[a.size] - SIZE_ORDER[b.size]; break;
        case "source": cmp = a.source.localeCompare(b.source); break;
      }
      return sortDir === "desc" ? -cmp : cmp;
    });
    return items;
  }, [state.built, filterSize, filterCategory, sortKey, sortDir, search]);

  const filteredTodos = useMemo(() => {
    let items = state.todos.filter((t) => t.status !== "done");
    if (filterSize !== "all") items = items.filter((t) => t.size === filterSize);
    if (filterCategory !== "all") items = items.filter((t) => t.category === filterCategory);
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter((t) => t.text.toLowerCase().includes(q));
    }
    return items;
  }, [state.todos, filterSize, filterCategory, search]);

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("desc"); }
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function selectAll() {
    if (selected.size === filteredBuilt.length) setSelected(new Set());
    else setSelected(new Set(filteredBuilt.map((b) => b.id)));
  }

  function removeSelected() {
    selected.forEach((id) => dispatch({ type: "REMOVE_TASK", id }));
    toast(`Removed ${selected.size} landmarks`, "warn");
    setSelected(new Set());
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    if (addMode === "todo") {
      dispatch({
        type: "ADD_TODO",
        text: newName.trim(),
        size: newSize,
        category: newCat,
        priority: newPriority,
        custom: newCustom,
      });
      toast(`Added "${newName.trim()}" to To Do`, "ok");
    } else {
      buildTask(newName.trim(), newSize, { category: newCat, custom: newCustom });
      toast(`Built: ${newName.trim()}`, "ok");
    }
    setNewName("");
    setNewCustom(undefined);
    setShowAdd(false);
  }

  function moveTodo(id: string, status: TodoStatus) {
    if (status === "done") {
      dispatch({ type: "COMPLETE_TODO", id });
      toast("Task completed & landmark built in city!", "ok");
    } else {
      dispatch({ type: "UPDATE_TODO", id, patch: { status } });
    }
  }

  const chipClass = (s: string) => s === "small" ? "s" : s === "medium" ? "m" : s === "large" ? "l" : "e";

  if (!state.workspace) return <div className="page-empty">Select a workspace first.</div>;

  const todoCol = filteredTodos.filter((t) => t.status === "todo");
  const progCol = filteredTodos.filter((t) => t.status === "in_progress");
  const visibleTodos = pageSlice(todoCol, todoPage);
  const visibleProgress = pageSlice(progCol, progressPage);
  const visibleBuilt = pageSlice(filteredBuilt, builtPage);

  if (isPhoneView) {
    const showTodos = mobileTab === "todo" ? todoCol : mobileTab === "in_progress" ? progCol : mobileTab === "all" ? filteredTodos : [];
    const showBuilt = mobileTab === "done" || mobileTab === "all" ? filteredBuilt : [];
    const visibleMobileTodos = pageSlice(showTodos, mobileTodoPage);
    const visibleMobileBuilt = pageSlice(showBuilt, builtPage);

    return (
      <div className="nm-tasks-page">
        {/* Notion Mobile Minimal Header */}
        <div className="nm-head">
          <div className="nm-title-row">
            <span className="nm-page-emoji">✅</span>
            <div>
              <h1>Tasks</h1>
              <p className="nm-sub">
                {filteredTodos.length} open · {state.taskCount} built in city
              </p>
            </div>
          </div>

          <div className="nm-search-bar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="15" height="15">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button type="button" className="nm-clear" onClick={() => setSearch("")} aria-label="Clear search">
                ×
              </button>
            )}
          </div>

          {/* Notion-style Status Segmented Tabs */}
          <div className="nm-status-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === "todo"}
              className={`nm-tab${mobileTab === "todo" ? " active" : ""}`}
              onClick={() => setMobileTab("todo")}
            >
              <span className="kanban-dot todo" />
              <span>To Do</span>
              <small>{todoCol.length}</small>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === "in_progress"}
              className={`nm-tab${mobileTab === "in_progress" ? " active" : ""}`}
              onClick={() => setMobileTab("in_progress")}
            >
              <span className="kanban-dot prog" />
              <span>Active</span>
              <small>{progCol.length}</small>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === "done"}
              className={`nm-tab${mobileTab === "done" ? " active" : ""}`}
              onClick={() => setMobileTab("done")}
            >
              <span className="kanban-dot done" />
              <span>Built</span>
              <small>{filteredBuilt.length}</small>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === "all"}
              className={`nm-tab${mobileTab === "all" ? " active" : ""}`}
              onClick={() => setMobileTab("all")}
            >
              <span>All</span>
              <small>{filteredTodos.length + filteredBuilt.length}</small>
            </button>
          </div>

          {/* Horizontal District Filter Pills */}
          <div className="nm-cat-strip">
            <button
              type="button"
              className={`nm-cat-pill${filterCategory === "all" ? " active" : ""}`}
              onClick={() => { setFilterCategory("all"); setSearchParams({}); }}
            >
              All
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                className={`nm-cat-pill${filterCategory === c ? " active" : ""}`}
                onClick={() => { setFilterCategory(c); setSearchParams({ category: c }); }}
              >
                <span>{CATEGORY_INFO[c].icon}</span>
                <span>{CATEGORY_INFO[c].label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Notion Mobile Task List */}
        <div className="nm-list">
          {showTodos.length === 0 && showBuilt.length === 0 && (
            <div className="nm-empty">
              <div className="nm-empty-icon">{mobileTab === "done" ? "🏙️" : "📝"}</div>
              <strong>{mobileTab === "done" ? "No built landmarks yet" : "No tasks here"}</strong>
              <p>Tap the + button below to add a task or build directly in your city.</p>
            </div>
          )}

          {visibleMobileTodos.map((t) => {
            const subDone = (t.subtasks || []).filter((s) => s.done).length;
            const subTotal = (t.subtasks || []).length;
            return (
              <div
                key={t.id}
                className="nm-row"
                onClick={() => setOpenTask({ kind: "todo", id: t.id })}
              >
                <button
                  type="button"
                  className="nm-check"
                  aria-label={`Complete "${t.text}" and build landmark`}
                  onClick={(e) => {
                    e.stopPropagation();
                    moveTodo(t.id, "done");
                  }}
                />
                <div className="nm-row-body">
                  <div className="nm-row-title">{t.text}</div>
                  <div className="nm-row-meta">
                    <span className="nm-meta-cat">
                      {CATEGORY_INFO[t.category]?.icon} {CATEGORY_INFO[t.category]?.label}
                    </span>
                    <span className={`prio-badge ${t.priority}`}>{t.priority}</span>
                    <span className={`chip ${chipClass(t.size)}`}>{t.size}</span>
                    {subTotal > 0 && <span className="kc-notion-pill">☑ {subDone}/{subTotal}</span>}
                    {t.dueDate && <span className="kc-notion-pill">📅 {t.dueDate}</span>}
                  </div>
                </div>
                <div className="nm-row-right" onClick={(e) => e.stopPropagation()}>
                  {t.status === "todo" ? (
                    <button
                      type="button"
                      className="nm-mini-btn"
                      onClick={() => moveTodo(t.id, "in_progress")}
                    >
                      Start
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="nm-mini-btn accent"
                      onClick={() => moveTodo(t.id, "done")}
                    >
                      Build
                    </button>
                  )}
                  <span className="nm-chev" aria-hidden="true">›</span>
                </div>
              </div>
            );
          })}
          <PaginationControls
            total={showTodos.length}
            page={mobileTodoPage}
            label="Tasks"
            onPageChange={setMobileTodoPage}
          />

          {mobileTab === "all" && showTodos.length > 0 && showBuilt.length > 0 && (
            <div className="nm-section-sep">Built in 3D City ({showBuilt.length})</div>
          )}

          {visibleMobileBuilt.map((b) => (
            <div
              key={b.id}
              className="nm-row built"
              onClick={() => setOpenTask({ kind: "built", id: b.id })}
            >
              <span className="nm-check checked" aria-hidden="true">✓</span>
              <div className="nm-row-body">
                <div className="nm-row-title">{b.text}</div>
                <div className="nm-row-meta">
                  <span className="nm-meta-cat">
                    {CATEGORY_INFO[b.category || "office"]?.icon} {CATEGORY_INFO[b.category || "office"]?.label}
                  </span>
                  <span className="td-score">+{SIZE_SCORE[b.size]}</span>
                  <span className="td-time">{formatTime(b.t)}</span>
                </div>
              </div>
              <div className="nm-row-right" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="nm-mini-btn accent"
                  onClick={() => navigate(`/city?select=${encodeURIComponent(b.id)}`)}
                >
                  3D →
                </button>
                <span className="nm-chev" aria-hidden="true">›</span>
              </div>
            </div>
          ))}
          <PaginationControls
            total={showBuilt.length}
            page={builtPage}
            label="Built landmarks"
            onPageChange={setBuiltPage}
          />
        </div>

        {/* Notion Mobile Floating New Task Button */}
        <button
          type="button"
          className="nm-fab"
          onClick={() => setShowAdd(true)}
          aria-label="New Task"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" width="20" height="20">
            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>New Task</span>
        </button>

        {/* Notion Mobile Bottom Sheet Composer */}
        {showAdd && (
          <div className="msheet-backdrop" onClick={(e) => e.target === e.currentTarget && setShowAdd(false)}>
            <form className="msheet" onSubmit={handleAdd}>
              <div className="msheet-handle" />
              <div className="msheet-head">
                <h3>{addMode === "todo" ? "New Task" : "Build Landmark"}</h3>
                <button type="button" className="icon-btn-sm" onClick={() => setShowAdd(false)}>×</button>
              </div>

              <div className="do-seg" style={{ alignSelf: "flex-start" }}>
                <button type="button" className={addMode === "todo" ? "active" : ""} onClick={() => setAddMode("todo")}>
                  Plan To-Do
                </button>
                <button type="button" className={addMode === "build" ? "active" : ""} onClick={() => setAddMode("build")}>
                  Build Now
                </button>
              </div>

              <input
                className="input"
                placeholder="What do you want to accomplish?"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                autoFocus
              />

              <div className="nm-cat-strip">
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`nm-cat-pill${newCat === c ? " active" : ""}`}
                    onClick={() => setNewCat(c)}
                  >
                    <span>{CATEGORY_INFO[c].icon}</span>
                    <span>{CATEGORY_INFO[c].label}</span>
                  </button>
                ))}
              </div>

              <div className="msheet-grid-2">
                <select className="select" value={newSize} onChange={(e) => setNewSize(e.target.value as Size)}>
                  {SIZES.map((s) => (
                    <option key={s} value={s}>Size: {s}</option>
                  ))}
                </select>
                {addMode === "todo" ? (
                  <select className="select" value={newPriority} onChange={(e) => setNewPriority(e.target.value as TodoPriority)}>
                    <option value="low">Priority: Low</option>
                    <option value="medium">Priority: Medium</option>
                    <option value="high">Priority: High</option>
                  </select>
                ) : (
                  <button
                    type="button"
                    className={`ghost${newCustom ? " has-custom" : ""}`}
                    onClick={() => setCustomizeNewOpen(true)}
                  >
                    {newCustom ? "Custom 3D ✓" : "Style 3D"}
                  </button>
                )}
              </div>

              <button type="submit" className="build-btn" style={{ width: "100%" }}>
                {addMode === "todo" ? "Add Task" : "Build in 3D City"}
              </button>
            </form>
          </div>
        )}

        {customizeNewOpen && (
          <BuildingCustomizer
            title="Design Task Building"
            submitLabel="Apply Design"
            initialText={newName}
            initialSize={newSize}
            initialCategory={newCat}
            initialCustom={newCustom}
            onClose={() => setCustomizeNewOpen(false)}
            onApply={(res) => {
              setNewName(res.text);
              setNewSize(res.size);
              setNewCat(res.category);
              setNewCustom(res.custom);
              setCustomizeNewOpen(false);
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

        {openTask && (
          <NotionTaskDrawer
            target={openTask}
            onChangeTarget={setOpenTask}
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

  return (
    <div className="tasks-page">
      <div className="tasks-header">
        <div>
          <h1>Tasks & Board</h1>
          <p className="tasks-sub">
            {filteredTodos.length} planned · {state.taskCount} landmarks built in your city
          </p>
        </div>
        <div className="tasks-header-right">
          <div className="do-seg">
            <button type="button" className={viewMode === "board" ? "active" : ""} onClick={() => setViewMode("board")}>
              Board
            </button>
            <button type="button" className={viewMode === "table" ? "active" : ""} onClick={() => setViewMode("table")}>
              Table
            </button>
          </div>
          <button className="build-btn" onClick={() => setShowAdd(!showAdd)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" width="16" height="16">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Add Task
          </button>
        </div>
      </div>

      {showAdd && (
        <form className="tasks-add-card glass" onSubmit={handleAdd}>
          <div className="tasks-add-top">
            <div className="do-seg">
              <button type="button" className={addMode === "todo" ? "active" : ""} onClick={() => setAddMode("todo")}>
                Plan To-Do
              </button>
              <button type="button" className={addMode === "build" ? "active" : ""} onClick={() => setAddMode("build")}>
                Build Immediately
              </button>
            </div>
            <button
              type="button"
              className={`ghost${newCustom ? " has-custom" : ""}`}
              style={{ height: 34, fontSize: 12 }}
              onClick={() => setCustomizeNewOpen(true)}
            >
              {newCustom ? "Custom Building Ready ✓" : "Customize Building"}
            </button>
          </div>

          <div className="tasks-add-form-row">
            <input
              className="input"
              placeholder="What do you want to accomplish?"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              autoFocus
            />
            <select className="select tasks-add-select cat" value={newCat} onChange={(e) => setNewCat(e.target.value as BuildCategory)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{CATEGORY_INFO[c].icon} {CATEGORY_INFO[c].label}</option>
              ))}
            </select>
            <select className="select tasks-add-select" value={newSize} onChange={(e) => setNewSize(e.target.value as Size)}>
              {SIZES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            {addMode === "todo" && (
              <select className="select tasks-add-select" value={newPriority} onChange={(e) => setNewPriority(e.target.value as TodoPriority)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            )}
            <button type="submit" className="build-btn tasks-add-submit" style={{ height: 42 }}>
              {addMode === "todo" ? "Create" : "Build"}
            </button>
          </div>
        </form>
      )}

      <div className="tasks-toolbar">
        <div className="tasks-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="16" height="16">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Search tasks & landmarks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="select tasks-district-select"
          value={filterCategory}
          onChange={(e) => {
            const val = e.target.value as FilterCategory;
            setFilterCategory(val);
            if (val === "all") setSearchParams({});
            else setSearchParams({ category: val });
          }}
        >
          <option value="all">All Districts</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_INFO[c].icon} {CATEGORY_INFO[c].label}</option>
          ))}
        </select>

        <div className="tasks-filters">
          {(["all", "small", "medium", "large", "epic"] as FilterSize[]).map((s) => (
            <button
              key={s}
              className={`filter-btn${filterSize === s ? " active" : ""}`}
              onClick={() => setFilterSize(s)}
            >
              {s === "all" ? "All" : s}
            </button>
          ))}
        </div>

        {viewMode === "table" && selected.size > 0 && (
          <button className="ghost danger" onClick={removeSelected}>
            Remove {selected.size} selected
          </button>
        )}
      </div>

      {viewMode === "board" ? (
        <div className="kanban-board">
          {/* To Do Column */}
          <div className="kanban-col glass">
            <div className="kanban-col-head">
              <span className="kanban-dot todo" />
              <h3>To Do</h3>
              <span className="badge">{todoCol.length}</span>
            </div>
            <div className="kanban-cards">
              {todoCol.length === 0 && <div className="kanban-empty">No planned tasks</div>}
              {visibleTodos.map((t) => {
                const subDone = (t.subtasks || []).filter((s) => s.done).length;
                const subTotal = (t.subtasks || []).length;
                return (
                  <div
                    key={t.id}
                    className="kanban-card clickable"
                    onClick={() => setOpenTask({ kind: "todo", id: t.id })}
                  >
                    <div className="kc-top">
                      <span className="kc-cat">{CATEGORY_INFO[t.category]?.icon} {CATEGORY_INFO[t.category]?.label}</span>
                      <span className={`prio-badge ${t.priority}`}>{t.priority}</span>
                    </div>
                    <div className="kc-title" dir="auto">{t.text}</div>
                    <div className="kc-meta">
                      <span className={`chip ${chipClass(t.size)}`}>{t.size}</span>
                      {subTotal > 0 && <span className="kc-notion-pill">☑ {subDone}/{subTotal}</span>}
                      {t.dueDate && <span className="kc-notion-pill">📅 {t.dueDate}</span>}
                      {t.notes && <span className="kc-notion-pill">Notes</span>}
                      {(t.tags || []).slice(0, 2).map((tag) => (
                        <span key={tag} className="kc-tag-pill">#{tag}</span>
                      ))}
                      {t.custom?.primaryColor && <i className="do-color-dot" style={{ background: t.custom.primaryColor }} />}
                    </div>
                    <div className="kc-actions" onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="kc-btn" onClick={() => moveTodo(t.id, "in_progress")}>Start</button>
                      <button type="button" className="kc-btn build" onClick={() => moveTodo(t.id, "done")}>Complete & Build</button>
                      <button type="button" className="kc-btn" onClick={() => setEditingTodo(t)}>Style</button>
                      <button type="button" className="kc-btn del" onClick={() => dispatch({ type: "DELETE_TODO", id: t.id })}>×</button>
                    </div>
                  </div>
                );
              })}
            </div>
            <PaginationControls total={todoCol.length} page={todoPage} label="To Do tasks" onPageChange={setTodoPage} />
          </div>

          {/* In Progress Column */}
          <div className="kanban-col glass">
            <div className="kanban-col-head">
              <span className="kanban-dot prog" />
              <h3>In Progress</h3>
              <span className="badge">{progCol.length}</span>
            </div>
            <div className="kanban-cards">
              {progCol.length === 0 && <div className="kanban-empty">Nothing in progress</div>}
              {visibleProgress.map((t) => {
                const subDone = (t.subtasks || []).filter((s) => s.done).length;
                const subTotal = (t.subtasks || []).length;
                return (
                  <div
                    key={t.id}
                    className="kanban-card clickable"
                    onClick={() => setOpenTask({ kind: "todo", id: t.id })}
                  >
                    <div className="kc-top">
                      <span className="kc-cat">{CATEGORY_INFO[t.category]?.icon} {CATEGORY_INFO[t.category]?.label}</span>
                      <span className={`prio-badge ${t.priority}`}>{t.priority}</span>
                    </div>
                    <div className="kc-title">{t.text}</div>
                    <div className="kc-meta">
                      <span className={`chip ${chipClass(t.size)}`}>{t.size}</span>
                      {subTotal > 0 && <span className="kc-notion-pill">☑ {subDone}/{subTotal}</span>}
                      {t.dueDate && <span className="kc-notion-pill">📅 {t.dueDate}</span>}
                      {t.notes && <span className="kc-notion-pill">Notes</span>}
                      {(t.tags || []).slice(0, 2).map((tag) => (
                        <span key={tag} className="kc-tag-pill">#{tag}</span>
                      ))}
                      {t.custom?.primaryColor && <i className="do-color-dot" style={{ background: t.custom.primaryColor }} />}
                    </div>
                    <div className="kc-actions" onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="kc-btn" onClick={() => moveTodo(t.id, "todo")}>Back</button>
                      <button type="button" className="kc-btn build" onClick={() => moveTodo(t.id, "done")}>Complete & Build</button>
                      <button type="button" className="kc-btn" onClick={() => setEditingTodo(t)}>Style</button>
                      <button type="button" className="kc-btn del" onClick={() => dispatch({ type: "DELETE_TODO", id: t.id })}>×</button>
                    </div>
                  </div>
                );
              })}
            </div>
            <PaginationControls total={progCol.length} page={progressPage} label="In Progress tasks" onPageChange={setProgressPage} />
          </div>

          {/* Built in City Column */}
          <div className="kanban-col glass">
            <div className="kanban-col-head">
              <span className="kanban-dot done" />
              <h3>Built in City</h3>
              <span className="badge">{filteredBuilt.length}</span>
            </div>
            <div className="kanban-cards">
              {filteredBuilt.length === 0 && <div className="kanban-empty">No built landmarks match filters</div>}
              {visibleBuilt.map((b) => {
                const subDone = (b.subtasks || []).filter((s) => s.done).length;
                const subTotal = (b.subtasks || []).length;
                return (
                  <div
                    key={b.id}
                    className="kanban-card built clickable"
                    onClick={() => setOpenTask({ kind: "built", id: b.id })}
                  >
                    <div className="kc-top">
                      <span className="kc-cat">{CATEGORY_INFO[b.category || "office"]?.icon} {CATEGORY_INFO[b.category || "office"]?.label}</span>
                      <span className="td-score">+{SIZE_SCORE[b.size]}</span>
                    </div>
                    <div className="kc-title" dir="auto">{b.text}</div>
                    <div className="kc-meta">
                      <span className={`chip ${chipClass(b.size)}`}>{b.size}</span>
                      <span className="td-time">{formatTime(b.t)}</span>
                      {subTotal > 0 && <span className="kc-notion-pill">☑ {subDone}/{subTotal}</span>}
                      {b.dueDate && <span className="kc-notion-pill">📅 {b.dueDate}</span>}
                      {b.notes && <span className="kc-notion-pill">Notes</span>}
                      {b.custom?.primaryColor && <i className="do-color-dot" style={{ background: b.custom.primaryColor }} />}
                    </div>
                    <div className="kc-actions" onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="kc-btn" onClick={() => setEditingBuilt(b)}>Customize 3D</button>
                      <button
                        type="button"
                        className="icon-btn-sm kc-remove"
                        title="Remove landmark"
                        aria-label="Remove landmark"
                        onClick={() => { dispatch({ type: "REMOVE_TASK", id: b.id }); toast("Removed", "warn"); }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="14" height="14">
                          <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <PaginationControls total={filteredBuilt.length} page={builtPage} label="Built landmarks" onPageChange={setBuiltPage} />
          </div>
        </div>
      ) : (
        <div className="tasks-table-wrap">
          <table className="tasks-table">
            <thead>
              <tr>
                <th className="th-check">
                  <input type="checkbox" checked={selected.size === filteredBuilt.length && filteredBuilt.length > 0} onChange={selectAll} />
                </th>
                <th className="sortable" onClick={() => handleSort("name")}>
                  Name {sortKey === "name" && (sortDir === "asc" ? "^" : "v")}
                </th>
                <th className="sortable" onClick={() => handleSort("size")}>
                  Size {sortKey === "size" && (sortDir === "asc" ? "^" : "v")}
                </th>
                <th>Score</th>
                <th className="sortable" onClick={() => handleSort("source")}>
                  Source {sortKey === "source" && (sortDir === "asc" ? "^" : "v")}
                </th>
                <th className="sortable" onClick={() => handleSort("time")}>
                  <span>Built</span>
                  {sortKey === "time" && (
                    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" aria-label={sortDir === "asc" ? "Ascending" : "Descending"}>
                      {sortDir === "asc" ? <polyline points="4 10 8 6 12 10" /> : <polyline points="4 6 8 10 12 6" />}
                    </svg>
                  )}
                </th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filteredBuilt.length === 0 && (
                <tr><td colSpan={7} className="tasks-empty">No tasks match your filters.</td></tr>
              )}
              {visibleBuilt.map((b) => (
                <tr key={b.id} className={selected.has(b.id) ? "selected" : ""}>
                  <td><input type="checkbox" checked={selected.has(b.id)} onChange={() => toggleSelect(b.id)} /></td>
                  <td className="td-name td-name-link" onClick={() => setOpenTask({ kind: "built", id: b.id })}>
                    <strong dir="auto">{CATEGORY_INFO[b.category || "office"]?.icon} {b.text}</strong>
                    {ws && (
                      <span className="td-building">
                        {CATEGORY_INFO[b.category || "office"]?.label || ws.objects[b.size]}
                        {b.notes && " · Notes"}
                        {b.custom?.primaryColor && <i className="do-color-dot" style={{ background: b.custom.primaryColor }} />}
                      </span>
                    )}
                  </td>
                  <td><span className={`chip ${chipClass(b.size)}`}>{b.size}</span></td>
                  <td className="td-score">+{SIZE_SCORE[b.size]}</td>
                  <td><span className={`source-badge ${b.source}`}>{b.source}</span></td>
                  <td className="td-time">{formatTime(b.t)}</td>
                  <td style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <button className="ghost" style={{ height: 30, padding: "0 10px", fontSize: 12 }} onClick={() => setEditingBuilt(b)}>
                      Customize
                    </button>
                    <button className="icon-btn-sm" title="Remove" onClick={() => { dispatch({ type: "REMOVE_TASK", id: b.id }); toast("Removed", "warn"); }}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="14" height="14">
                        <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                      </svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {viewMode === "table" && (
        <PaginationControls total={filteredBuilt.length} page={builtPage} label="Built landmarks" onPageChange={setBuiltPage} />
      )}

      {customizeNewOpen && (
        <BuildingCustomizer
          title="Design Task Building"
          submitLabel="Apply Design"
          initialText={newName}
          initialSize={newSize}
          initialCategory={newCat}
          initialCustom={newCustom}
          onClose={() => setCustomizeNewOpen(false)}
          onApply={(res) => {
            setNewName(res.text);
            setNewSize(res.size);
            setNewCat(res.category);
            setNewCustom(res.custom);
            setCustomizeNewOpen(false);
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

      {openTask && (
        <NotionTaskDrawer
          target={openTask}
          onChangeTarget={setOpenTask}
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
