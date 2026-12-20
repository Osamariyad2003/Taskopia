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

        {/* Stats strip */}
        <section className="lp-stats-strip">
          <div className="lp-stat">
            <strong>12</strong>
            <span>City Themes</span>
          </div>
          <div className="lp-stat-divider" />
          <div className="lp-stat">
            <strong>5</strong>
            <span>Districts</span>
          </div>
          <div className="lp-stat-divider" />
          <div className="lp-stat">
            <strong>100%</strong>
            <span>Private</span>
          </div>
          <div className="lp-stat-divider" />
          <div className="lp-stat">
            <strong>Free</strong>
            <span>Forever</span>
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
              <div className="lp-step-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" />
                </svg>
              </div>
              <span className="lp-step-num">1</span>
              <h3>Add a task</h3>
              <p>Type what you want to get done in plain words — keep it simple and focused.</p>
            </article>
            <article className="lp-step glass">
              <div className="lp-step-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <span className="lp-step-num">2</span>
              <h3>Check it off</h3>
              <p>Complete a to-do from your queue or finish a Deep Focus timer session.</p>
            </article>
            <article className="lp-step glass">
              <div className="lp-step-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
                </svg>
              </div>
              <span className="lp-step-num">3</span>
              <h3>Watch your city grow</h3>
              <p>Each task builds into its themed district — Downtown, Residential, Bistro, Greenbelt, or Transit.</p>
            </article>
          </div>
        </section>

        {/* Features */}
        <section className="lp-section">
          <div className="lp-section-head">
            <span className="lp-eyebrow">Features</span>
            <h2>Everything you need to stay productive.</h2>
          </div>
          <div className="lp-features-grid">
            <div className="lp-feature glass">
              <div className="lp-feature-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              </div>
              <h3>Deep Focus Timer</h3>
              <p>Pomodoro-style sessions with ambient sounds to keep you in flow state.</p>
            </div>
            <div className="lp-feature glass">
              <div className="lp-feature-icon accent">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
              </div>
              <h3>3D Procedural City</h3>
              <p>Every building is unique — shaped by your task size, category, and workspace theme.</p>
            </div>
            <div className="lp-feature glass">
              <div className="lp-feature-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              </div>
              <h3>Notion Sync</h3>
              <p>Connect your Notion workspace and sync tasks bi-directionally.</p>
            </div>
            <div className="lp-feature glass">
              <div className="lp-feature-icon accent">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              </div>
              <h3>Local-first Privacy</h3>
              <p>All data stays in your browser. No tracking, no cloud dependency.</p>
            </div>
            <div className="lp-feature glass">
              <div className="lp-feature-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
              </div>
              <h3>Drive Your City</h3>
              <p>Hop in a sports car and cruise through the city you built, with drift physics and engine sounds.</p>
            </div>
            <div className="lp-feature glass">
              <div className="lp-feature-icon accent">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
              </div>
              <h3>Analytics Dashboard</h3>
              <p>Track streaks, completion rates, and category breakdowns to stay motivated.</p>
            </div>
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
        <div className="lp-footer-brand">
          <div className="lp-logo" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none">
              <rect x="16" y="8" width="16" height="36" rx="2" fill="#10B981"/>
              <rect x="19" y="12" width="4" height="4" rx="0.5" fill="#D1FAE5"/>
              <rect x="25" y="12" width="4" height="4" rx="0.5" fill="#D1FAE5"/>
              <rect x="4" y="22" width="12" height="22" rx="2" fill="#059669"/>
              <rect x="32" y="16" width="12" height="28" rx="2" fill="#059669"/>
              <rect x="0" y="44" width="48" height="4" rx="2" fill="#065F46"/>
            </svg>
          </div>
          <span>Taskopia</span>
        </div>
        <p>Your productivity builds a living city. Local-first, private, and free forever.</p>
        <div className="lp-footer-links">
          <a href="#how" onClick={(e) => scrollToSection(e, "how")}>How it works</a>
          <a href="#styles" onClick={(e) => scrollToSection(e, "styles")}>City styles</a>
        </div>
      </footer>
    </div>
  );
}
