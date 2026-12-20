import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../store";
import { WORKSPACES, WORKSPACE_SECTIONS, BUILDING_PRESETS } from "../constants";
import BuildingPreview3D from "../components/BuildingPreview3D";
import type { Workspace } from "../types";

function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { el.classList.add("lp-visible"); obs.unobserve(el); } },
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return ref;
}

function RevealSection({ className = "", children }: { className?: string; children: React.ReactNode }) {
  const ref = useReveal();
  return <div ref={ref} className={`lp-reveal ${className}`}>{children}</div>;
}

const TESTIMONIALS = [
  { text: "I never thought a task app could feel this rewarding. Watching my city grow is genuinely addictive.", name: "Alex K.", role: "Software Engineer" },
  { text: "The 3D city is my favorite productivity trick. I actually look forward to checking things off now.", name: "Priya M.", role: "Design Lead" },
  { text: "Local-first won me over. No sign-ups, no data mining — just me and my city.", name: "Jordan L.", role: "Freelance Writer" },
];

export default function LandingPage() {
  const { state, dispatch } = useStore();
  const navigate = useNavigate();
  const [selectedWs, setSelectedWs] = useState(state.workspace || "developer");
  const [sectionFilter, setSectionFilter] = useState<"all" | Workspace["section"]>("all");
  const [activeTestimonial, setActiveTestimonial] = useState(0);

  const activeWs = WORKSPACES.find((w) => w.id === selectedWs) || WORKSPACES[0];
  const hasStarted = Boolean(state.workspace);
  const filteredWorkspaces = sectionFilter === "all"
    ? WORKSPACES
    : WORKSPACES.filter((w) => w.section === sectionFilter);
  const heroPreviewList = sectionFilter === "all" ? WORKSPACES.slice(0, 6) : filteredWorkspaces;

  useEffect(() => {
    const t = setInterval(() => setActiveTestimonial((p) => (p + 1) % TESTIMONIALS.length), 5000);
    return () => clearInterval(t);
  }, []);

  function startWithWorkspace(wsId: string) {
    if (state.workspace === wsId) { navigate("/"); return; }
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
            <a href="#features" onClick={(e) => scrollToSection(e, "features")}>Features</a>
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
              {state.settings.night ? "☀️" : "🌙"}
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
        {/* Hero with animated gradient bg */}
        <section className="lp-hero">
          <div className="lp-hero-glow" aria-hidden="true" />
          <div className="lp-hero-copy">
            <span className="lp-pill">
              <span className="lp-pill-dot" />
              Local-first · 3D City · No account needed
            </span>
            <h1>
              Finish tasks.<br />
              <span className="lp-hero-gradient">Grow a living 3D&nbsp;city.</span>
            </h1>
            <p className="lp-lead">
              Every task you complete raises a procedural 3D landmark in your personal world — simple to start, saved locally in your browser.
            </p>
            <div className="lp-hero-cta">
              <button
                type="button"
                className="build-btn lp-cta-primary lp-btn-glow"
                onClick={() => startWithWorkspace(selectedWs)}
              >
                {hasStarted ? "Continue Building →" : "Start Building — Free"}
              </button>
              <a href="#how" className="ghost lp-cta-secondary" onClick={(e) => scrollToSection(e, "how")}>
                See how it works ↓
              </a>
            </div>
            <p className="lp-reassure">
              <svg viewBox="0 0 16 16" fill="none" width="14" height="14" style={{verticalAlign: "text-bottom"}}>
                <path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm3.3 5.7-4 4a.5.5 0 0 1-.7 0l-2-2a.5.5 0 0 1 .7-.7L7 9.6l3.6-3.6a.5.5 0 0 1 .7.7Z" fill="currentColor" opacity="0.5"/>
              </svg>
              {" "}No sign-up required · 12 city themes · Switch anytime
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
        <RevealSection>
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
        </RevealSection>

        {/* How it works */}
        <RevealSection>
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
        </RevealSection>

        {/* Evolution visual */}
        <RevealSection>
          <section className="lp-evolution">
            <div className="lp-evo-track">
              {["1 task", "5 tasks", "15 tasks", "50+ tasks"].map((label, i) => (
                <div key={label} className="lp-evo-stage">
                  <div className="lp-evo-bar" style={{ height: `${24 + i * 28}px` }} />
                  <div className="lp-evo-buildings" aria-hidden="true">
                    {Array.from({ length: i + 1 }, (_, j) => (
                      <div key={j} className="lp-evo-building" style={{ height: `${16 + j * 12 + i * 8}px`, animationDelay: `${j * 0.1}s` }} />
                    ))}
                  </div>
                  <span className="lp-evo-label">{label}</span>
                  <span className="lp-evo-desc">
                    {["A single landmark", "A small block", "A neighborhood", "A thriving metropolis"][i]}
                  </span>
                </div>
              ))}
            </div>
            <p className="lp-evo-caption">Your productivity literally shapes the skyline.</p>
          </section>
        </RevealSection>

        {/* Features */}
        <RevealSection>
          <section id="features" className="lp-section">
            <div className="lp-section-head">
              <span className="lp-eyebrow">Features</span>
              <h2>Everything you need to stay productive.</h2>
              <p className="lp-section-sub">Built for focus, powered by fun. Every feature serves your flow.</p>
            </div>
            <div className="lp-features-grid">
              <div className="lp-feature glass">
                <div className="lp-feature-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                </div>
                <h3>Deep Focus Timer</h3>
                <p>Pomodoro-style sessions with ambient sounds to keep you in flow state.</p>
              </div>
              <div className="lp-feature glass lp-feature-accent">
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
              <div className="lp-feature glass lp-feature-accent">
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
              <div className="lp-feature glass lp-feature-accent">
                <div className="lp-feature-icon accent">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
                </div>
                <h3>Analytics Dashboard</h3>
                <p>Track streaks, completion rates, and category breakdowns to stay motivated.</p>
              </div>
            </div>
          </section>
        </RevealSection>

        {/* Testimonials */}
        <RevealSection>
          <section className="lp-testimonials">
            <div className="lp-section-head">
              <span className="lp-eyebrow">What people say</span>
              <h2>Loved by productive people.</h2>
            </div>
            <div className="lp-testimonial-carousel">
              {TESTIMONIALS.map((t, i) => (
                <blockquote key={i} className={`lp-testimonial glass${i === activeTestimonial ? " active" : ""}`}>
                  <div className="lp-testimonial-stars" aria-label="5 stars">★★★★★</div>
                  <p>"{t.text}"</p>
                  <footer>
                    <div className="lp-testimonial-avatar">{t.name[0]}</div>
                    <div>
                      <strong>{t.name}</strong>
                      <span>{t.role}</span>
                    </div>
                  </footer>
                </blockquote>
              ))}
            </div>
            <div className="lp-testimonial-dots">
              {TESTIMONIALS.map((_, i) => (
                <button key={i} type="button" className={`lp-dot${i === activeTestimonial ? " active" : ""}`} onClick={() => setActiveTestimonial(i)} aria-label={`Testimonial ${i + 1}`} />
              ))}
            </div>
          </section>
        </RevealSection>

        {/* City styles by section */}
        <RevealSection>
          <section id="styles" className="lp-section">
            <div className="lp-section-head">
              <span className="lp-eyebrow">12 theme cities by section</span>
              <h2>Pick a world tailored to your style.</h2>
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
        </RevealSection>

        {/* Bottom CTA */}
        <section className="lp-cta-banner glass">
          <div className="lp-cta-banner-glow" aria-hidden="true" />
          <div>
            <h2>Ready to build your first landmark?</h2>
            <p>Start with one task today. Everything stays private in your browser.</p>
          </div>
          <button
            type="button"
            className="build-btn lp-cta-primary lp-btn-glow"
            onClick={() => startWithWorkspace(selectedWs)}
          >
            {hasStarted ? "Open Dashboard →" : "Launch Taskopia →"}
          </button>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-footer-top">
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
          <p>Your productivity builds a living city.<br/>Local-first, private, and free forever.</p>
        </div>
        <div className="lp-footer-bottom">
          <div className="lp-footer-links">
            <a href="#how" onClick={(e) => scrollToSection(e, "how")}>How it works</a>
            <a href="#features" onClick={(e) => scrollToSection(e, "features")}>Features</a>
            <a href="#styles" onClick={(e) => scrollToSection(e, "styles")}>City styles</a>
          </div>
          <span className="lp-footer-copy">&copy; {new Date().getFullYear()} Taskopia. Built with love.</span>
        </div>
      </footer>
    </div>
  );
}
