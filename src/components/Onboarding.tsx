import { useState, useEffect, useRef, useCallback } from "react";
import { useStoreDispatch } from "../store";
import { FEATURED_WORKSPACES, WORKSPACE_SECTIONS } from "../constants";

function Confetti({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!active) return;
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext("2d")!;
    cvs.width = cvs.offsetWidth * 2;
    cvs.height = cvs.offsetHeight * 2;
    ctx.scale(2, 2);
    const W = cvs.offsetWidth, H = cvs.offsetHeight;
    const colors = ["#10B981", "#34D399", "#6EE7B7", "#FBBF24", "#F472B6", "#818CF8", "#38BDF8"];
    const particles = Array.from({ length: 60 }, () => ({
      x: W / 2 + (Math.random() - 0.5) * 100,
      y: H / 2,
      vx: (Math.random() - 0.5) * 12,
      vy: -Math.random() * 14 - 4,
      size: Math.random() * 6 + 3,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 15,
      life: 1,
    }));
    let raf: number;
    function draw() {
      ctx.clearRect(0, 0, W, H);
      let alive = false;
      for (const p of particles) {
        if (p.life <= 0) continue;
        alive = true;
        p.x += p.vx;
        p.vy += 0.4;
        p.y += p.vy;
        p.rotation += p.rotSpeed;
        p.life -= 0.012;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
      if (alive) raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [active]);
  return <canvas ref={canvasRef} className="ob-confetti" />;
}

function WelcomeDemo() {
  const [buildings, setBuildings] = useState<number[]>([]);
  useEffect(() => {
    const heights = [60, 85, 45, 100, 70, 55, 90, 50];
    let i = 0;
    const id = setInterval(() => {
      if (i < heights.length) {
        setBuildings((b) => [...b, heights[i]]);
        i++;
      } else {
        clearInterval(id);
      }
    }, 300);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="ob-demo ob-demo-city">
      <div className="ob-demo-skyline">
        {buildings.map((h, i) => (
          <div
            key={i}
            className="ob-demo-building"
            style={{
              height: `${h}%`,
              animationDelay: `${i * 0.08}s`,
              background: `hsl(${153 + i * 8}, ${60 + i * 3}%, ${35 + i * 4}%)`,
            }}
          >
            <div className="ob-demo-windows">
              {Array.from({ length: Math.floor(h / 25) }, (_, j) => (
                <span key={j} className="ob-demo-win" style={{ animationDelay: `${(i * 0.08 + j * 0.15 + 0.5)}s` }} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="ob-demo-ground" />
      <div className="ob-demo-stars">
        {Array.from({ length: 12 }, (_, i) => (
          <span
            key={i}
            className="ob-demo-star"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 40}%`,
              animationDelay: `${Math.random() * 3}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

function TaskDemo() {
  const [tasks, setTasks] = useState([
    { text: "Design homepage", done: false },
    { text: "Write API docs", done: false },
    { text: "Fix login bug", done: false },
  ]);
  const [buildingCount, setBuildingCount] = useState(0);
  const [sparkle, setSparkle] = useState(-1);

  const toggleTask = (i: number) => {
    setTasks((prev) =>
      prev.map((t, idx) =>
        idx === i ? { ...t, done: !t.done } : t
      )
    );
    if (!tasks[i].done) {
      setBuildingCount((c) => c + 1);
      setSparkle(i);
      setTimeout(() => setSparkle(-1), 600);
    } else {
      setBuildingCount((c) => Math.max(0, c - 1));
    }
  };

  return (
    <div className="ob-demo ob-demo-tasks">
      <div className="ob-demo-task-list">
        {tasks.map((t, i) => (
          <button
            key={i}
            className={`ob-demo-task${t.done ? " done" : ""}${sparkle === i ? " sparkle" : ""}`}
            onClick={() => toggleTask(i)}
            type="button"
          >
            <span className="ob-demo-check">
              {t.done && (
                <svg viewBox="0 0 16 16" fill="none">
                  <path d="M3 8l3.5 3.5L13 5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
            <span className={t.done ? "ob-demo-task-text-done" : ""}>{t.text}</span>
          </button>
        ))}
      </div>
      <div className="ob-demo-mini-city">
        {Array.from({ length: buildingCount }, (_, i) => (
          <div key={i} className="ob-demo-mini-bld" style={{ height: `${50 + i * 20}%` }} />
        ))}
        {buildingCount === 0 && <span className="ob-demo-hint">← Try checking a task!</span>}
      </div>
    </div>
  );
}

function CityDemo() {
  const [carPos, setCarPos] = useState(0);
  const rafRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    let pos = 0;
    function tick() {
      pos = (pos + 0.5) % 110;
      setCarPos(pos);
      rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, []);

  return (
    <div className="ob-demo ob-demo-explore">
      <div className="ob-demo-iso-city">
        {[65, 90, 50, 80, 55, 100, 70].map((h, i) => (
          <div
            key={i}
            className="ob-demo-iso-bld"
            style={{
              height: `${h}%`,
              background: `hsl(${150 + i * 12}, 55%, ${30 + i * 5}%)`,
            }}
          />
        ))}
      </div>
      <div className="ob-demo-road">
        <div
          className="ob-demo-car"
          style={{ left: `${carPos}%` }}
        >
          <svg viewBox="0 0 32 16" fill="none" width="32" height="16">
            <rect x="2" y="4" width="28" height="10" rx="3" fill="#10B981" />
            <path d="M8 4l3-4h10l3 4" fill="#059669" />
            <circle cx="8" cy="14" r="2.5" fill="#065F46" />
            <circle cx="24" cy="14" r="2.5" fill="#065F46" />
            <rect x="10" y="1" width="5" height="3" rx="0.5" fill="#D1FAE5" opacity="0.7" />
            <rect x="17" y="1" width="5" height="3" rx="0.5" fill="#D1FAE5" opacity="0.7" />
          </svg>
        </div>
      </div>
      <span className="ob-demo-label">Your city comes alive</span>
    </div>
  );
}

function FocusDemo() {
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef<number | undefined>(undefined);

  const toggle = () => {
    if (running) {
      clearInterval(intervalRef.current);
      setRunning(false);
    } else {
      setRunning(true);
      intervalRef.current = window.setInterval(() => {
        setProgress((p) => {
          if (p >= 100) {
            clearInterval(intervalRef.current);
            return 100;
          }
          return p + 2;
        });
      }, 60);
    }
  };

  useEffect(() => () => clearInterval(intervalRef.current), []);

  const circumference = 2 * Math.PI * 45;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <div className="ob-demo ob-demo-focus">
      <button type="button" className="ob-demo-timer" onClick={toggle}>
        <svg viewBox="0 0 100 100" className="ob-demo-ring">
          <circle cx="50" cy="50" r="45" fill="none" stroke="var(--line)" strokeWidth="6" />
          <circle
            cx="50" cy="50" r="45" fill="none"
            stroke="var(--accent)" strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 0.1s linear", transform: "rotate(-90deg)", transformOrigin: "center" }}
          />
        </svg>
        <span className="ob-demo-timer-text">
          {progress >= 100 ? "Done!" : running ? `${progress}%` : "Tap to start"}
        </span>
        {progress >= 100 && <span className="ob-demo-timer-emoji">🏙️</span>}
      </button>
      {!running && progress === 0 && (
        <span className="ob-demo-hint">Try the focus timer!</span>
      )}
      {progress >= 100 && (
        <span className="ob-demo-reward">+1 Building earned!</span>
      )}
    </div>
  );
}

const STEPS = [
  {
    title: "Welcome to Taskopia",
    subtitle: "The idea",
    desc: "Turn everyday work into a city.",
    notes: ["Tasks become buildings.", "Completed work grows the skyline.", "Everything is saved locally."],
    demo: <WelcomeDemo />,
  },
  {
    title: "Complete a task",
    subtitle: "Make progress",
    desc: "One checkmark. One landmark.",
    notes: ["Add tasks from Tasks.", "Set a size and district.", "Check it off to build."],
    demo: <TaskDemo />,
  },
  {
    title: "Explore",
    subtitle: "Enter the city",
    desc: "Your progress has a place.",
    notes: ["Open the City tab.", "Walk or enter human view.", "Switch between your cities."],
    demo: <CityDemo />,
  },
  {
    title: "Stay focused",
    subtitle: "Use Deep Focus",
    desc: "Focused sessions count too.",
    notes: ["Start a timer.", "Remove distractions.", "A finished session adds progress."],
    demo: <FocusDemo />,
  },
];

export default function Onboarding() {
  const dispatch = useStoreDispatch();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [animating, setAnimating] = useState(false);
  const [selectedWs, setSelectedWs] = useState<string | null>(null);
  const [sectionFilter, setSectionFilter] = useState<"all" | string>("all");
  const [showConfetti, setShowConfetti] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const filteredWorkspaces =
    sectionFilter === "all"
      ? FEATURED_WORKSPACES
      : FEATURED_WORKSPACES.filter((w) => w.section === sectionFilter);

  const goTo = useCallback(
    (next: number, dir: "next" | "prev") => {
      if (animating) return;
      setDirection(dir);
      setAnimating(true);
      setTimeout(() => {
        setStep(next);
        setAnimating(false);
      }, 280);
    },
    [animating]
  );

  function finish(wsId: string) {
    setShowConfetti(true);
    setTimeout(() => {
      dispatch({ type: "SET_SETTING", key: "onboarded", value: true });
      dispatch({ type: "PICK_WORKSPACE", id: wsId, fresh: true });
    }, 900);
  }

  function handleSkip() {
    dispatch({ type: "SET_SETTING", key: "onboarded", value: true });
    dispatch({ type: "PICK_WORKSPACE", id: "developer", fresh: true });
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight" || e.key === "Enter") {
        if (step < STEPS.length) goTo(step + 1, "next");
      } else if (e.key === "ArrowLeft") {
        if (step > 0) goTo(step - 1, "prev");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, goTo]);

  const progressPct = ((step) / STEPS.length) * 100;

  if (step < STEPS.length) {
    const s = STEPS[step];
    return (
      <div className="ob-backdrop">
        <Confetti active={showConfetti} />
        <div
          ref={cardRef}
          className={`ob-card ob-card-interactive ${animating ? (direction === "next" ? "ob-exit-left" : "ob-exit-right") : "ob-enter"}`}
          key={step}
        >
          <div className="ob-progress-bar-wrap">
            <div className="ob-progress-bar" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="ob-progress">
            {STEPS.map((_, i) => (
              <button
                key={i}
                type="button"
                className={`ob-progress-dot${i === step ? " active" : i < step ? " done" : ""}${i < step ? " clickable" : ""}`}
                onClick={() => i < step && goTo(i, "prev")}
                aria-label={`Step ${i + 1}`}
              />
            ))}
            <div className={`ob-progress-dot last${step >= STEPS.length ? " active" : ""}`} />
          </div>

          <div className="ob-note-sheet">
            <div className="ob-note-meta">
              <span>Taskopia guide</span>
              <span>Note {step + 1} / {STEPS.length}</span>
            </div>
            <div className="ob-note-layout">
              <div className="ob-note-copy">
                <span className="ob-subtitle">{s.subtitle}</span>
                <h2 className="ob-title">{s.title}</h2>
                <p className="ob-desc">{s.desc}</p>
                <ul className="ob-note-list">
                  {s.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
              <div className="ob-demo-wrap">{s.demo}</div>
            </div>
          </div>

          <div className="ob-actions">
            {step > 0 && (
              <button type="button" className="ob-skip" onClick={() => goTo(step - 1, "prev")}>
                ← Back
              </button>
            )}
            {step === 0 && (
              <button type="button" className="ob-skip" onClick={handleSkip}>
                Skip
              </button>
            )}
            <button
              type="button"
              className="build-btn ob-next"
              onClick={() => goTo(step + 1, "next")}
            >
              {step === STEPS.length - 1 ? "Choose your city →" : "Next →"}
            </button>
          </div>

          <div className="ob-keyboard-hint">
            Use <kbd>←</kbd> <kbd>→</kbd> arrow keys to navigate
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ob-backdrop">
      <Confetti active={showConfetti} />
      <div
        className={`ob-card ob-card-wide ob-card-interactive ${animating ? "ob-exit-left" : "ob-enter"}`}
        key="picker"
      >
        <div className="ob-progress-bar-wrap">
          <div className="ob-progress-bar" style={{ width: "100%" }} />
        </div>
        <div className="ob-progress">
          {STEPS.map((_, i) => (
            <button
              key={i}
              type="button"
              className="ob-progress-dot done clickable"
              onClick={() => goTo(i, "prev")}
              aria-label={`Step ${i + 1}`}
            />
          ))}
          <div className="ob-progress-dot last active" />
        </div>

        <div className="ob-picker-note">
          <span className="ob-subtitle">Final step</span>
          <h2 className="ob-title">Choose a city theme</h2>
          <p className="ob-desc">Pick a style. Change it anytime.</p>
        </div>

        <div className="ob-section-tabs">
          <button
            type="button"
            className={`ob-tab${sectionFilter === "all" ? " active" : ""}`}
            onClick={() => setSectionFilter("all")}
          >
            All
          </button>
          {WORKSPACE_SECTIONS.filter((sec) => FEATURED_WORKSPACES.some((ws) => ws.section === sec.id)).map((sec) => (
            <button
              key={sec.id}
              type="button"
              className={`ob-tab${sectionFilter === sec.id ? " active" : ""}`}
              onClick={() => setSectionFilter(sec.id)}
            >
              {sec.label}
            </button>
          ))}
        </div>

        <div className="ob-ws-grid">
          {filteredWorkspaces.map((ws) => (
            <button
              key={ws.id}
              type="button"
              className={`ob-ws-card${selectedWs === ws.id ? " selected" : ""}`}
              onClick={() => setSelectedWs(ws.id)}
            >
              <span className="ob-ws-swatches">
                {ws.palette.map((c, i) => (
                  <i key={i} style={{ background: c }} />
                ))}
              </span>
              <strong>{ws.city}</strong>
              <span className="ob-ws-role">{ws.role}</span>
            </button>
          ))}
        </div>

        <div className="ob-actions">
          <button type="button" className="ob-skip" onClick={() => goTo(STEPS.length - 1, "prev")}>
            ← Back
          </button>
          <button
            type="button"
            className="build-btn ob-next"
            disabled={!selectedWs}
            onClick={() => selectedWs && finish(selectedWs)}
          >
            Start Building →
          </button>
        </div>
      </div>
    </div>
  );
}
