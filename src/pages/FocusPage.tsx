import { useState, useRef, useEffect, useCallback } from "react";
import { useStore, useBuildTask } from "../store";
import { useToast } from "../ToastContext";
import { formatTimer, getWorkspace, clamp } from "../utils";
import { CATEGORIES } from "../constants";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import BuildingCustomizer from "../components/BuildingCustomizer";
import type { BuildCategory, BuildingCustom, Size } from "../types";

const DURATIONS = [
  { label: "5 min", secs: 300 },
  { label: "15 min", secs: 900 },
  { label: "25 min", secs: 1500 },
  { label: "45 min", secs: 2700 },
  { label: "60 min", secs: 3600 },
];

const SIZES: Size[] = ["small", "medium", "large", "epic"];

const AMBIENT_SOUNDS = [
  { id: "none", label: "Silent", icon: "M" },
  { id: "rain", label: "Rain", icon: "R" },
  { id: "forest", label: "Forest", icon: "F" },
  { id: "cafe", label: "Cafe", icon: "C" },
  { id: "lofi", label: "Lo-fi", icon: "L" },
];

export default function FocusPage() {
  const { state, dispatch } = useStore();
  const buildTask = useBuildTask();
  const toast = useToast();

  const [active, setActive] = useState(false);
  const [durIdx, setDurIdx] = useState(2);
  const [sizeIdx, setSizeIdx] = useState(1);
  const [category, setCategory] = useState<BuildCategory>("office");
  const [custom, setCustom] = useState<BuildingCustom | undefined>(undefined);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [health, setHealth] = useState(100);
  const [away, setAway] = useState(false);
  const [ambientId, setAmbientId] = useState("none");

  const intervalRef = useRef(0);
  const totalRef = useRef(0);
  const healthRef = useRef(100);
  const remainRef = useRef(0);
  const awayRef = useRef(false);
  const startedAtRef = useRef(0);
  const resumeCheckedRef = useRef(false);

  const currentSize = SIZES[sizeIdx];
  const ws = getWorkspace(state.workspace);

  const cleanup = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = 0;
    }
    sessionStorage.removeItem("taskopia_active_focus");
  }, []);

  const endSession = useCallback((completed: boolean, override?: { size: Size; category: BuildCategory; custom?: BuildingCustom }) => {
    cleanup();
    const finalHealth = healthRef.current;
    const duration = totalRef.current - remainRef.current;
    const sessionSize = override?.size || currentSize;
    const sessionCategory = override?.category || category;
    const sessionCustom = override?.custom || custom;

    if (completed && finalHealth > 0 && ws) {
      const label = sessionCategory === "office" ? ws.objects[sessionSize] : CATEGORY_INFO[sessionCategory].label;
      buildTask(`Focus: ${Math.round(duration / 60)}min ${label}`, sessionSize, {
        category: sessionCategory,
        custom: sessionCustom,
        source: "focus",
      });
      dispatch({ type: "ADD_FOCUS_SESSION", duration, size: sessionSize, health: finalHealth });
      toast(`Focus complete! ${label} built.`, "ok");
    } else {
      toast("Focus abandoned. Landmark crumbled.", "err");
    }

    setActive(false);
    setAway(false);
    setHealth(100);
    healthRef.current = 100;
    awayRef.current = false;
  }, [cleanup, ws, currentSize, category, custom, buildTask, dispatch, toast]);

  const startSession = useCallback((override?: { startedAt?: number; duration: number; size: Size; category: BuildCategory; custom?: BuildingCustom }) => {
    if (!ws) return;
    const dur = override?.duration || DURATIONS[durIdx].secs;
    const sessionSize = override?.size || SIZES[sizeIdx];
    const sessionCategory = override?.category || category;
    const sessionCustom = override?.custom || custom;
    if (override) {
      setSizeIdx(SIZES.indexOf(sessionSize));
      setCategory(sessionCategory);
      setCustom(sessionCustom);
    }
    totalRef.current = dur;
    remainRef.current = dur;
    startedAtRef.current = override?.startedAt && Number.isFinite(override.startedAt)
      ? override.startedAt
      : Date.now();
    healthRef.current = 100;
    awayRef.current = false;
    setRemaining(dur);
    setHealth(100);
    setAway(false);
    setActive(true);
    sessionStorage.setItem("taskopia_active_focus", JSON.stringify({
      startedAt: startedAtRef.current,
      duration: dur,
      size: sessionSize,
      category: sessionCategory,
      custom: sessionCustom,
      health: 100,
    }));

    intervalRef.current = window.setInterval(() => {
      const elapsedSeconds = Math.floor((Date.now() - startedAtRef.current) / 1000);
      remainRef.current = Math.max(0, totalRef.current - elapsedSeconds);
      setRemaining(remainRef.current);

      if (awayRef.current) {
        healthRef.current = clamp(healthRef.current - 4, 0, 100);
      } else if (healthRef.current < 100) {
        healthRef.current = clamp(healthRef.current + 0.5, 0, 100);
      }
      setHealth(healthRef.current);

      if (healthRef.current <= 0) { endSession(false, override ? { size: sessionSize, category: sessionCategory, custom: sessionCustom } : undefined); return; }
      if (remainRef.current <= 0) { endSession(true, override ? { size: sessionSize, category: sessionCategory, custom: sessionCustom } : undefined); }
    }, 1000);
  }, [durIdx, ws, endSession, category, sizeIdx, custom]);

  useEffect(() => {
    if (resumeCheckedRef.current || !ws) return;
    resumeCheckedRef.current = true;
    try {
      const raw = sessionStorage.getItem("taskopia_active_focus");
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (
        !saved ||
        !Number.isFinite(saved.startedAt) ||
        !Number.isFinite(saved.duration) ||
        !SIZES.includes(saved.size) ||
        typeof saved.category !== "string"
      ) {
        sessionStorage.removeItem("taskopia_active_focus");
        return;
      }
      startSession({
        startedAt: saved.startedAt,
        duration: saved.duration,
        size: saved.size,
        category: saved.category,
        custom: saved.custom,
      });
    } catch {
      sessionStorage.removeItem("taskopia_active_focus");
    }
  }, [ws, startSession]);

  useEffect(() => {
    if (!active) return;
    const handleVis = () => {
      const isAway = document.hidden;
      awayRef.current = isAway;
      setAway(isAway);
      if (!isAway && healthRef.current < 40 && healthRef.current > 0) {
        toast("Close call! Get back to focus.", "warn");
      }
    };
    document.addEventListener("visibilitychange", handleVis);
    return () => document.removeEventListener("visibilitychange", handleVis);
  }, [active, toast]);

  useEffect(() => () => cleanup(), [cleanup]);

  const progress = totalRef.current > 0 ? 1 - remaining / totalRef.current : 0;
  const healthClass = health < 30 ? "low" : health < 60 ? "mid" : "";

  const completedSessions = state.focusSessions.length;
  const totalFocusMinutes = Math.round(state.focusSessions.reduce((s, f) => s + f.duration, 0) / 60);
  const avgHealth = state.focusSessions.length > 0
    ? Math.round(state.focusSessions.reduce((s, f) => s + f.health, 0) / state.focusSessions.length)
    : 0;

  if (!state.workspace) return <div className="page-empty">Select a workspace first.</div>;

  return (
    <div className="focus-page">
      {!active ? (
        <>
          <div className="focus-setup">
            <div className="focus-hero">
              <h1>Deep Focus</h1>
              <p>Stay present. Your landmark grows while you focus. Leave the tab and it crumbles.</p>
            </div>

            <div className="focus-setup-grid">
              <div className="focus-card glass">
                <h3>Duration</h3>
                <div className="focus-dur-options">
                  {DURATIONS.map((d, i) => (
                    <button
                      key={i}
                      className={`focus-dur-btn${i === durIdx ? " selected" : ""}`}
                      onClick={() => setDurIdx(i)}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="focus-card glass">
                <h3>Landmark Size</h3>
                <div className="focus-size-options">
                  {SIZES.map((s, i) => (
                    <button
                      key={s}
                      className={`focus-size-btn${i === sizeIdx ? " selected" : ""}`}
                      onClick={() => setSizeIdx(i)}
                    >
                      <span className="size-label">{s}</span>
                      {ws && <span className="size-building">{ws.objects[s]}</span>}
                    </button>
                  ))}
                </div>
              </div>

              <div className="focus-card glass">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <h3>Reward Building</h3>
                  <button
                    type="button"
                    className={`ghost${custom ? " has-custom" : ""}`}
                    style={{ height: 32, fontSize: 12, padding: "0 10px" }}
                    onClick={() => setShowCustomizer(true)}
                  >
                    {custom ? "Customized ✓" : "Customize 3D"}
                  </button>
                </div>
                <div className="category-picker">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`category-chip${category === cat ? " active" : ""}`}
                      onClick={() => setCategory(cat)}
                    >
                      <span className="category-icon">{CATEGORY_INFO[cat].icon}</span>
                      <span className="category-label">{CATEGORY_INFO[cat].label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="focus-card glass">
                <h3>Ambient Sound</h3>
                <div className="focus-ambient-options">
                  {AMBIENT_SOUNDS.map((a) => (
                    <button
                      key={a.id}
                      className={`focus-ambient-btn${a.id === ambientId ? " selected" : ""}`}
                      onClick={() => setAmbientId(a.id)}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button className="focus-start-big" onClick={() => startSession()}>
              Start Focus Session
            </button>

            <div className="focus-stats-row">
              <div className="focus-stat-card glass">
                <span className="k">Sessions</span>
                <span className="v">{completedSessions}</span>
              </div>
              <div className="focus-stat-card glass">
                <span className="k">Total Focus</span>
                <span className="v">{totalFocusMinutes}m</span>
              </div>
              <div className="focus-stat-card glass">
                <span className="k">Avg Health</span>
                <span className="v">{avgHealth}%</span>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className={`focus-active-view${away ? " danger" : ""}`}>
          <div className="focus-active-ring">
            <svg viewBox="0 0 200 200" className="focus-ring-svg">
              <circle cx="100" cy="100" r="90" fill="none" stroke="var(--line)" strokeWidth="6" />
              <circle
                cx="100" cy="100" r="90"
                fill="none"
                stroke={away ? "var(--warn)" : "var(--accent)"}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 90}
                strokeDashoffset={2 * Math.PI * 90 * (1 - progress)}
                style={{ transition: "stroke-dashoffset 1s linear, stroke 0.3s" }}
                transform="rotate(-90 100 100)"
              />
            </svg>
            <div className="focus-active-center">
              <div className="focus-big-time">{formatTimer(remaining)}</div>
              <div className="focus-active-label">
                {away ? "Come back! Health draining..." : "Stay focused"}
              </div>
            </div>
          </div>

          <div className="focus-health-bar-wrap">
            <div className="focus-health-label">
              <span>Health</span>
              <span>{Math.round(health)}%</span>
            </div>
            <div className="focus-health-track">
              <div className={`focus-health-fill ${healthClass}`} style={{ width: `${health}%` }} />
            </div>
          </div>

          {ws && (
            <div className="focus-building-name">
              Building: <strong>{ws.objects[currentSize]}</strong>
            </div>
          )}

          {ambientId !== "none" && (
            <div className="focus-ambient-indicator">
              {AMBIENT_SOUNDS.find(a => a.id === ambientId)?.label}
            </div>
          )}

          <button className="focus-btn-give-up-big" onClick={() => endSession(false)}>
            Give Up
          </button>
        </div>
      )}

      {showCustomizer && (
        <BuildingCustomizer
          title="Customize Focus Reward Building"
          submitLabel="Save Reward Design"
          initialSize={currentSize}
          initialCategory={category}
          initialCustom={custom}
          showNameInput={false}
          onClose={() => setShowCustomizer(false)}
          onApply={(res) => {
            setCategory(res.category);
            setCustom(res.custom);
            setShowCustomizer(false);
            toast("Focus reward building customized", "ok");
          }}
        />
      )}
    </div>
  );
}
