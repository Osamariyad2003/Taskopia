import { useState, useEffect, useMemo } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { UserButton } from "@clerk/react";
import { useStore, useBuildTask } from "../store";
import { useToast } from "../ToastContext";
import { usePhoneView } from "../PhoneViewContext";
import { useNotionSync } from "../hooks/useNotionSync";
import { getWorkspace, getLevel, getActiveCity } from "../utils";
import { WORKSPACES, WORKSPACE_SECTIONS, CATEGORIES } from "../constants";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import BuildingCustomizer from "./BuildingCustomizer";
import CommandPalette from "./CommandPalette";
import CreateCityModal from "./CreateCityModal";
import NotionPagePickerModal from "./NotionPagePickerModal";
import type { BuildingBlueprint } from "../types";

const SIDEBAR_KEY = "taskopia_sidebar_collapsed";

export default function Layout() {
  const { state, dispatch } = useStore();
  const buildTask = useBuildTask();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { isPhoneView, isSmallScreen, phonePreview, togglePhonePreview, setPhonePreview } = usePhoneView();
  const { sync: notionSync, syncing: notionSyncing, isConnected: notionConnected } = useNotionSync();

  const ws = getWorkspace(state.workspace);
  const activeCity = getActiveCity(state);
  const lvl = getLevel(state.taskCount);

  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(SIDEBAR_KEY) === "1"; } catch { return false; }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [wsMenuOpen, setWsMenuOpen] = useState(false);
  const [secPages, setSecPages] = useState(true);
  const [secBlueprints, setSecBlueprints] = useState(() => state.built.length > 0);
  const [secDistricts, setSecDistricts] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [customizerBp, setCustomizerBp] = useState<BuildingBlueprint | null | "blank">(null);
  const [createCityOpen, setCreateCityOpen] = useState(false);
  const [notionPickerOpen, setNotionPickerOpen] = useState(false);

  const effectiveCollapsed = collapsed && !isPhoneView;
  const isCityRoute = location.pathname === "/city";

  useEffect(() => {
    if (!isPhoneView) setMobileOpen(false);
  }, [isPhoneView]);

  useEffect(() => {
    try { localStorage.setItem(SIDEBAR_KEY, collapsed ? "1" : "0"); } catch { /* ignore */ }
  }, [collapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdkOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key === "\\") {
        e.preventDefault();
        setCollapsed((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openTodoCount = useMemo(
    () => state.todos.filter((t) => t.status !== "done").length,
    [state.todos],
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of CATEGORIES) map[c] = 0;
    for (const b of state.built) {
      const cat = b.category || "office";
      map[cat] = (map[cat] || 0) + 1;
    }
    return map;
  }, [state.built]);

  return (
    <div className={`app-shell${phonePreview && !isSmallScreen ? " phone-shell-stage" : ""}`}>
      {phonePreview && !isSmallScreen && (
        <div className="phone-stage-bar">
          <span className="phone-stage-badge">📱 Phone App View (390×844)</span>
          <button
            type="button"
            className="phone-stage-exit"
            onClick={() => setPhonePreview(false)}
          >
            Exit Phone View
          </button>
        </div>
      )}
      <div className={`app-layout${effectiveCollapsed ? " sidebar-collapsed" : ""}${isPhoneView ? " is-phone-app" : ""}`}>
        {mobileOpen && <div className="notion-backdrop" onClick={() => setMobileOpen(false)} />}

      <aside className={`notion-sidebar${effectiveCollapsed ? " collapsed" : ""}${mobileOpen ? " mobile-open" : ""}`}>
        {/* Top Workspace Switcher */}
        <div className="ns-top">
          <button
            type="button"
            className="ns-ws-btn"
            onClick={() => setWsMenuOpen((v) => !v)}
            title={activeCity ? `${activeCity.name} (${ws?.city || ""})` : "Workspace"}
          >
            <div className="ns-ws-avatar" style={{ background: ws?.palette[2] || "#7ee0b1" }}>
              {(activeCity?.name || ws?.city || "T").charAt(0).toUpperCase()}
            </div>
            {!effectiveCollapsed && (
              <>
                <div className="ns-ws-meta">
                  <span className="ns-ws-name">{activeCity?.name || ws?.city || "Taskopia"}</span>
                  <span className="ns-ws-role">
                    {ws?.city || "City"}{state.cities.length > 1 ? ` · ${state.cities.length} cities` : ""}
                  </span>
                </div>
                <svg className="ns-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </>
            )}
          </button>

          <button
            type="button"
            className="ns-collapse-btn"
            onClick={() => setCollapsed((v) => !v)}
            title={effectiveCollapsed ? "Expand sidebar (Ctrl+\\)" : "Collapse sidebar (Ctrl+\\)"}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="16" height="16">
              {effectiveCollapsed ? (
                <polyline points="9 18 15 12 9 6" />
              ) : (
                <polyline points="15 18 9 12 15 6" />
              )}
            </svg>
          </button>

          <button
            type="button"
            className="ns-mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="16" height="16">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          {wsMenuOpen && (
            <div className="ns-ws-popover" onMouseLeave={() => setWsMenuOpen(false)}>
              <div className="ns-popover-title-row">
                <span className="ns-popover-title">Your Cities ({state.cities.length})</span>
                <button
                  type="button"
                  className="ns-popover-new-btn"
                  onClick={() => {
                    setWsMenuOpen(false);
                    setMobileOpen(false);
                    setCreateCityOpen(true);
                  }}
                >
                  + New City
                </button>
              </div>
              {state.cities.map((city) => {
                const cWs = getWorkspace(city.workspace);
                return (
                  <button
                    key={city.id}
                    type="button"
                    className={`ns-popover-item${city.id === state.activeCityId ? " active" : ""}`}
                    onClick={() => {
                      dispatch({ type: "SWITCH_CITY", id: city.id });
                      setWsMenuOpen(false);
                      setMobileOpen(false);
                      toast(`Opened "${city.name}"`, "ok");
                    }}
                  >
                    <span className="ns-pop-dot" style={{ background: cWs?.palette[2] || "#7ee0b1" }} />
                    <div className="ns-pop-text">
                      <strong>{city.name}</strong>
                      <span>{cWs?.city || city.workspace} · {city.built.length} built</span>
                    </div>
                    {city.id === state.activeCityId && <span className="ns-pop-check">✓</span>}
                  </button>
                );
              })}

              <div className="ns-popover-sep" />
              <div className="ns-popover-title">Change Current City Theme</div>
              {WORKSPACE_SECTIONS.map((sec) => (
                <div key={sec.id}>
                  <div className="ns-popover-sec">{sec.label}</div>
                  {WORKSPACES.filter((item) => item.section === sec.id).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`ns-popover-item${item.id === state.workspace ? " active" : ""}`}
                      onClick={() => {
                        dispatch({ type: "PICK_WORKSPACE", id: item.id });
                        setWsMenuOpen(false);
                        setMobileOpen(false);
                        toast(`Switched to ${item.city}`, "ok");
                      }}
                    >
                      <span className="ns-pop-dot" style={{ background: item.palette[2] }} />
                      <div className="ns-pop-text">
                        <strong>{item.city}</strong>
                        <span>{item.role}</span>
                      </div>
                      {item.id === state.workspace && <span className="ns-pop-check">✓</span>}
                    </button>
                  ))}
                </div>
              ))}
              <div className="ns-popover-sep" />
              <button
                type="button"
                className="ns-popover-item"
                onClick={() => { setWsMenuOpen(false); setMobileOpen(false); navigate("/welcome"); }}
              >
                <span>Landing Page</span>
              </button>
              <button
                type="button"
                className="ns-popover-item"
                onClick={() => { setWsMenuOpen(false); setMobileOpen(false); navigate("/settings"); }}
              >
                <span>Workspace Settings</span>
              </button>
            </div>
          )}
        </div>

        {/* Quick Search & New Build Actions */}
        <div className="ns-quick-actions">
          <button
            type="button"
            className="ns-action-row"
            onClick={() => { setMobileOpen(false); setCmdkOpen(true); }}
            title="Search (Ctrl+K)"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="16" height="16">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            {!effectiveCollapsed && (
              <>
                <span>Search</span>
                <kbd className="ns-kbd">⌘K</kbd>
              </>
            )}
          </button>

          <button
            type="button"
            className="ns-action-row primary"
            onClick={() => { setMobileOpen(false); setCustomizerBp("blank"); }}
            title="Customize & Build a New Landmark"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" width="16" height="16">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            {!effectiveCollapsed && <span>New Building</span>}
          </button>
        </div>

        {/* Scrollable Notion Tree */}
        <div className="ns-scroll">
          {/* Pages Section */}
          <div className="ns-section">
            {!effectiveCollapsed && (
              <div className="ns-section-row">
                <button type="button" className="ns-section-head" onClick={() => setSecPages((v) => !v)}>
                  <svg className={`ns-tree-arrow${secPages ? " open" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                  <span>Workspace</span>
                </button>
                <button
                  type="button"
                  className="ns-section-add"
                  onClick={() => { setMobileOpen(false); setNotionPickerOpen(true); }}
                  title="Fetch page from Notion"
                >
                  +
                </button>
              </div>
            )}

            {(effectiveCollapsed || secPages) && (
              <div className="ns-items">
                <NavLink to="/" end className={({ isActive }) => `ns-item${isActive ? " active" : ""}`} onClick={() => setMobileOpen(false)} title="Dashboard">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="7" height="9" rx="1" />
                    <rect x="14" y="3" width="7" height="5" rx="1" />
                    <rect x="14" y="12" width="7" height="9" rx="1" />
                    <rect x="3" y="16" width="7" height="5" rx="1" />
                  </svg>
                  {!effectiveCollapsed && <span>Dashboard</span>}
                </NavLink>

                <NavLink to="/city" className={({ isActive }) => `ns-item${isActive ? " active" : ""}`} onClick={() => setMobileOpen(false)} title="3D City">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                  {!effectiveCollapsed && (
                    <>
                      <span>3D City</span>
                      <span className="ns-count">{state.built.length}</span>
                    </>
                  )}
                </NavLink>

                <NavLink to="/tasks" className={({ isActive }) => `ns-item${isActive ? " active" : ""}`} onClick={() => setMobileOpen(false)} title="Tasks & Board">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 11l3 3L22 4" />
                    <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                  </svg>
                  {!effectiveCollapsed && (
                    <>
                      <span>Tasks & Board</span>
                      {openTodoCount > 0 && <span className="ns-count accent">{openTodoCount}</span>}
                    </>
                  )}
                </NavLink>

                <NavLink to="/focus" className={({ isActive }) => `ns-item${isActive ? " active" : ""}`} onClick={() => setMobileOpen(false)} title="Deep Focus">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  {!effectiveCollapsed && <span>Deep Focus</span>}
                </NavLink>

                <NavLink to="/analytics" className={({ isActive }) => `ns-item${isActive ? " active" : ""}`} onClick={() => setMobileOpen(false)} title="Analytics">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="20" x2="18" y2="10" />
                    <line x1="12" y1="20" x2="12" y2="4" />
                    <line x1="6" y1="20" x2="6" y2="14" />
                  </svg>
                  {!effectiveCollapsed && <span>Analytics</span>}
                </NavLink>

                {/* Fetched Notion Pages under Workspace */}
                {state.notionPages.length > 0 && !effectiveCollapsed && (
                  <div className="ns-notion-divider" />
                )}
                {state.notionPages.map((page) => (
                  <div key={page.id} className="ns-notion-page-row">
                    <NavLink
                      to={`/notion/${page.id}`}
                      className={({ isActive }) => `ns-item ns-notion-item${isActive ? " active" : ""}`}
                      onClick={() => setMobileOpen(false)}
                      title={page.title || "Untitled Notion page"}
                    >
                      {page.iconType === "image" && page.icon ? (
                        <img src={page.icon} alt="" className="ns-notion-icon-img" />
                      ) : page.icon ? (
                        <span className="ns-notion-icon-emoji">{page.icon}</span>
                      ) : (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                          <line x1="16" y1="13" x2="8" y2="13" />
                          <line x1="16" y1="17" x2="8" y2="17" />
                        </svg>
                      )}
                      {!effectiveCollapsed && (
                        <span className="ns-tree-label">{page.title || "Untitled"}</span>
                      )}
                    </NavLink>
                    {!effectiveCollapsed && (
                      <button
                        type="button"
                        className="ns-tree-del"
                        title="Remove from Workspace"
                        onClick={() => {
                          dispatch({ type: "REMOVE_NOTION_PAGE", id: page.id });
                          if (location.pathname === `/notion/${page.id}`) {
                            navigate("/");
                          }
                          toast(`Removed "${page.title || "Untitled"}"`, "warn");
                        }}
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved Blueprints Tree */}
          {!effectiveCollapsed && (
            <div className="ns-section">
              <div className="ns-section-row">
                <button type="button" className="ns-section-head" onClick={() => setSecBlueprints((v) => !v)}>
                  <svg className={`ns-tree-arrow${secBlueprints ? " open" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                  <span>Building Blueprints</span>
                </button>
                <button
                  type="button"
                  className="ns-section-add"
                  onClick={() => { setMobileOpen(false); setCustomizerBp("blank"); }}
                  title="Create new blueprint"
                >
                  +
                </button>
              </div>

              {secBlueprints && (
                <div className="ns-items">
                  {state.blueprints.length === 0 && (
                    <div className="ns-empty">No saved blueprints yet</div>
                  )}
                  {state.blueprints.map((bp) => (
                    <div key={bp.id} className="ns-tree-item">
                      <button
                        type="button"
                        className="ns-tree-btn"
                        onClick={() => { setMobileOpen(false); setCustomizerBp(bp); }}
                        title={`Build from "${bp.name}"`}
                      >
                        <span className="ns-bp-swatch" style={{ background: bp.custom.primaryColor || "#7ee0b1" }} />
                        <span className="ns-tree-label">{CATEGORY_INFO[bp.category]?.icon} {bp.name}</span>
                      </button>
                      <button
                        type="button"
                        className="ns-tree-del"
                        title="Remove blueprint"
                        onClick={() => dispatch({ type: "DELETE_BLUEPRINT", id: bp.id })}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* City Districts Tree */}
          {!effectiveCollapsed && (
            <div className="ns-section">
              <button type="button" className="ns-section-head" onClick={() => setSecDistricts((v) => !v)}>
                <svg className={`ns-tree-arrow${secDistricts ? " open" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
                <span>City Districts</span>
              </button>

              {secDistricts && (
                <div className="ns-items">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className="ns-item ns-district-item"
                      onClick={() => {
                        navigate(`/tasks?category=${cat}`);
                        setMobileOpen(false);
                      }}
                    >
                      <span className="ns-dist-icon">{CATEGORY_INFO[cat].icon}</span>
                      <span>{CATEGORY_INFO[cat].label}</span>
                      <span className="ns-count">{categoryCounts[cat] || 0}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom System & Level Footer */}
        <div className="ns-footer">
          <button
            type="button"
            className="ns-item"
            onClick={() => dispatch({ type: "SET_SETTING", key: "night", value: !state.settings.night })}
            title="Toggle Night Mode"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
            </svg>
            {!effectiveCollapsed && (
              <>
                <span>{state.settings.night ? "Night Mode: On" : "Night Mode: Off"}</span>
                <span className={`ns-pill-dot${state.settings.night ? " on" : ""}`} />
              </>
            )}
          </button>

          {!isSmallScreen && (
            <button
              type="button"
              className="ns-item"
              onClick={() => {
                setMobileOpen(false);
                togglePhonePreview();
              }}
              title={phonePreview ? "Switch to Desktop View" : "Preview Phone App View"}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
                <line x1="12" y1="18" x2="12.01" y2="18" />
              </svg>
              {!effectiveCollapsed && (
                <>
                  <span>{phonePreview ? "Phone View: On" : "Phone View"}</span>
                  <span className={`ns-pill-dot${phonePreview ? " on" : ""}`} />
                </>
              )}
            </button>
          )}

          <button
            type="button"
            className={`ns-item${notionSyncing ? " syncing" : ""}`}
            onClick={() => {
              setMobileOpen(false);
              if (notionConnected) notionSync();
              else navigate("/settings#notion");
            }}
            disabled={notionSyncing}
            title={notionConnected ? "Sync from Notion" : "Connect to Notion"}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={notionSyncing ? "sync-spinner" : ""}>
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
            </svg>
            {!effectiveCollapsed && (
              <span>
                {notionSyncing ? "Syncing..." : notionConnected ? "Sync Notion" : "Connect Notion"}
              </span>
            )}
            {!effectiveCollapsed && notionConnected && <span className="ns-pill-dot on" />}
          </button>

          <NavLink to="/settings" className={({ isActive }) => `ns-item${isActive ? " active" : ""}`} onClick={() => setMobileOpen(false)} title="Settings">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
            </svg>
            {!effectiveCollapsed && <span>Settings</span>}
          </NavLink>

          <div className="ns-item ns-clerk-user" title="Account">
            <UserButton afterSignOutUrl="/" appearance={{ elements: { avatarBox: { width: 28, height: 28 } } }} />
            {!effectiveCollapsed && <span>Account</span>}
          </div>

          <div className="ns-level-card" title={`Level ${lvl.lvl} ${lvl.name} · ${state.score.toLocaleString()} pts`}>
            <span className="ns-lvl-badge">Lv.{lvl.lvl}</span>
            {!effectiveCollapsed && (
              <div className="ns-lvl-info">
                <span className="ns-lvl-title">{lvl.name}</span>
                <span className="ns-lvl-pts">{state.score.toLocaleString()} pts</span>
              </div>
            )}
          </div>
        </div>
      </aside>

      <main className="main-content">
        {!isCityRoute && (
          <header className="mobile-topbar">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open sidebar"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="18" height="18">
                <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            <button
              type="button"
              className="mobile-topbar-brand"
              onClick={() => setMobileOpen(true)}
            >
              <span className="ns-ws-avatar" style={{ background: ws?.palette[2] || "#7ee0b1" }}>
                {(activeCity?.name || ws?.city || "T").charAt(0).toUpperCase()}
              </span>
              <span className="mobile-topbar-title">{activeCity?.name || ws?.city || "Taskopia"}</span>
              <span className="mobile-topbar-lvl">Lv.{lvl.lvl}</span>
            </button>

            <div className="mobile-topbar-actions">
              <button
                type="button"
                className="mobile-icon-btn"
                onClick={() => setCmdkOpen(true)}
                aria-label="Search"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="17" height="17">
                  <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>
              <button
                type="button"
                className="mobile-add-btn"
                onClick={() => setCustomizerBp("blank")}
                aria-label="New Building"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" width="15" height="15">
                  <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                <span>Build</span>
              </button>
            </div>
          </header>
        )}
        <div className={`main-content-body${isCityRoute && isPhoneView ? " city-fullbleed" : ""}`}>
          <Outlet />
        </div>

        {/* Native-Style Mobile App Bottom Tab Bar */}
        {isPhoneView && (
          <nav className="mobile-tabbar" aria-label="Mobile navigation">
            <NavLink to="/" end className={({ isActive }) => `mtab-item${isActive ? " active" : ""}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="9" rx="1.5" />
                <rect x="14" y="3" width="7" height="5" rx="1.5" />
                <rect x="14" y="12" width="7" height="9" rx="1.5" />
                <rect x="3" y="16" width="7" height="5" rx="1.5" />
              </svg>
              <span>Home</span>
            </NavLink>

            <NavLink to="/tasks" className={({ isActive }) => `mtab-item${isActive ? " active" : ""}`}>
              <span className="mtab-icon-wrap">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                </svg>
                {openTodoCount > 0 && <em className="mtab-badge">{openTodoCount > 9 ? "9+" : openTodoCount}</em>}
              </span>
              <span>Tasks</span>
            </NavLink>

            <NavLink to="/city" className={({ isActive }) => `mtab-item forest-tab${isActive ? " active" : ""}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10.5L12 3l9 7.5V20a1.5 1.5 0 01-1.5 1.5H4.5A1.5 1.5 0 013 20v-9.5z" />
                <path d="M9 21.5V13h6v8.5" />
              </svg>
              <span>City 3D</span>
            </NavLink>

            <NavLink to="/focus" className={({ isActive }) => `mtab-item${isActive ? " active" : ""}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9.5" />
                <polyline points="12 7 12 12 15.5 14" />
              </svg>
              <span>Focus</span>
            </NavLink>

            <button
              type="button"
              className={`mtab-item${mobileOpen || location.pathname.startsWith("/notion/") ? " active" : ""}`}
              onClick={() => setMobileOpen(true)}
            >
              <span className="mtab-icon-wrap">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
                {state.notionPages.length > 0 && <em className="mtab-badge soft">{state.notionPages.length}</em>}
              </span>
              <span>Pages</span>
            </button>
          </nav>
        )}
      </main>

      <CommandPalette
        open={cmdkOpen}
        onClose={() => setCmdkOpen(false)}
        onOpenCustomizer={(bp) => setCustomizerBp(bp || "blank")}
      />

      {customizerBp !== null && (
        <BuildingCustomizer
          title={customizerBp === "blank" ? "Build Custom Landmark" : `Blueprint: ${customizerBp.name}`}
          submitLabel="Build in City"
          initialText={customizerBp === "blank" ? "" : customizerBp.name}
          initialSize={customizerBp === "blank" ? "medium" : customizerBp.size}
          initialCategory={customizerBp === "blank" ? "office" : customizerBp.category}
          initialCustom={customizerBp === "blank" ? undefined : customizerBp.custom}
          onClose={() => setCustomizerBp(null)}
          onApply={(res) => {
            buildTask(res.text, res.size, { category: res.category, custom: res.custom });
            toast(`Built custom ${CATEGORY_INFO[res.category].label}: ${res.text}`, "ok");
            setCustomizerBp(null);
          }}
        />
      )}

      {createCityOpen && <CreateCityModal onClose={() => setCreateCityOpen(false)} />}

      {notionPickerOpen && <NotionPagePickerModal onClose={() => setNotionPickerOpen(false)} />}
      </div>
    </div>
  );
}
