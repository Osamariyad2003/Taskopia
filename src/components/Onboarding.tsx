import { useState } from "react";
import { useStore } from "../store";
import { WORKSPACES, WORKSPACE_SECTIONS } from "../constants";

const STEPS = [
  {
    title: "Welcome to Taskopia",
    subtitle: "Your tasks build a living 3D city",
    desc: "Every task you complete becomes a unique 3D building in your personal city. The more productive you are, the bigger your city grows.",
    icon: (
      <svg viewBox="0 0 48 48" fill="none" className="ob-hero-icon">
        <rect x="16" y="8" width="16" height="36" rx="2" fill="#10B981"/>
        <rect x="19" y="12" width="4" height="4" rx="0.5" fill="#D1FAE5"/>
        <rect x="25" y="12" width="4" height="4" rx="0.5" fill="#D1FAE5"/>
        <rect x="19" y="19" width="4" height="4" rx="0.5" fill="#D1FAE5"/>
        <rect x="25" y="19" width="4" height="4" rx="0.5" fill="#D1FAE5"/>
        <rect x="4" y="22" width="12" height="22" rx="2" fill="#059669"/>
        <rect x="32" y="16" width="12" height="28" rx="2" fill="#059669"/>
        <rect x="0" y="44" width="48" height="4" rx="2" fill="#065F46"/>
      </svg>
    ),
  },
  {
    title: "Add & Complete Tasks",
    subtitle: "Simple and focused",
    desc: "Add tasks from the dashboard or tasks page. Check them off when done — each completed task spawns a building in your city.",
    icon: (
      <svg viewBox="0 0 48 48" fill="none" className="ob-hero-icon">
        <rect x="6" y="6" width="36" height="36" rx="8" fill="#10B981" opacity="0.15"/>
        <path d="M16 24l5 5 11-11" stroke="#10B981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
  },
  {
    title: "Explore Your City",
    subtitle: "Walk around or drive",
    desc: "Visit the City tab to see your 3D world. You can even hop into a car and cruise through the streets you built!",
    icon: (
      <svg viewBox="0 0 48 48" fill="none" className="ob-hero-icon">
        <rect x="4" y="20" width="40" height="16" rx="4" fill="#10B981"/>
        <circle cx="14" cy="36" r="4" fill="#065F46"/><circle cx="34" cy="36" r="4" fill="#065F46"/>
        <circle cx="14" cy="36" r="2" fill="#D1FAE5"/><circle cx="34" cy="36" r="2" fill="#D1FAE5"/>
        <path d="M12 20l4-10h16l4 10" stroke="#059669" strokeWidth="2"/>
        <rect x="16" y="13" width="6" height="7" rx="1" fill="#D1FAE5" opacity="0.6"/>
        <rect x="26" y="13" width="6" height="7" rx="1" fill="#D1FAE5" opacity="0.6"/>
      </svg>
    ),
  },
  {
    title: "Stay Focused",
    subtitle: "Deep Focus timer",
    desc: "Use the Focus tab for Pomodoro-style sessions with ambient sounds. Completed sessions also add buildings to your city.",
    icon: (
      <svg viewBox="0 0 48 48" fill="none" className="ob-hero-icon">
        <circle cx="24" cy="24" r="20" fill="#10B981" opacity="0.15"/>
        <circle cx="24" cy="24" r="16" stroke="#10B981" strokeWidth="2.5"/>
        <line x1="24" y1="12" x2="24" y2="24" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round"/>
        <line x1="24" y1="24" x2="32" y2="28" stroke="#059669" strokeWidth="2.5" strokeLinecap="round"/>
        <circle cx="24" cy="24" r="2.5" fill="#10B981"/>
      </svg>
    ),
  },
];

export default function Onboarding() {
  const { dispatch } = useStore();
  const [step, setStep] = useState(0);
  const [selectedWs, setSelectedWs] = useState<string | null>(null);
  const [sectionFilter, setSectionFilter] = useState<"all" | string>("all");

  const filteredWorkspaces = sectionFilter === "all"
    ? WORKSPACES
    : WORKSPACES.filter((w) => w.section === sectionFilter);

  function finish(wsId: string) {
    dispatch({ type: "SET_SETTING", key: "onboarded", value: true });
    dispatch({ type: "PICK_WORKSPACE", id: wsId, fresh: true });
  }

  function handleSkip() {
    dispatch({ type: "SET_SETTING", key: "onboarded", value: true });
    dispatch({ type: "PICK_WORKSPACE", id: "developer", fresh: true });
  }

  if (step < STEPS.length) {
    const s = STEPS[step];
    return (
      <div className="ob-backdrop">
        <div className="ob-card">
          <div className="ob-progress">
            {STEPS.map((_, i) => (
              <div key={i} className={`ob-progress-dot${i === step ? " active" : i < step ? " done" : ""}`} />
            ))}
            <div className="ob-progress-dot last" />
          </div>

          <div className="ob-icon-wrap">{s.icon}</div>
          <h2 className="ob-title">{s.title}</h2>
          <span className="ob-subtitle">{s.subtitle}</span>
          <p className="ob-desc">{s.desc}</p>

          <div className="ob-actions">
            <button type="button" className="ob-skip" onClick={handleSkip}>Skip</button>
            <button type="button" className="build-btn ob-next" onClick={() => setStep(step + 1)}>
              {step === STEPS.length - 1 ? "Choose your city →" : "Next →"}
            </button>
          </div>

          <span className="ob-step-label">Step {step + 1} of {STEPS.length + 1}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="ob-backdrop">
      <div className="ob-card ob-card-wide">
        <div className="ob-progress">
          {STEPS.map((_, i) => (
            <div key={i} className="ob-progress-dot done" />
          ))}
          <div className="ob-progress-dot last active" />
        </div>

        <h2 className="ob-title">Pick your city theme</h2>
        <p className="ob-desc">Each theme gives your city a unique look. You can always change it later.</p>

        <div className="ob-section-tabs">
          <button
            type="button"
            className={`ob-tab${sectionFilter === "all" ? " active" : ""}`}
            onClick={() => setSectionFilter("all")}
          >
            All
          </button>
          {WORKSPACE_SECTIONS.map((sec) => (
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
          <button type="button" className="ob-skip" onClick={() => setStep(step - 1)}>← Back</button>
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
