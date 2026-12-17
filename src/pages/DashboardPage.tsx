import { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useStore, useBuildTask } from "../store";
import { useToast } from "../ToastContext";
import { getWorkspace, getActiveCity, getLevel, getSeason, formatTime } from "../utils";
import { LEVELS, SIZES, CATEGORIES } from "../constants";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import BuildingPreview3D from "../components/BuildingPreview3D";
import BuildingCustomizer from "../components/BuildingCustomizer";
import NotionTaskDrawer, { type NotionDrawerTarget } from "../components/NotionTaskDrawer";
import type { BuildCategory, BuildingCustom, BuiltTask, Size, TodoItem, TodoPriority } from "../types";

export default function DashboardPage() {
  const { state, dispatch } = useStore();
  const buildTask = useBuildTask();
  const toast = useToast();
  const navigate = useNavigate();

  const ws = getWorkspace(state.workspace);
  const activeCity = getActiveCity(state);
  const lvl = getLevel(state.taskCount);
  const season = getSeason(state.taskCount);
  const nextLvl = LEVELS.find((l) => l.min > state.taskCount);

  const [quickText, setQuickText] = useState("");
  const [quickMode, setQuickMode] = useState<"todo" | "build">("todo");
  const [quickSize, setQuickSize] = useState<Size>("medium");
  const [quickCategory, setQuickCategory] = useState<BuildCategory>("office");
  const [quickPriority, setQuickPriority] = useState<TodoPriority>("medium");
  const [quickCustom, setQuickCustom] = useState<BuildingCustom | undefined>(undefined);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [editingBuilt, setEditingBuilt] = useState<BuiltTask | null>(null);
  const [showFullDash, setShowFullDash] = useState(false);
  const [showQuickOptions, setShowQuickOptions] = useState(() => state.built.length > 0);
  const [openTask, setOpenTask] = useState<NotionDrawerTarget | null>(null);
  const [editingTodo, setEditingTodo] = useState<TodoItem | null>(null);

  const isSimpleFirstRun = state.built.length === 0 && !showFullDash;

  const stats = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayTs = todayStart.getTime();

    const builtToday = state.built.filter((b) => b.t >= todayTs).length;

    // 7-day activity & streak
    let streak = 0;
    const last7: { label: string; count: number; active: boolean }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(todayTs - i * 86400000);
      const nextD = d.getTime() + 86400000;
      const count = state.built.filter((b) => b.t >= d.getTime() && b.t < nextD).length;
      last7.push({
        label: d.toLocaleDateString("en-US", { weekday: "narrow" }),
        count,
        active: count > 0,
      });
    }
    for (let i = 0; i < 365; i++) {
      const dStart = todayTs - i * 86400000;
      const dEnd = dStart + 86400000;
      const has = state.built.some((b) => b.t >= dStart && b.t < dEnd);
      if (has) streak++;
      else if (i > 0) break;
      else break;
    }

    const districtCounts = CATEGORIES.map((cat) => ({
      cat,
      info: CATEGORY_INFO[cat],
      count: state.built.filter((b) => (b.category || "office") === cat).length,
    })).sort((a, b) => b.count - a.count);

    const focusMinutes = Math.round(state.focusSessions.reduce((s, f) => s + f.duration, 0) / 60);

    return { builtToday, streak, last7, districtCounts, focusMinutes };
  }, [state.built, state.focusSessions]);

  const openTodos = useMemo(
    () => state.todos.filter((t) => t.status !== "done").slice(0, 6),
    [state.todos],
  );
  const recentBuilt = useMemo(() => state.built.slice(-5).reverse(), [state.built]);
  const showcaseTask = recentBuilt[0] || null;

  const dailyPct = Math.min(100, Math.round((stats.builtToday / Math.max(1, state.dailyGoal)) * 100));
  const levelPct = nextLvl
    ? Math.min(100, Math.round(((state.taskCount - lvl.min) / (nextLvl.min - lvl.min)) * 100))
    : 100;

  function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!quickText.trim()) return;
    if (quickMode === "todo") {
      dispatch({
        type: "ADD_TODO",
        text: quickText.trim(),
        size: quickSize,
        category: quickCategory,
        priority: quickPriority,
        custom: quickCustom,
      });
      toast("Added to your task queue", "ok");
    } else {
      buildTask(quickText.trim(), quickSize, { category: quickCategory, custom: quickCustom });
      toast(`Built ${CATEGORY_INFO[quickCategory].label}: ${quickText.trim()}`, "ok");
    }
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
              <>
                {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                {" · "}Season: <strong>{season.name}</strong>
                {" · "}{state.built.length} landmarks in your city
              </>
            )}
          </p>
        </div>

        <div className="do-header-actions">
          {state.built.length === 0 ? (
            <button
              type="button"
              className="ghost"
              onClick={() => setShowFullDash((v) => !v)}
            >
              {showFullDash ? "Simple view" : "Full overview"}
            </button>
          ) : (
            <button type="button" className="ghost" onClick={() => setShowCustomizer(true)}>
              Customize Building
            </button>
          )}
          <Link to="/city" className="build-btn" style={{ textDecoration: "none" }}>
            Open 3D City →
          </Link>
        </div>
      </header>

      {/* KPI Cards (shown once user has landmarks or opens full overview) */}
      {!isSimpleFirstRun && (
        <section className="do-kpi-grid">
          <div className="do-kpi glass">
            <div className="do-kpi-top">
              <span className="do-kpi-label">Daily Goal</span>
              <div className="do-goal-stepper">
                <button
                  type="button"
                  onClick={() => dispatch({ type: "SET_DAILY_GOAL", goal: state.dailyGoal - 1 })}
                  title="Decrease daily goal"
                >
                  -
                </button>
                <button
                  type="button"
                  onClick={() => dispatch({ type: "SET_DAILY_GOAL", goal: state.dailyGoal + 1 })}
                  title="Increase daily goal"
                >
                  +
                </button>
              </div>
            </div>
            <div className="do-kpi-val">
              {stats.builtToday} <span className="do-kpi-muted">/ {state.dailyGoal}</span>
            </div>
            <div className="do-bar">
              <div className="do-bar-fill" style={{ width: `${dailyPct}%` }} />
            </div>
            <span className="do-kpi-foot">
              {dailyPct >= 100 ? "Daily goal achieved!" : `${Math.max(0, state.dailyGoal - stats.builtToday)} more to hit today's target`}
            </span>
          </div>

          <div className="do-kpi glass">
            <div className="do-kpi-top">
              <span className="do-kpi-label">Build Streak</span>
              <span className="do-kpi-pill">{stats.streak}d</span>
            </div>
            <div className="do-kpi-val">{stats.streak} days</div>
            <div className="do-week-dots">
              {stats.last7.map((d, idx) => (
                <div key={idx} className={`do-day-dot${d.active ? " active" : ""}`} title={`${d.count} built`}>
                  <span className="dot-box" />
                  <span className="dot-lbl">{d.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="do-kpi glass">
            <div className="do-kpi-top">
              <span className="do-kpi-label">City Level</span>
              <span className="do-kpi-pill accent">Lv.{lvl.lvl}</span>
            </div>
            <div className="do-kpi-val">{lvl.name}</div>
            <div className="do-bar">
              <div className="do-bar-fill blue" style={{ width: `${levelPct}%` }} />
            </div>
            <span className="do-kpi-foot">
              {nextLvl ? `${state.taskCount}/${nextLvl.min} builds to ${nextLvl.name}` : "Max city rank reached"}
            </span>
          </div>

          <div className="do-kpi glass">
            <div className="do-kpi-top">
              <span className="do-kpi-label">City Score & Focus</span>
              <span className="do-kpi-pill warn">{state.co2}g CO₂</span>
            </div>
            <div className="do-kpi-val">{state.score.toLocaleString()}</div>
            <span className="do-kpi-foot" style={{ marginTop: "auto" }}>
              {stats.focusMinutes}m focused · {state.focusSessions.length} sessions
            </span>
          </div>
        </section>
      )}

      {/* Main Content 2-Column Grid */}
      <section className="do-main-grid">
        <div className="do-col">
          {/* Quick Task & Building Composer */}
          <form className="do-card glass" onSubmit={handleQuickSubmit}>
            <div className="do-card-head">
              <h3>{isSimpleFirstRun ? "Add Your First Task" : "Quick Capture"}</h3>
              <div className="do-seg">
                <button
                  type="button"
                  className={quickMode === "todo" ? "active" : ""}
                  onClick={() => setQuickMode("todo")}
                >
                  Plan To-Do
                </button>
                <button
                  type="button"
                  className={quickMode === "build" ? "active" : ""}
                  onClick={() => setQuickMode("build")}
                >
                  Build Now
                </button>
              </div>
            </div>

            <div className="do-composer-row">
              <input
                className="input do-composer-input"
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder={quickMode === "todo" ? "What do you want to get done?" : "Log completed task & raise a building..."}
              />
              {showQuickOptions && (
                <>
                  <select className="select do-composer-select" value={quickSize} onChange={(e) => setQuickSize(e.target.value as Size)}>
                    {SIZES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  {quickMode === "todo" && (
                    <select
                      className="select do-composer-select"
                      value={quickPriority}
                      onChange={(e) => setQuickPriority(e.target.value as TodoPriority)}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  )}
                </>
              )}
              {!showQuickOptions && (
                <button type="submit" className="build-btn" style={{ height: 42, flexShrink: 0 }}>
                  {quickMode === "todo" ? "Add Task" : "Build"}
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
                    {quickMode === "todo" ? "Add Task" : "Build"}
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

          {/* Recent Built Landmarks */}
          {!isSimpleFirstRun && (
            <div className="do-card glass">
              <div className="do-card-head">
                <h3>Recent City Landmarks</h3>
                <Link to="/city" className="do-link">Explore 3D City →</Link>
              </div>

              {recentBuilt.length === 0 ? (
                <div className="do-empty">Your city has no landmarks yet. Build your first task!</div>
              ) : (
                <div className="do-recent-list">
                  {recentBuilt.map((b) => (
                    <div
                      key={b.id}
                      className="do-recent-row clickable"
                      onClick={() => setOpenTask({ kind: "built", id: b.id })}
                    >
                      <span className="do-recent-icon">{CATEGORY_INFO[b.category || "office"]?.icon}</span>
                      <div className="do-recent-main">
                        <strong>{b.text}</strong>
                        <span>
                          {CATEGORY_INFO[b.category || "office"]?.label} · {formatTime(b.t)}
                          {b.notes && " · Notes"}
                          {b.custom?.primaryColor && (
                            <i className="do-color-dot" style={{ background: b.custom.primaryColor }} />
                          )}
                        </span>
                      </div>
                      <span className={`chip ${b.size[0]}`}>{b.size}</span>
                      <button
                        type="button"
                        className="ghost"
                        style={{ height: 32, padding: "0 10px", fontSize: 12 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingBuilt(b);
                        }}
                      >
                        Customize
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="do-col">
          {/* Featured 3D Building Showcase */}
          <div className="do-card glass">
            <div className="do-card-head">
              <h3>{showcaseTask ? `Latest: ${showcaseTask.text}` : "Your Next Landmark"}</h3>
              <Link to="/city" className="do-link">Full 3D Map →</Link>
            </div>

            <BuildingPreview3D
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

          {!isSimpleFirstRun && (
            <>
              {/* City Districts Breakdown */}
              <div className="do-card glass">
                <div className="do-card-head">
                  <h3>City Districts</h3>
                  <span className="badge">{state.built.length} structures</span>
                </div>

                <div className="do-districts">
                  {stats.districtCounts.map((d) => {
                    const pct = state.built.length > 0 ? Math.round((d.count / state.built.length) * 100) : 0;
                    return (
                      <div key={d.cat} className="do-dist-row">
                        <span className="do-dist-lbl">{d.info.icon} {d.info.label}</span>
                        <div className="do-bar" style={{ flex: 1 }}>
                          <div className="do-bar-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="do-dist-val">{d.count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Deep Focus Quick Card */}
              <div className="do-card glass do-focus-cta">
                <div>
                  <h3>Deep Focus Session</h3>
                  <p className="do-sub" style={{ marginTop: 4 }}>
                    Stay on task for 25 minutes to grow a custom landmark automatically.
                  </p>
                </div>
                <Link to="/focus" className="build-btn" style={{ textDecoration: "none", alignSelf: "flex-start", height: 40 }}>
                  Start Focus Timer
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      {showCustomizer && (
        <BuildingCustomizer
          title={quickMode === "todo" ? "Design Planned Building" : "Customize & Build Landmark"}
          submitLabel={quickMode === "todo" ? "Save Design to Form" : "Build in City"}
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
            if (quickMode === "build") {
              buildTask(res.text, res.size, { category: res.category, custom: res.custom });
              toast(`Built custom ${CATEGORY_INFO[res.category].label}: ${res.text}`, "ok");
              setQuickText("");
              setQuickCustom(undefined);
            }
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
