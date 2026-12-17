import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useStore } from "../store";
import { useToast } from "../ToastContext";
import { getWorkspace, getActiveCity, formatTime } from "../utils";
import { SIZE_SCORE, SIZE_CO2 } from "../constants";
import WorldScene, { useSceneAPI, panCameraTo } from "../scene/WorldScene";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import { CITY_SECTIONS, getSectionCenter, getSectionForCategory, type CitySection } from "../scene/cityGrid";
import BuildForm from "../components/BuildForm";
import HUD from "../components/HUD";
import RecentTasks from "../components/RecentTasks";
import LevelUp from "../components/LevelUp";
import BuildingCustomizer from "../components/BuildingCustomizer";
import CreateCityModal from "../components/CreateCityModal";
import NotionTaskDrawer, { type NotionDrawerTarget } from "../components/NotionTaskDrawer";
import type { BuiltTask } from "../types";

export default function CityPage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const sceneApi = useSceneAPI();
  const [levelUpShow, setLevelUpShow] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<BuiltTask | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [humanView, setHumanView] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<CitySection["id"] | "all">("all");
  const [createCityOpen, setCreateCityOpen] = useState(false);
  const [hoveredInfo, setHoveredInfo] = useState<{ task: BuiltTask; x: number; y: number } | null>(null);
  const [editingDetails, setEditingDetails] = useState<{ id: string; text: string; notes: string } | null>(null);
  const [notionTarget, setNotionTarget] = useState<NotionDrawerTarget | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const prevLevel = useRef(state.level);

  useEffect(() => {
    const selParam = searchParams.get("select");
    if (!selParam) return;
    const found = state.built.find((b) => b.id === selParam);
    if (found) {
      setSelectedId(found.id);
      if (sceneApi.current) panCameraTo(sceneApi.current, found.x, found.z, state.settings.reducedMotion);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, state.built, sceneApi, state.settings.reducedMotion]);

  useEffect(() => {
    if (state.level > prevLevel.current) {
      setLevelUpShow(state.level);
    }
    prevLevel.current = state.level;
  }, [state.level]);

  useEffect(() => {
    if (!humanView) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        sceneApi.current?.exitHumanView();
        setHumanView(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [humanView, sceneApi]);

  const ws = getWorkspace(state.workspace);
  const activeCity = getActiveCity(state);
  const orderedBuilt = [...state.built].reverse();
  const selectedIdx = selectedId ? orderedBuilt.findIndex((b) => b.id === selectedId) : -1;
  const selectedTask = selectedIdx >= 0 ? orderedBuilt[selectedIdx] : null;
  const selectedSection = selectedTask ? getSectionForCategory(selectedTask.category || "office") : null;
  const isEditingSelected = Boolean(selectedTask && editingDetails && editingDetails.id === selectedTask.id);

  function stepSelectedBuilding(delta: -1 | 1) {
    if (orderedBuilt.length === 0) return;
    const baseIdx = selectedIdx >= 0 ? selectedIdx : 0;
    const nextIdx = (baseIdx + delta + orderedBuilt.length) % orderedBuilt.length;
    const nextTask = orderedBuilt[nextIdx];
    if (!nextTask) return;
    setSelectedId(nextTask.id);
    setEditingDetails(null);
    if (!humanView && sceneApi.current) {
      panCameraTo(sceneApi.current, nextTask.x, nextTask.z, state.settings.reducedMotion);
    }
  }

  function applyPreset(preset: "iso" | "top" | "street" | "reset") {
    const api = sceneApi.current;
    if (!api) return;
    if (humanView) {
      api.exitHumanView();
      setHumanView(false);
    }
    if (preset === "iso" || preset === "reset") {
      api.ctrls.theta = Math.PI * 0.25;
      api.ctrls.phi = Math.PI * 0.32;
      api.ctrls.dist = 48;
      api.ctrls.target.set(0, 1.2, 0);
    } else if (preset === "top") {
      api.ctrls.phi = 0.22;
      api.ctrls.dist = 68;
      api.ctrls.target.set(0, 0, 0);
    } else if (preset === "street") {
      api.ctrls.phi = Math.PI * 0.44;
      api.ctrls.dist = 28;
      api.ctrls.target.set(0, 1.8, 0);
    }
  }

  function toggleHumanView(startX?: number, startZ?: number) {
    const api = sceneApi.current;
    if (!api) return;
    if (humanView && startX === undefined) {
      api.exitHumanView();
      setHumanView(false);
    } else {
      api.enterHumanView(startX, startZ);
      setHumanView(true);
      toast("Human View: WASD / Arrows to walk, drag to look, Esc to exit", "ok");
    }
  }

  function toggleLabels() {
    const next = !showLabels;
    setShowLabels(next);
    sceneApi.current?.setLabelsVisible(next);
  }

  function handleSelectFromScene(task: BuiltTask) {
    setSelectedId(task.id);
    if (!humanView && sceneApi.current) {
      panCameraTo(sceneApi.current, task.x, task.z, state.settings.reducedMotion);
    }
  }

  function jumpToSection(secId: CitySection["id"] | "all") {
    setActiveSection(secId);
    const api = sceneApi.current;
    if (!api) return;
    if (humanView) {
      api.exitHumanView();
      setHumanView(false);
    }
    if (secId === "all") {
      applyPreset("iso");
      return;
    }
    const sec = CITY_SECTIONS.find((s) => s.id === secId);
    if (!sec) return;
    const secItems = state.built.filter((b) => sec.categories.includes(b.category || "office"));
    const center = secItems.length > 0
      ? {
          x: secItems.reduce((sum, b) => sum + b.x, 0) / secItems.length,
          z: secItems.reduce((sum, b) => sum + b.z, 0) / secItems.length,
        }
      : getSectionCenter(sec);
    panCameraTo(api, center.x, center.z, state.settings.reducedMotion);
  }

  function toggleAutoRotate() {
    const next = !autoRotate;
    setAutoRotate(next);
    sceneApi.current?.setAutoRotate(next);
  }

  return (
    <div className="dashboard-page">
      {mobilePanelOpen && (
        <div className="city-panel-backdrop" onClick={() => setMobilePanelOpen(false)} />
      )}
      <div className={`dash-sidebar${mobilePanelOpen ? " mobile-open" : ""}`}>
        <div className="dash-sidebar-mobile-head">
          <span>City Stats & Builds</span>
          <button type="button" className="icon-btn-sm" onClick={() => setMobilePanelOpen(false)} aria-label="Close city panel">
            ×
          </button>
        </div>

        <div className="city-switcher-panel">
          <div className="cs-head">
            <span className="cs-label">Cities ({state.cities.length})</span>
            <button type="button" className="cs-new-btn" onClick={() => setCreateCityOpen(true)}>
              + New City
            </button>
          </div>
          <div className="cs-pills">
            {state.cities.map((c) => {
              const cWs = getWorkspace(c.workspace);
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`cs-pill${c.id === state.activeCityId ? " active" : ""}`}
                  onClick={() => {
                    dispatch({ type: "SWITCH_CITY", id: c.id });
                    setSelectedId(null);
                    setActiveSection("all");
                  }}
                  title={`${c.name} (${cWs?.city || c.workspace})`}
                >
                  <i style={{ background: cWs?.palette[2] || "#7ee0b1" }} />
                  <span>{c.name}</span>
                  <small>{c.built.length}</small>
                </button>
              );
            })}
          </div>
        </div>

        <HUD />
        <RecentTasks
          sceneApi={sceneApi}
          selectedId={selectedId}
          onSelect={(id) => { setSelectedId(id); setMobilePanelOpen(false); }}
          onCustomize={(task) => { setEditingTask(task); setMobilePanelOpen(false); }}
        />
      </div>

      <div className="dash-canvas">
        <WorldScene
          apiRef={sceneApi}
          onSelectBuilding={(task) => {
            setEditingDetails(null);
            handleSelectFromScene(task);
          }}
          onHoverBuilding={setHoveredInfo}
        />

        {hoveredInfo && hoveredInfo.task.id !== selectedId && (
          <div
            className="city-hover-tip glass"
            style={{
              left: Math.max(12, Math.min(hoveredInfo.x + 14, 520)),
              top: Math.max(88, hoveredInfo.y - 44),
            }}
          >
            <div className="cht-top">
              <span>{CATEGORY_INFO[hoveredInfo.task.category || "office"]?.icon}</span>
              <strong>{hoveredInfo.task.text}</strong>
            </div>
            <div className="cht-sub">
              +{SIZE_SCORE[hoveredInfo.task.size]} pts · {hoveredInfo.task.size} · {formatTime(hoveredInfo.task.t)} · Click for details
            </div>
          </div>
        )}

        {/* Top overlay: Section Jump + Inspector + Quick Controls */}
        <div className="city-top-overlay">
          <div className="city-top-left">
            <div className="city-section-bar glass" role="group" aria-label="City sections">
              <button
                type="button"
                className={`city-pill-btn${activeSection === "all" ? " active" : ""}`}
                onClick={() => jumpToSection("all")}
              >
                All City
              </button>
              {CITY_SECTIONS.map((sec) => {
                const secCount = state.built.filter((b) => sec.categories.includes(b.category || "office")).length;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    className={`city-pill-btn${activeSection === sec.id ? " active" : ""}`}
                    onClick={() => jumpToSection(sec.id)}
                    title={`${sec.label}: ${sec.subtitle}`}
                  >
                    {sec.label}
                    {secCount > 0 && <span className="city-sec-count">{secCount}</span>}
                  </button>
                );
              })}
            </div>

            {selectedTask && ws && (
              <div className="scene-inspector glass">
                <div className="si-head">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <span className="si-cat">
                      {CATEGORY_INFO[selectedTask.category || "office"]?.icon}{" "}
                      {selectedSection?.label || "City"} ·{" "}
                      {selectedTask.category === "office"
                        ? ws.objects[selectedTask.size]
                        : CATEGORY_INFO[selectedTask.category || "office"]?.label}
                    </span>
                    {!isEditingSelected && <h3>{selectedTask.text}</h3>}
                  </div>
                  <div className="si-head-btns">
                    {state.built.length > 1 && (
                      <div className="si-nav">
                        <button
                          type="button"
                          className="icon-btn-sm"
                          onClick={() => stepSelectedBuilding(-1)}
                          title="Previous building task"
                        >
                          ‹
                        </button>
                        <span className="si-nav-pos">
                          {selectedIdx + 1}/{state.built.length}
                        </span>
                        <button
                          type="button"
                          className="icon-btn-sm"
                          onClick={() => stepSelectedBuilding(1)}
                          title="Next building task"
                        >
                          ›
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      className="icon-btn-sm"
                      onClick={() => {
                        setSelectedId(null);
                        setEditingDetails(null);
                      }}
                      title="Close"
                    >
                      ×
                    </button>
                  </div>
                </div>

                {isEditingSelected && editingDetails ? (
                  <form
                    className="si-edit-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!editingDetails.text.trim()) return;
                      dispatch({
                        type: "UPDATE_TASK",
                        id: selectedTask.id,
                        patch: { text: editingDetails.text.trim(), notes: editingDetails.notes },
                      });
                      setEditingDetails(null);
                      toast("Task details saved", "ok");
                    }}
                  >
                    <input
                      className="input"
                      style={{ height: 36, fontSize: 13 }}
                      value={editingDetails.text}
                      onChange={(e) => setEditingDetails({ ...editingDetails, text: e.target.value })}
                      placeholder="Task title"
                      maxLength={80}
                      autoFocus
                    />
                    <textarea
                      className="input si-notes-input"
                      value={editingDetails.notes}
                      onChange={(e) => setEditingDetails({ ...editingDetails, notes: e.target.value })}
                      placeholder="Add task details, summary, or notes..."
                      rows={3}
                      maxLength={500}
                    />
                    <div className="si-edit-actions">
                      <button type="submit" className="build-btn" style={{ height: 32, padding: "0 12px", fontSize: 12 }}>
                        Save Details
                      </button>
                      <button
                        type="button"
                        className="ghost"
                        style={{ height: 32, padding: "0 10px", fontSize: 12 }}
                        onClick={() => setEditingDetails(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="si-badges">
                      <span className={`chip ${selectedTask.size[0]}`}>{selectedTask.size}</span>
                      {selectedTask.priority && (
                        <span className={`prio-badge ${selectedTask.priority}`}>{selectedTask.priority}</span>
                      )}
                      {selectedTask.custom?.primaryColor && (
                        <span className="si-color-chip">
                          <i style={{ background: selectedTask.custom.primaryColor }} />
                          Custom Style
                        </span>
                      )}
                      <span className={`source-badge ${selectedTask.source}`}>{selectedTask.source}</span>
                    </div>

                    <div className="si-details-grid">
                      <div className="si-detail-cell" title={new Date(selectedTask.t).toLocaleString()}>
                        <span className="k">Completed</span>
                        <span className="v">{formatTime(selectedTask.t)}</span>
                      </div>
                      <div className="si-detail-cell">
                        <span className="k">Reward</span>
                        <span className="v">+{SIZE_SCORE[selectedTask.size]} pts · +{SIZE_CO2[selectedTask.size]}g CO₂</span>
                      </div>
                    </div>

                    <div className="si-notes-box">
                      {selectedTask.notes ? (
                        <p className="si-notes-text">{selectedTask.notes}</p>
                      ) : (
                        <button
                          type="button"
                          className="si-add-note-btn"
                          onClick={() =>
                            setEditingDetails({
                              id: selectedTask.id,
                              text: selectedTask.text,
                              notes: "",
                            })
                          }
                        >
                          + Add task notes or details
                        </button>
                      )}
                    </div>

                    <div className="si-actions">
                      <button
                        type="button"
                        className="build-btn"
                        style={{ height: 34, fontSize: 12, padding: "0 12px" }}
                        onClick={() => setNotionTarget({ kind: "built", id: selectedTask.id })}
                      >
                        Open Task Page
                      </button>
                      <button
                        type="button"
                        className="ghost"
                        style={{ height: 34, fontSize: 12, padding: "0 10px" }}
                        onClick={() => setEditingTask(selectedTask)}
                      >
                        Style 3D
                      </button>
                      <button
                        type="button"
                        className="ghost"
                        style={{ height: 34, fontSize: 12, padding: "0 10px" }}
                        onClick={() => toggleHumanView(selectedTask.x, selectedTask.z + 7.5)}
                        title="Stand in front of this building in Human View"
                      >
                        🚶 Visit
                      </button>
                      <button
                        type="button"
                        className="ghost danger"
                        style={{ height: 34, fontSize: 12, padding: "0 10px" }}
                        onClick={() => {
                          dispatch({ type: "REMOVE_TASK", id: selectedTask.id });
                          setSelectedId(null);
                          setEditingDetails(null);
                          toast("Landmark removed", "warn");
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Top-right quick controls */}
          <div className="city-top-bar glass">
            <button
              type="button"
              className="city-pill-btn"
              onClick={() => setCreateCityOpen(true)}
              title={`Active: ${activeCity?.name || ws?.city || "City"} — Create another city`}
            >
              + New City
            </button>
            <button
              type="button"
              className={`city-pill-btn city-panel-toggle${mobilePanelOpen ? " active" : ""}`}
              onClick={() => setMobilePanelOpen((v) => !v)}
              title="Show city buildings & stats"
            >
              Buildings ({state.built.length})
            </button>
            <button
              type="button"
              className={`city-pill-btn${humanView ? " active" : ""}`}
              onClick={() => toggleHumanView()}
              title="Walk through your city at eye level"
            >
              🚶 Human View
            </button>
            <button
              type="button"
              className={`city-pill-btn${showLabels ? " active" : ""}`}
              onClick={toggleLabels}
              title="Toggle floating building names"
            >
              {showLabels ? "Names: On" : "Names: Off"}
            </button>
            {!humanView && (
              <button
                type="button"
                className={`city-pill-btn${autoRotate ? " active" : ""}`}
                onClick={toggleAutoRotate}
                title="Toggle camera orbit"
              >
                {autoRotate ? "Orbit: On" : "Orbit: Off"}
              </button>
            )}
            <button
              type="button"
              className={`city-pill-btn${state.settings.night ? " active" : ""}`}
              onClick={() => dispatch({ type: "SET_SETTING", key: "night", value: !state.settings.night })}
              title="Toggle Day / Night"
            >
              {state.settings.night ? "Night" : "Day"}
            </button>
            <button type="button" className="city-pill-btn" onClick={() => applyPreset("top")}>Top</button>
            <button type="button" className="city-pill-btn" onClick={() => applyPreset("street")}>Street</button>
            <button type="button" className="city-pill-btn" onClick={() => applyPreset("iso")}>Iso</button>
          </div>
        </div>

        {/* Bottom overlay: Human HUD + Build Form + Camera Controls */}
        <div className="city-bottom-overlay">
          <div className="city-bottom-left">
            {humanView && (
              <div className="human-hud glass">
                <div className="human-hud-info">
                  <strong>🚶 Human View</strong>
                  <span>WASD / Arrows to walk · Drag to look · Shift to sprint · Esc to exit</span>
                </div>
                <div className="human-hud-controls">
                  <button type="button" className="human-step-btn" onClick={() => sceneApi.current?.stepHuman(0, -1)} title="Strafe Left">←</button>
                  <button type="button" className="human-step-btn" onClick={() => sceneApi.current?.stepHuman(1, 0)} title="Walk Forward">↑</button>
                  <button type="button" className="human-step-btn" onClick={() => sceneApi.current?.stepHuman(-1, 0)} title="Walk Back">↓</button>
                  <button type="button" className="human-step-btn" onClick={() => sceneApi.current?.stepHuman(0, 1)} title="Strafe Right">→</button>
                  <button type="button" className="ghost danger" style={{ height: 34, fontSize: 12, padding: "0 12px" }} onClick={() => toggleHumanView()}>
                    Exit Human View
                  </button>
                </div>
              </div>
            )}
            <div className={`dash-build-form${humanView ? " human-view-build" : ""}`}>
              <BuildForm sceneApi={sceneApi} humanView={humanView} />
            </div>
          </div>

          <div className="cam glass">
            <button
              className="icon-btn"
              title="Reset camera"
              onClick={() => applyPreset("reset")}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
            <button
              className="icon-btn"
              title="Zoom in"
              onClick={() => {
                if (sceneApi.current) {
                  sceneApi.current.ctrls.dist = Math.max(14, sceneApi.current.ctrls.dist * 0.85);
                }
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /><line x1="11" y1="8" x2="11" y2="14" /><line x1="8" y1="11" x2="14" y2="11" />
              </svg>
            </button>
            <button
              className="icon-btn"
              title="Zoom out"
              onClick={() => {
                if (sceneApi.current) {
                  sceneApi.current.ctrls.dist = Math.min(150, sceneApi.current.ctrls.dist * 1.18);
                }
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /><line x1="8" y1="11" x2="14" y2="11" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {levelUpShow !== null && (
        <LevelUp level={levelUpShow} onClose={() => setLevelUpShow(null)} />
      )}

      {editingTask && (
        <BuildingCustomizer
          title={`Customize: ${editingTask.text}`}
          submitLabel="Save Building Changes"
          initialText={editingTask.text}
          initialSize={editingTask.size}
          initialCategory={editingTask.category || "office"}
          initialCustom={editingTask.custom}
          seed={editingTask.seed}
          onClose={() => setEditingTask(null)}
          onApply={(res) => {
            dispatch({
              type: "UPDATE_TASK",
              id: editingTask.id,
              patch: { text: res.text, size: res.size, category: res.category, custom: res.custom },
            });
            toast("Building updated in 3D city", "ok");
            setEditingTask(null);
          }}
        />
      )}

      {createCityOpen && (
        <CreateCityModal
          onClose={() => setCreateCityOpen(false)}
          onCreated={() => {
            setSelectedId(null);
            setActiveSection("all");
          }}
        />
      )}

      {notionTarget && (
        <NotionTaskDrawer
          target={notionTarget}
          onClose={() => setNotionTarget(null)}
          onCustomizeBuilding={(res) => {
            setNotionTarget(null);
            if (res.kind === "built") setEditingTask(res.item);
          }}
        />
      )}
    </div>
  );
}
