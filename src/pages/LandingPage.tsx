import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../store";
import { WORKSPACES, WORKSPACE_SECTIONS, BUILDING_PRESETS } from "../constants";
import BuildingPreview3D from "../components/BuildingPreview3D";
import type { Workspace } from "../types";

export default function LandingPage() {
  const { state, dispatch } = useStore();
  const navigate = useNavigate();
  const [selectedWs, setSelectedWs] = useState(state.workspace || "developer");
  const [sectionFilter, setSectionFilter] = useState<"all" | Workspace["section"]>("all");

  const activeWs = WORKSPACES.find((w) => w.id === selectedWs) || WORKSPACES[0];
  const hasStarted = Boolean(state.workspace);
  const filteredWorkspaces = sectionFilter === "all"
    ? WORKSPACES
    : WORKSPACES.filter((w) => w.section === sectionFilter);
  const heroPreviewList = sectionFilter === "all" ? WORKSPACES.slice(0, 6) : filteredWorkspaces;

  function startWithWorkspace(wsId: string) {
    if (state.workspace === wsId) {
      navigate("/");
      return;
    }
    dispatch({ type: "PICK_WORKSPACE", id: wsId, fresh: !state.workspace });
    navigate("/");
  }

  function scrollToSection(e: React.MouseEvent, id: string) {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="landing-page">
      <header className="lp-nav-wrap">
        <nav className="lp-nav" aria-label="Primary">
          <div className="lp-brand">
            <div className="lp-logo" aria-hidden="true">
              <svg viewBox="0 0 48 48" fill="none">
                <rect x="16" y="8" width="16" height="36" rx="2" fill="#10B981"/>
                <rect x="19" y="12" width="4" height="4" rx="0.5" fill="#D1FAE5"/>
                <rect x="25" y="12" width="4" height="4" rx="0.5" fill="#D1FAE5"/>
                <rect x="19" y="19" width="4" height="4" rx="0.5" fill="#D1FAE5"/>
                <rect x="25" y="19" width="4" height="4" rx="0.5" fill="#D1FAE5"/>
                <rect x="19" y="26" width="4" height="4" rx="0.5" fill="#D1FAE5"/>
                <rect x="25" y="26" width="4" height="4" rx="0.5" fill="#D1FAE5"/>
                <rect x="21" y="35" width="6" height="9" rx="1" fill="#065F46"/>
                <rect x="4" y="22" width="12" height="22" rx="2" fill="#059669"/>
                <rect x="6" y="25" width="3.5" height="3.5" rx="0.5" fill="#D1FAE5"/>
                <rect x="10.5" y="25" width="3.5" height="3.5" rx="0.5" fill="#D1FAE5"/>
                <rect x="6" y="31" width="3.5" height="3.5" rx="0.5" fill="#D1FAE5"/>
                <rect x="10.5" y="31" width="3.5" height="3.5" rx="0.5" fill="#D1FAE5"/>
                <rect x="32" y="16" width="12" height="28" rx="2" fill="#059669"/>
                <rect x="34" y="19" width="3.5" height="3.5" rx="0.5" fill="#D1FAE5"/>
                <rect x="38.5" y="19" width="3.5" height="3.5" rx="0.5" fill="#D1FAE5"/>
                <rect x="34" y="25" width="3.5" height="3.5" rx="0.5" fill="#D1FAE5"/>
                <rect x="38.5" y="25" width="3.5" height="3.5" rx="0.5" fill="#D1FAE5"/>
                <rect x="34" y="31" width="3.5" height="3.5" rx="0.5" fill="#D1FAE5"/>
                <rect x="38.5" y="31" width="3.5" height="3.5" rx="0.5" fill="#D1FAE5"/>
                <rect x="23" y="2" width="2" height="6" rx="1" fill="#10B981"/>
                <circle cx="24" cy="2" r="1.5" fill="#34D399"/>
                <rect x="0" y="44" width="48" height="4" rx="2" fill="#065F46"/>
              </svg>
            </div>
            <span>Taskopia</span>
          </div>

          <div className="lp-nav-links">
            <a href="#how" onClick={(e) => scrollToSection(e, "how")}>How it works</a>
            <a href="#styles" onClick={(e) => scrollToSection(e, "styles")}>City styles</a>
          </div>

          <div className="lp-nav-actions">
            <button
              type="button"
              className="ghost lp-theme-btn"
              onClick={() => dispatch({ type: "SET_SETTING", key: "night", value: !state.settings.night })}
              aria-label="Toggle night mode"
              title="Toggle theme"
            >
              {state.settings.night ? "Light" : "Night"}
            </button>
            <button
              type="button"
              className="build-btn"
              onClick={() => startWithWorkspace(selectedWs)}
            >
              {hasStarted ? "Open App →" : "Start Building →"}
            </button>
          </div>
        </nav>
      </header>

      <main className="lp-main">
        {/* Hero */}
        <section className="lp-hero">
          <div className="lp-hero-copy">
            <span className="lp-pill">
              <span className="lp-pill-dot" />
              Local-first · 3D City · No account needed
            </span>
            <h1>Finish tasks. Grow a living 3D city.</h1>
            <p className="lp-lead">
              Every task you complete raises a procedural 3D landmark in your personal world — simple to start, saved locally in your browser.
            </p>
            <div className="lp-hero-cta">
              <button
                type="button"
                className="build-btn lp-cta-primary"
                onClick={() => startWithWorkspace(selectedWs)}
              >
                {hasStarted ? "Continue Building →" : "Start Building — Free"}
              </button>
              <a href="#how" className="ghost lp-cta-secondary" onClick={(e) => scrollToSection(e, "how")}>
                See how it works
              </a>
            </div>
            <p className="lp-reassure">
              Starts in one click · 12 section-based city themes · Switch anytime
            </p>
          </div>

          <div className="lp-hero-preview glass">
            <div className="lp-preview-top">
              <div>
                <span className="lp-preview-kicker">Interactive 3D Preview</span>
                <strong>{activeWs.city}</strong>
              </div>
              <span className="badge">{activeWs.role}</span>
            </div>
            <BuildingPreview3D
              category="office"
              size="large"
              custom={BUILDING_PRESETS[0].custom}
              seed={42}
              height={280}
              workspaceId={selectedWs}
            />
            <div className="lp-style-pills" role="group" aria-label="Preview city style">
              {heroPreviewList.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  className={`lp-style-pill${selectedWs === ws.id ? " active" : ""}`}
                  onClick={() => setSelectedWs(ws.id)}
                >
                  <i style={{ background: ws.palette[2] }} />
                  {ws.city}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="lp-section">
          <div className="lp-section-head">
            <span className="lp-eyebrow">How it works</span>
            <h2>Three simple steps to build momentum.</h2>
          </div>
          <div className="lp-steps">
            <article className="lp-step glass">
              <span className="lp-step-num">1</span>
              <h3>Add a task</h3>
              <p>Type what you want to get done in plain words — keep it simple and focused.</p>
            </article>
            <article className="lp-step glass">
              <span className="lp-step-num">2</span>
              <h3>Check it off</h3>
              <p>Complete a to-do from your queue or finish a Deep Focus timer session.</p>
            </article>
            <article className="lp-step glass">
              <span className="lp-step-num">3</span>
              <h3>Watch your city grow</h3>
              <p>Each task builds into its themed district — Downtown, Residential, Bistro, Greenbelt, or Transit.</p>
            </article>
          </div>
        </section>

        {/* City styles by section */}
        <section id="styles" className="lp-section">
          <div className="lp-section-head">
            <span className="lp-eyebrow">12 theme cities by section</span>
            <h2>Pick a world tailored to your section.</h2>
            <p className="lp-section-sub">
              Choose a theme from Work & Tech, Creative & Study, Health & Lifestyle, or Nature & Exploration. Click any card to jump right in.
            </p>
          </div>

          <div className="lp-section-tabs" role="tablist" aria-label="Filter theme cities by section">
            <button
              type="button"
              role="tab"
              aria-selected={sectionFilter === "all"}
              className={`lp-section-tab${sectionFilter === "all" ? " active" : ""}`}
              onClick={() => setSectionFilter("all")}
            >
              All ({WORKSPACES.length})
            </button>
            {WORKSPACE_SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                role="tab"
                aria-selected={sectionFilter === sec.id}
                className={`lp-section-tab${sectionFilter === sec.id ? " active" : ""}`}
                onClick={() => {
                  setSectionFilter(sec.id);
                  const firstInSec = WORKSPACES.find((w) => w.section === sec.id);
                  if (firstInSec) setSelectedWs(firstInSec.id);
                }}
              >
                {sec.label}
              </button>
            ))}
          </div>

          <div className="lp-ws-grid">
            {filteredWorkspaces.map((ws) => {
              const secLabel = WORKSPACE_SECTIONS.find((s) => s.id === ws.section)?.label || ws.section;
              return (
                <button
                  key={ws.id}
                  type="button"
                  className="lp-ws-card glass"
                  onClick={() => startWithWorkspace(ws.id)}
                >
                  <div className="lp-ws-top">
                    <span className="lp-ws-role">{secLabel} · {ws.role}</span>
                    <span className="lp-ws-swatches">
                      {ws.palette.map((c, i) => (
                        <i key={i} style={{ background: c }} />
                      ))}
                    </span>
                  </div>
                  <strong>{ws.city}</strong>
                  <p>{ws.desc}</p>
                  <span className="lp-ws-go">Start with {ws.city} →</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="lp-cta-banner glass">
          <div>
            <h2>Ready to build your first landmark?</h2>
            <p>Start with one task today. Everything stays private in your browser.</p>
          </div>
          <button
            type="button"
            className="build-btn lp-cta-primary"
            onClick={() => startWithWorkspace(selectedWs)}
          >
            {hasStarted ? "Open Dashboard →" : "Launch Taskopia →"}
          </button>
        </section>
      </main>

      <footer className="lp-footer">
        <span>Taskopia — Your productivity builds a living city.</span>
        <span>Local-first · Saved in browser</span>
      </footer>
    </div>
  );
}
