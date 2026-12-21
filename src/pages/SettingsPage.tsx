import { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useStore } from "../store";
import { useToast } from "../ToastContext";
import { usePhoneView } from "../PhoneViewContext";
import CarCustomizer from "../components/CarCustomizer";
import { WORKSPACES, WORKSPACE_SECTIONS } from "../constants";
import { defaultState, getWorkspace } from "../utils";
import { useNotionSync } from "../hooks/useNotionSync";
import { useNotionOAuth, type NotionServerStatus } from "../hooks/useNotionOAuth";
import ConfirmDialog from "../components/ConfirmDialog";
import CreateCityModal from "../components/CreateCityModal";
import NotionPagePickerModal from "../components/NotionPagePickerModal";

export default function SettingsPage() {
  const { state, dispatch } = useStore();
  const { phonePreview, setPhonePreview, isSmallScreen } = usePhoneView();
  const toast = useToast();
  const location = useLocation();
  const notionSectionRef = useRef<HTMLElement | null>(null);
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [createCityOpen, setCreateCityOpen] = useState(false);
  const [deletingCityId, setDeletingCityId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [notionPickerOpen, setNotionPickerOpen] = useState(false);
  const [serverStatus, setServerStatus] = useState<NotionServerStatus | null>(null);
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [manualToken, setManualToken] = useState("");
  const [carCustomizerOpen, setCarCustomizerOpen] = useState(false);
  const { sync, syncing, lastError, lastSyncAt, isConnected } = useNotionSync();
  const {
    connection,
    oauthError,
    connect,
    connectServerToken,
    connectWithToken,
    disconnect,
    checkServerStatus,
  } = useNotionOAuth();

  useEffect(() => {
    let active = true;
    checkServerStatus().then((res) => {
      if (active && res) setServerStatus(res);
    });
    return () => {
      active = false;
    };
  }, [checkServerStatus]);

  useEffect(() => {
    if (location.hash === "#notion" && notionSectionRef.current) {
      notionSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [location.hash]);

  function handleExport() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "taskopia-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    toast("Data exported", "ok");
  }

  function handleImport() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result as string);
          dispatch({ type: "IMPORT", state: { ...defaultState(), ...parsed } });
          toast("Data imported successfully", "ok");
        } catch {
          toast("Invalid file format", "err");
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  return (
    <div className="settings-page">
      <div className="settings-header">
        <div>
          <span className="settings-eyebrow">Preferences</span>
          <h1>Settings</h1>
          <p className="settings-sub">Make Taskopia feel right for you</p>
        </div>
        <div className="settings-header-stats">
          <span><strong>{state.taskCount}</strong> tasks</span>
          <span><strong>{state.built.length}</strong> landmarks</span>
        </div>
      </div>

      <div className="settings-sections">
        <section className="settings-section glass">
          <div className="cities-sec-head">
            <div>
              <h3>Your Cities ({state.cities.length})</h3>
              <p className="section-desc" style={{ marginBottom: 0 }}>
                Create multiple independent cities — each with its own skyline, tasks, and theme.
              </p>
            </div>
            <button type="button" className="build-btn" style={{ height: 38 }} onClick={() => setCreateCityOpen(true)}>
              + New City
            </button>
          </div>

          <div className="cities-list">
            {state.cities.map((city) => {
              const cWs = getWorkspace(city.workspace);
              const isActive = city.id === state.activeCityId;
              const isRenaming = renamingId === city.id;
              return (
                <div key={city.id} className={`city-manage-row${isActive ? " active" : ""}`}>
                  <span className="ns-pop-dot" style={{ background: cWs?.palette[2] || "#7ee0b1" }} />
                  <div className="city-manage-meta">
                    {isRenaming ? (
                      <form
                        className="city-rename-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (renameText.trim()) {
                            dispatch({ type: "RENAME_CITY", id: city.id, name: renameText });
                            toast("City renamed", "ok");
                          }
                          setRenamingId(null);
                        }}
                      >
                        <input
                          className="input"
                          style={{ height: 32, fontSize: 13 }}
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          autoFocus
                        />
                        <button type="submit" className="build-btn" style={{ height: 32, padding: "0 10px", fontSize: 12 }}>
                          Save
                        </button>
                        <button type="button" className="ghost" style={{ height: 32, padding: "0 10px", fontSize: 12 }} onClick={() => setRenamingId(null)}>
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <>
                        <strong>
                          {city.name} {isActive && <span className="city-active-tag">Active</span>}
                        </strong>
                        <span>
                          {cWs?.city || city.workspace} · {city.built.length} landmarks · {city.score} pts
                        </span>
                      </>
                    )}
                  </div>
                  {!isRenaming && (
                    <div className="city-manage-actions">
                      {!isActive && (
                        <button
                          type="button"
                          className="ghost"
                          style={{ height: 32, padding: "0 12px", fontSize: 12 }}
                          onClick={() => {
                            dispatch({ type: "SWITCH_CITY", id: city.id });
                            toast(`Switched to "${city.name}"`, "ok");
                          }}
                        >
                          Open
                        </button>
                      )}
                      <button
                        type="button"
                        className="ghost"
                        style={{ height: 32, padding: "0 10px", fontSize: 12 }}
                        onClick={() => {
                          setRenamingId(city.id);
                          setRenameText(city.name);
                        }}
                      >
                        Rename
                      </button>
                      {state.cities.length > 1 && (
                        <button
                          type="button"
                          className="ghost danger"
                          style={{ height: 32, padding: "0 10px", fontSize: 12 }}
                          onClick={() => setDeletingCityId(city.id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="settings-section glass">
          <h3>Theme Cities by Section</h3>
          <p className="section-desc">Choose your city theme from any section. This changes building styles, colors, and skyline mood.</p>
          <div className="ws-section-groups">
            {WORKSPACE_SECTIONS.map((sec) => (
              <div key={sec.id} className="ws-section-group">
                <div className="ws-section-label">{sec.label}</div>
                <div className="ws-select-grid">
                  {WORKSPACES.filter((ws) => ws.section === sec.id).map((ws) => (
                    <button
                      key={ws.id}
                      className={`ws-select-card${ws.id === state.workspace ? " active" : ""}`}
                      onClick={() => dispatch({ type: "PICK_WORKSPACE", id: ws.id })}
                    >
                      <div className="ws-select-colors">
                        {ws.palette.map((c, i) => (
                          <span key={i} className="ws-color-dot" style={{ background: c }} />
                        ))}
                      </div>
                      <strong>{ws.role}</strong>
                      <span className="ws-select-city">{ws.city}</span>
                      <span className="ws-select-desc">{ws.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="settings-section glass">
          <h3>Preferences</h3>
          <div className="settings-toggles">
            <label className="settings-toggle">
              <div>
                <strong>Reduced Motion</strong>
                <span>Disable animations and transitions</span>
              </div>
              <input
                type="checkbox"
                checked={state.settings.reducedMotion}
                onChange={e => dispatch({ type: "SET_SETTING", key: "reducedMotion", value: e.target.checked })}
              />
            </label>
            <label className="settings-toggle">
              <div>
                <strong>Night Mode</strong>
                <span>Darker colors and dimmed lights</span>
              </div>
              <input
                type="checkbox"
                checked={state.settings.night}
                onChange={e => dispatch({ type: "SET_SETTING", key: "night", value: e.target.checked })}
              />
            </label>
          </div>
        </section>

        <section className="settings-section glass">
          <div className="settings-section-head">
            <div>
              <h3>Car View</h3>
              <p className="section-desc">Tune your city vehicle.</p>
            </div>
            <span className="settings-status-pill">City view</span>
          </div>
          <button type="button" className="car-settings-card" onClick={() => setCarCustomizerOpen(true)}>
            <span className="car-settings-mini" style={{ "--car-preview-color": state.settings.carColor } as React.CSSProperties}>
              <i />
            </span>
            <span className="car-settings-summary">
              <strong>{state.settings.carSize === "compact" ? "Compact" : state.settings.carSize === "large" ? "Large" : "Standard"} Car</strong>
              <span>{state.settings.carCamera === "hood" ? "Hood camera" : "Chase camera"} · {state.settings.carSpeed} mode</span>
            </span>
            <span className="car-settings-edit">Customize →</span>
          </button>

          {!isSmallScreen && (
            <label className="settings-toggle settings-preview-toggle">
              <div>
                <strong>Phone preview frame</strong>
                <span>Test the mobile layout in a phone-sized frame</span>
              </div>
              <input
                type="checkbox"
                checked={phonePreview}
                onChange={(e) => setPhonePreview(e.target.checked)}
              />
            </label>
          )}
        </section>

        <section id="notion" ref={notionSectionRef} className="settings-section glass">
          <h3>Notion Sync</h3>
          <p className="section-desc">
            Connect your Notion workspace to sync completed tasks as 3D buildings and view Notion pages under Workspace in the sidebar.
          </p>

          {isConnected && connection ? (
            <>
              <div className="notion-connection-card">
                <div className="notion-connection-info">
                  {connection.workspace_icon && (
                    <img
                      src={connection.workspace_icon}
                      alt=""
                      className="notion-ws-icon"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                  )}
                  <div>
                    <strong>{connection.workspace_name || "Notion Workspace"}</strong>
                    <span className="notion-connected-label">
                      Connected{connection.mode === "server" ? " · Local integration" : connection.mode === "token" ? " · Integration token" : ""}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="ghost danger"
                  style={{ height: 32, padding: "0 12px", fontSize: 12 }}
                  onClick={() => {
                    disconnect();
                    toast("Disconnected from Notion", "warn");
                  }}
                >
                  Disconnect
                </button>
              </div>

              <div className="settings-data-actions" style={{ marginTop: 12 }}>
                <button
                  className="build-btn"
                  onClick={sync}
                  disabled={syncing}
                  style={{ minWidth: 160 }}
                >
                  {syncing ? (
                    <>
                      <span className="sync-spinner" /> Syncing…
                    </>
                  ) : (
                    <>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="16" height="16">
                        <polyline points="23 4 23 10 17 10" />
                        <path d="M20.49 15a9 9 0 11-2.12-9.36L23 10" />
                      </svg>
                      Sync from Notion
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setNotionPickerOpen(true)}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="16" height="16">
                    <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                  Fetch Notion Pages
                </button>
              </div>
              {lastSyncAt && (
                <p className="section-desc" style={{ marginTop: 8, fontSize: 12 }}>
                  Last synced: {new Date(lastSyncAt).toLocaleString()} · {state.syncedNotionIds.length} tasks synced · {state.notionPages.length} page{state.notionPages.length === 1 ? "" : "s"} in Workspace
                </p>
              )}
            </>
          ) : (
            <>
              <div className="settings-data-actions">
                <button
                  type="button"
                  className="build-btn"
                  onClick={connect}
                  style={{ minWidth: 200 }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="16" height="16">
                    <path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4" />
                    <polyline points="10 17 15 12 10 7" />
                    <line x1="15" y1="12" x2="3" y2="12" />
                  </svg>
                  Connect to Notion
                </button>

                {serverStatus?.hasServerToken && (
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => {
                      connectServerToken(serverStatus.workspaceName || "Local Notion Integration");
                      toast(`Connected to ${serverStatus.workspaceName || "Notion"}`, "ok");
                    }}
                  >
                    Use Local Integration{serverStatus.workspaceName ? ` (${serverStatus.workspaceName})` : ""}
                  </button>
                )}

                <button
                  type="button"
                  className="ghost"
                  onClick={() => setShowTokenInput((v) => !v)}
                >
                  {showTokenInput ? "Cancel" : "Use Integration Token"}
                </button>
              </div>

              {showTokenInput && (
                <form
                  className="npick-url-form"
                  style={{ marginTop: 6 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!manualToken.trim()) return;
                    connectWithToken(manualToken);
                    setManualToken("");
                    setShowTokenInput(false);
                    toast("Connected with Notion integration token", "ok");
                  }}
                >
                  <input
                    type="password"
                    className="input"
                    value={manualToken}
                    onChange={(e) => setManualToken(e.target.value)}
                    placeholder="Paste Notion internal integration secret (ntn_... or secret_...)"
                  />
                  <button type="submit" className="build-btn" disabled={!manualToken.trim()}>
                    Connect
                  </button>
                </form>
              )}
            </>
          )}

          {(oauthError || lastError) && (
            <p className="section-desc" style={{ marginTop: 8, fontSize: 12, color: "var(--warn, #e74c3c)" }}>
              Error: {oauthError || lastError}
            </p>
          )}
        </section>

        <section className="settings-section glass">
          <h3>Data</h3>
          <p className="section-desc">Export your data for backup, import from a previous backup, or reset everything.</p>
          <div className="settings-data-actions">
            <button className="ghost" onClick={handleExport}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="16" height="16">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Export Backup
            </button>
            <button className="ghost" onClick={handleImport}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="16" height="16">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              Import Backup
            </button>
            <button className="ghost danger" onClick={() => setShowConfirmReset(true)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="16" height="16">
                <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
              </svg>
              Reset Everything
            </button>
          </div>
        </section>

        <section className="settings-section glass">
          <h3>About</h3>
          <div className="about-info">
            <p><strong>Taskopia</strong> — Your productivity builds a living city.</p>
            <p>Every task you complete builds a landmark. Stay focused with Deep Focus mode. Watch your city grow.</p>
            <div className="about-stats">
              <span>Tasks: {state.taskCount}</span>
              <span>Score: {state.score}</span>
              <span>CO2: {state.co2}g</span>
              <span>Focus sessions: {state.focusSessions.length}</span>
              <span>Created: {new Date(state.createdAt).toLocaleDateString()}</span>
            </div>
          </div>
        </section>
      </div>

      {showConfirmReset && (
        <ConfirmDialog
          title="Reset everything?"
          message="This will delete all cities, tasks, landmarks, and progress. This cannot be undone."
          confirmLabel="Reset"
          danger
          onConfirm={() => { dispatch({ type: "RESET" }); setShowConfirmReset(false); toast("Everything reset", "warn"); }}
          onCancel={() => setShowConfirmReset(false)}
        />
      )}

      {deletingCityId && (
        <ConfirmDialog
          title="Delete this city?"
          message="This will permanently remove this city and its landmarks."
          confirmLabel="Delete City"
          danger
          onConfirm={() => {
            dispatch({ type: "DELETE_CITY", id: deletingCityId });
            setDeletingCityId(null);
            toast("City deleted", "warn");
          }}
          onCancel={() => setDeletingCityId(null)}
        />
      )}

      {createCityOpen && <CreateCityModal onClose={() => setCreateCityOpen(false)} />}

      {notionPickerOpen && <NotionPagePickerModal onClose={() => setNotionPickerOpen(false)} />}
      {carCustomizerOpen && <CarCustomizer onClose={() => setCarCustomizerOpen(false)} />}
    </div>
  );
}
