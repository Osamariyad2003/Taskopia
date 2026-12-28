import { useState, useEffect, useRef } from "react";
import { useSearchParams, useNavigate, useParams } from "react-router-dom";
import { useStore } from "../store";
import { useToast } from "../ToastContext";
import { usePhoneView } from "../PhoneViewContext";
import { getWorkspace, getActiveCity, formatTime } from "../utils";
import { SIZE_SCORE, SIZE_CO2 } from "../constants";
import WorldScene, { useSceneAPI, panCameraTo, type CarTelemetry, type SceneAPI } from "../scene/WorldScene";
import { CAR_COLORS } from "../scene/playerCar";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import { getSectionForCategory } from "../scene/cityGrid";
import BuildForm from "../components/BuildForm";
import HUD from "../components/HUD";
import RecentTasks from "../components/RecentTasks";
import LevelUp from "../components/LevelUp";
import BuildingCustomizer from "../components/BuildingCustomizer";
import HumanViewControls from "../components/HumanViewControls";
import CreateCityModal from "../components/CreateCityModal";
import NotionTaskDrawer, { type NotionDrawerTarget } from "../components/NotionTaskDrawer";
import {
  createCityCode,
  decodeSharedCity,
  featuredCities,
  PUBLISHED_KEY,
  readSocialJson,
  type SharedCity,
} from "../socialCities";
import type { BuiltTask } from "../types";

export default function CityPage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const { isPhoneView } = usePhoneView();
  const navigate = useNavigate();
  const sceneApi = useSceneAPI();
  const [levelUpShow, setLevelUpShow] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<BuiltTask | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [humanView, setHumanView] = useState(false);
  const [carView, setCarView] = useState(false);
  const [recapJourneyIndex, setRecapJourneyIndex] = useState<number | null>(null);
  const [recapJourneyMode, setRecapJourneyMode] = useState<"month" | "week">("week");
  const [skylineRecap, setSkylineRecap] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [skylineMonth, setSkylineMonth] = useState(0);
  const skylineTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [carColorIdx, setCarColorIdx] = useState(() =>
    Math.max(0, CAR_COLORS.findIndex((color) => color.hex.toLowerCase() === String(state.settings.carColor || "").toLowerCase()))
  );
  const [carTelemetry, setCarTelemetry] = useState<CarTelemetry>({ speedKmh: 0, gear: "P", camMode: "chase" });
  const [showLabels, setShowLabels] = useState(true);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [forestBuildOpen, setForestBuildOpen] = useState(false);
  const [forestControlsOpen, setForestControlsOpen] = useState(false);
  const [createCityOpen, setCreateCityOpen] = useState(false);
  const [hoveredInfo, setHoveredInfo] = useState<{ task: BuiltTask; x: number; y: number } | null>(null);
  const [editingDetails, setEditingDetails] = useState<{ id: string; text: string; notes: string } | null>(null);
  const [notionTarget, setNotionTarget] = useState<NotionDrawerTarget | null>(null);
  const [relocatingTask, setRelocatingTask] = useState<BuiltTask | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const { token: visitToken, code: joinCode } = useParams<{ token?: string; code?: string }>();
  const prevLevel = useRef(state.level);
  const codeMatch = joinCode
    ? [...readSocialJson<SharedCity[]>(PUBLISHED_KEY, []), ...featuredCities].find((city) =>
        createCityCode(city) === joinCode.toUpperCase()
      )
    : null;
  const visitedCity = visitToken
    ? decodeSharedCity(visitToken)
    : searchParams.get("visit")
      ? decodeSharedCity(searchParams.get("visit") || "")
      : codeMatch || null;
  const isVisiting = Boolean(visitedCity);

  useEffect(() => {
    const selParam = searchParams.get("select");
    if (!selParam) return;
    const found = state.built.find((b) => b.id === selParam);
    if (!found) return;

    setSelectedId(found.id);
    let cancelled = false;
    let tries = 0;

    const tryPan = () => {
      if (cancelled) return;
      if (sceneApi.current) {
        panCameraTo(sceneApi.current, found.x, found.z, state.settings.reducedMotion);
        setSearchParams({}, { replace: true });
      } else if (tries < 20) {
        tries += 1;
        requestAnimationFrame(tryPan);
      } else {
        setSearchParams({}, { replace: true });
      }
    };

    tryPan();
    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams, state.built, sceneApi, state.settings.reducedMotion]);

  useEffect(() => {
    if (state.level > prevLevel.current) {
      setLevelUpShow(state.level);
    }
    prevLevel.current = state.level;
  }, [state.level]);

  useEffect(() => {
    const idx = Math.max(
      0,
      CAR_COLORS.findIndex((color) =>
        color.hex.toLowerCase() === String(state.settings.carColor || "").toLowerCase()
      ),
    );
    setCarColorIdx(idx);
    sceneApi.current?.setCarColor(CAR_COLORS[idx].hex);
  }, [state.settings.carColor, sceneApi]);

  useEffect(() => {
    if (!humanView && !carView) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (carView) {
          sceneApi.current?.exitCarView();
          setCarView(false);
          setRecapJourneyIndex(null);
        }
        if (humanView) {
          sceneApi.current?.exitHumanView();
          setHumanView(false);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [humanView, carView, sceneApi]);

  useEffect(() => {
    if (!relocatingTask) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        sceneApi.current?.exitPlacementMode();
        setRelocatingTask(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [relocatingTask, sceneApi]);

  function startRelocate(task: BuiltTask) {
    const api = sceneApi.current;
    if (!api) return;
    if (carView) {
      api.exitCarView();
      setCarView(false);
    }
    if (humanView) {
      api.exitHumanView();
      setHumanView(false);
    }
    setMobilePanelOpen(false);
    setEditingDetails(null);
    setRelocatingTask(task);
    api.enterPlacementMode(
      (x, z) => {
        dispatch({ type: "RELOCATE_TASK", id: task.id, x, z });
        setRelocatingTask(null);
        setSelectedId(task.id);
        toast(`Relocated "${task.text}" to new plot`, "ok");
        panCameraTo(api, x, z, state.settings.reducedMotion);
      },
      { excludeId: task.id, size: task.size },
    );
  }

  function cancelRelocate() {
    sceneApi.current?.exitPlacementMode();
    setRelocatingTask(null);
  }

  const ws = getWorkspace(state.workspace);
  const activeCity = getActiveCity(state);
  const orderedBuilt = [...state.built].reverse();
  const recapTasks = [...orderedBuilt]
    .filter((task) => task.tags?.includes("weekly-recap"))
    .sort((a, b) => a.t - b.t);
  const recapStops = (() => {
    const seen = new Set<string>();
    return recapTasks.filter((task) => {
      const key = recapJourneyMode === "month"
        ? task.tags?.find((tag) => tag.startsWith("month:")) || task.notes || "Monthly Recap"
        : task.tags?.find((tag) => tag.startsWith("week:")) || task.notes || "Weekly Recap";
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  })();
  const selectedIdx = selectedId ? orderedBuilt.findIndex((b) => b.id === selectedId) : -1;
  const selectedTask = selectedIdx >= 0 ? orderedBuilt[selectedIdx] : null;
  const selectedSection = selectedTask ? getSectionForCategory(selectedTask.category || "office") : null;
  const selectedNotionPage = selectedTask?.notionId
    ? state.notionPages.find((p) => p.id === selectedTask.notionId) || null
    : null;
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
    if (carView) {
      api.exitCarView();
      setCarView(false);
    }
    if (humanView) {
      api.exitHumanView();
      setHumanView(false);
    }
    api.resetCamera(preset);
  }

  function toggleHumanView(startX?: number, startZ?: number) {
    const api = sceneApi.current;
    if (!api) return;
    if (carView) {
      api.exitCarView();
      setCarView(false);
    }
    if (humanView && startX === undefined) {
      api.exitHumanView();
      setHumanView(false);
    } else {
      api.enterHumanView(startX, startZ);
      setHumanView(true);
      toast("Human View: WASD / Arrows to walk, drag to look, Esc to exit", "ok");
    }
  }

  function toggleCarView(startX?: number, startZ?: number) {
    const api = sceneApi.current;
    if (!api) return;
    if (carView && startX === undefined) {
      api.exitCarView();
      setCarView(false);
      setRecapJourneyIndex(null);
      return;
    }
    if (humanView) {
      api.exitHumanView();
      setHumanView(false);
    }
    setSelectedId(null);
    setMobilePanelOpen(false);
    setForestControlsOpen(false);
    setForestBuildOpen(false);
    api.enterCarView(startX, startZ, CAR_COLORS[carColorIdx].hex);
    api.setCarCameraMode(state.settings.carCamera);
    setCarView(true);
    toast("Car View: WASD / Arrows to drive · Shift Turbo · C Camera · Esc Exit", "ok");
  }

  function toggleCarCamera() {
    const nextMode = carTelemetry.camMode === "chase" ? "hood" : "chase";
    sceneApi.current?.setCarCameraMode(nextMode);
  }

  function toggleRecap() {
    if (recapTasks.length === 0) {
      toast("No recap tasks yet — open a Notion page and use \"+ Month & Week Tasks\" to create them", "warn");
      return;
    }
    setRecapOpen((prev) => !prev);
  }

  function startRecapJourney(mode: "month" | "week") {
    setRecapJourneyMode(mode);
    const seen = new Set<string>();
    const stops = recapTasks.filter((task) => {
      const key = mode === "month"
        ? task.tags?.find((tag) => tag.startsWith("month:")) || task.notes || "Monthly Recap"
        : task.tags?.find((tag) => tag.startsWith("week:")) || task.notes || "Weekly Recap";
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (stops.length === 0) return;
    const first = stops[0];
    setRecapJourneyIndex(0);
    setSelectedId(first.id);
    toggleCarView(first.x, first.z);
  }

  function switchRecapTimeline(mode: "month" | "week") {
    setRecapJourneyMode(mode);
    setRecapJourneyIndex(null);
  }

  function selectRecapStop(index: number) {
    const stops = (() => {
      const seen = new Set<string>();
      return recapTasks.filter((task) => {
        const key = recapJourneyMode === "month"
          ? task.tags?.find((tag) => tag.startsWith("month:")) || task.notes || "Monthly Recap"
          : task.tags?.find((tag) => tag.startsWith("week:")) || task.notes || "Weekly Recap";
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    })();
    const stop = stops[index];
    if (!stop) return;
    setRecapJourneyIndex(index);
    setSelectedId(stop.id);
    if (carView) {
      sceneApi.current?.focusCarOnBuilding(stop.x, stop.z);
    } else if (sceneApi.current) {
      panCameraTo(sceneApi.current, stop.x, stop.z, state.settings.reducedMotion);
    }
  }

  function stepRecapJourney(delta: -1 | 1) {
    if (recapJourneyIndex === null || recapStops.length === 0) return;
    const nextIndex = (recapJourneyIndex + delta + recapStops.length) % recapStops.length;
    const nextTask = recapStops[nextIndex];
    setRecapJourneyIndex(nextIndex);
    setSelectedId(nextTask.id);
    sceneApi.current?.focusCarOnBuilding(nextTask.x, nextTask.z);
  }

  const skylineMonthGroups = (() => {
    const groups: { label: string; tasks: BuiltTask[] }[] = [];
    const map = new Map<string, BuiltTask[]>();
    for (const task of recapTasks) {
      const monthTag = task.tags?.find((t) => t.startsWith("month:"));
      const label = monthTag ? monthTag.replace(/^month:/, "") : new Date(task.t).toLocaleString("default", { month: "long" });
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(task);
    }
    for (const [label, tasks] of map) groups.push({ label, tasks });
    return groups;
  })();

  function startSkylineRecap() {
    const api = sceneApi.current;
    if (!api || recapTasks.length === 0) return;
    if (carView) { api.exitCarView(); setCarView(false); }
    if (humanView) { api.exitHumanView(); setHumanView(false); }
    setSelectedId(null);
    setRecapJourneyIndex(null);
    setSkylineRecap(true);
    setSkylineMonth(0);
    api.setAutoRotate(false);
    setAutoRotate(false);
    const cx = recapTasks.reduce((s, t) => s + t.x, 0) / recapTasks.length;
    const cz = recapTasks.reduce((s, t) => s + t.z, 0) / recapTasks.length;
    const spread = Math.max(12, ...recapTasks.map((t) => Math.sqrt((t.x - cx) ** 2 + (t.z - cz) ** 2)));
    animateSkylineCam(api, cx, cz, spread, 0);
  }

  function animateSkylineCam(api: SceneAPI, cx: number, cz: number, spread: number, monthIdx: number) {
    const baseTheta = Math.PI * 0.15 + monthIdx * Math.PI * 0.35;
    const t0 = performance.now();
    const startTarget = api.ctrls.target.clone();
    const startDist = api.ctrls.dist;
    const startTheta = api.ctrls.theta;
    const startPhi = api.ctrls.phi;
    const targetDist = Math.max(35, spread * 2.8 + 15);
    const targetPhi = Math.PI * 0.42;
    const endTarget = startTarget.clone().set(cx * 0.55, 2.5, cz * 0.55);
    function step() {
      const k = Math.min((performance.now() - t0) / 1400, 1);
      const eased = 1 - Math.pow(1 - k, 3);
      api.ctrls.target.lerpVectors(startTarget, endTarget, eased);
      api.ctrls.dist = startDist + (targetDist - startDist) * eased;
      api.ctrls.theta = startTheta + (baseTheta - startTheta) * eased;
      api.ctrls.phi = startPhi + (targetPhi - startPhi) * eased;
      const r = api.ctrls.dist;
      const x = api.ctrls.target.x + r * Math.sin(api.ctrls.phi) * Math.cos(api.ctrls.theta);
      const y = api.ctrls.target.y + r * Math.cos(api.ctrls.phi);
      const z = api.ctrls.target.z + r * Math.sin(api.ctrls.phi) * Math.sin(api.ctrls.theta);
      api.camera.position.set(x, y, z);
      api.camera.lookAt(api.ctrls.target);
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function skylineGoTo(monthIdx: number) {
    const api = sceneApi.current;
    if (!api) return;
    setSkylineMonth(monthIdx);
    const group = skylineMonthGroups[monthIdx];
    if (!group) return;
    const cx = group.tasks.reduce((s, t) => s + t.x, 0) / group.tasks.length;
    const cz = group.tasks.reduce((s, t) => s + t.z, 0) / group.tasks.length;
    const spread = Math.max(8, ...group.tasks.map((t) => Math.sqrt((t.x - cx) ** 2 + (t.z - cz) ** 2)));
    animateSkylineCam(api, cx, cz, spread, monthIdx);
  }

  function exitSkylineRecap() {
    setSkylineRecap(false);
    setSkylineMonth(0);
    if (skylineTimerRef.current) {
      clearInterval(skylineTimerRef.current);
      skylineTimerRef.current = null;
    }
    sceneApi.current?.resetCamera("reset");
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
      {!isVisiting && (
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
          onRelocate={(task) => startRelocate(task)}
        />
      </div>
      )}

      <div className={`dash-canvas${selectedTask && !relocatingTask ? " has-inspector" : ""}`}>
        {visitedCity && (
          <div className="social-visit-banner glass">
            <button type="button" className="ghost" onClick={() => navigate("/social")}>← Social</button>
            <div>
              <strong>{visitedCity.name}</strong>
              <span>by {visitedCity.owner} · Read-only visit</span>
            </div>
          </div>
        )}
        <WorldScene
          apiRef={sceneApi}
          visitBuilt={visitedCity?.built}
          visitWorkspace={visitedCity?.workspace}
          onSelectBuilding={(task) => {
            if (relocatingTask || carView) return;
            setEditingDetails(null);
            handleSelectFromScene(task);
          }}
          onHoverBuilding={setHoveredInfo}
          onCarTelemetry={setCarTelemetry}
        />

        {relocatingTask && (
          <div className="relocate-banner glass" role="status" aria-live="polite">
            <span className="relocate-banner-text">
              📍 Relocating <strong>{relocatingTask.text}</strong> — Click any glowing plot to move it
            </span>
            <div className="relocate-banner-actions">
              <button
                type="button"
                className="build-btn relocate-btn"
                onClick={() => sceneApi.current?.placeAtNearest()}
              >
                Place Nearest
              </button>
              <button
                type="button"
                className="ghost relocate-btn"
                onClick={cancelRelocate}
              >
                Cancel (Esc)
              </button>
            </div>
          </div>
        )}

        {hoveredInfo && hoveredInfo.task.id !== selectedId && (
          <div
            className="city-hover-tip glass"
            style={{
              left: Math.max(12, Math.min(hoveredInfo.x + 14, (typeof window !== "undefined" ? window.innerWidth : 800) - 276)),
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

        {/* Top overlay: Forest Mobile HUD vs Desktop Controls */}
        {isPhoneView ? (
          <div className="forest-top-hud">
            <div className="forest-top-row">
              <button
                type="button"
                className="forest-city-pill"
                onClick={() => setMobilePanelOpen(true)}
                title="Open cities & buildings"
              >
                <span className="forest-dot" style={{ background: ws?.palette[2] || "#10b981" }} />
                <strong>{activeCity?.name || ws?.city || "My City"}</strong>
                <span className="forest-pill-count">{state.built.length}</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="13" height="13">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              <div className="forest-top-icons">
                <button
                  type="button"
                  className="forest-circle-btn"
                  onClick={() => dispatch({ type: "SET_SETTING", key: "night", value: !state.settings.night })}
                  title="Toggle Day / Night"
                  aria-label="Toggle Day or Night"
                >
                  {state.settings.night ? "☀️" : "🌙"}
                </button>
                <button
                  type="button"
                  className={`forest-circle-btn${forestControlsOpen ? " active" : ""}`}
                  onClick={() => setForestControlsOpen((v) => !v)}
                  title="View & Camera Controls"
                  aria-label="View Controls"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="17" height="17">
                    <line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" />
                    <line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" />
                    <line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" />
                    <line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" />
                  </svg>
                </button>
              </div>
            </div>

          </div>
        ) : (
          <div className="city-top-overlay">
            <div className="city-top-left">
              {selectedTask && !relocatingTask && ws && (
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
                        {selectedNotionPage ? (
                          <button
                            type="button"
                            className="build-btn"
                            style={{ height: 34, fontSize: 12, padding: "0 12px" }}
                            onClick={() => navigate(`/notion/${selectedNotionPage.id}`)}
                          >
                            Open Notion Page
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="build-btn"
                            style={{ height: 34, fontSize: 12, padding: "0 12px" }}
                            onClick={() => setNotionTarget({ kind: "built", id: selectedTask.id })}
                          >
                            Open Task Page
                          </button>
                        )}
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
                          onClick={() => startRelocate(selectedTask)}
                          title="Move this building to another plot in the city"
                        >
                          📍 Relocate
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
                className={`city-pill-btn${carView ? " active" : ""}`}
                onClick={() => toggleCarView()}
                title="Drive a 3D car through your city streets"
              >
                🚗 Drive Car
              </button>
              <button
                type="button"
                className={`city-pill-btn${humanView ? " active" : ""}`}
                onClick={() => toggleHumanView()}
                title="Walk through your city at eye level"
              >
                🚶 Human
              </button>
            </div>
          </div>
        )}

        {/* Bottom overlay: Forest Mobile Dock / Sheets vs Desktop Build Form */}
        {isPhoneView ? (
          <>
            {humanView && (
              <HumanViewControls
                compact
                cameraMode={state.settings.humanCamera}
                onCameraMode={() => dispatch({
                  type: "SET_SETTING",
                  key: "humanCamera",
                  value: state.settings.humanCamera === "hood"
                    ? "follow"
                    : state.settings.humanCamera === "follow"
                      ? "chase"
                      : "hood",
                })}
                onStep={(forward, strafe) => sceneApi.current?.stepHuman(forward, strafe)}
                onExit={() => toggleHumanView()}
              />
            )}

            {!isVisiting && !selectedTask && !relocatingTask && !humanView && !carView && (
              <div className="forest-bottom-dock">
                {recapOpen && recapTasks.length > 0 && (
                  <div className="recap-timeline compact" aria-label="Recap timeline">
                    <div className="recap-timeline-tabs">
                      <button
                        type="button"
                        className={recapJourneyMode === "month" ? "active" : ""}
                        onClick={() => startSkylineRecap()}
                      >
                        Month
                      </button>
                      <button
                        type="button"
                        className={recapJourneyMode === "week" ? "active" : ""}
                        onClick={() => switchRecapTimeline("week")}
                      >
                        Week
                      </button>
                    </div>
                    <div className="recap-timeline-track">
                      {recapStops.map((stop, index) => (
                        <button
                          type="button"
                          key={`${recapJourneyMode}-${stop.id}`}
                          className={`recap-timeline-stop${recapJourneyIndex === index ? " active" : ""}`}
                          onClick={() => selectRecapStop(index)}
                        >
                          <span className="recap-timeline-dot" />
                          <span className="recap-timeline-label">
                            {recapJourneyMode === "month"
                              ? (stop.tags?.find((tag) => tag.startsWith("month:")) || "Month").replace(/^month:/, "")
                              : (stop.tags?.find((tag) => tag.startsWith("week:")) || "Week").replace(/^week:/, "")}
                          </span>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="recap-timeline-drive"
                      onClick={() => startRecapJourney(recapJourneyMode)}
                    >
                      🚗 Drive
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  className={`forest-plant-btn recap-toggle${recapOpen ? " active" : ""}`}
                  onClick={toggleRecap}
                >
                  <span aria-hidden="true">🕐</span>
                  <span>Recap</span>
                </button>
                <button
                  type="button"
                  className="forest-plant-btn"
                  onClick={() => setForestBuildOpen(true)}
                >
                  <span aria-hidden="true">＋</span>
                  <span>Build Landmark</span>
                </button>
              </div>
            )}

            {/* Forest Mobile Building Inspector Bottom Sheet */}
            {selectedTask && !relocatingTask && ws && (
              <div className="forest-inspector-sheet glass">
                <div className="msheet-handle" />
                <div className="si-head">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <span className="si-cat">
                      {CATEGORY_INFO[selectedTask.category || "office"]?.icon}{" "}
                      {selectedSection?.label || "City"} · +{SIZE_SCORE[selectedTask.size]} pts
                    </span>
                    <h3>{selectedTask.text}</h3>
                  </div>
                  <div className="si-head-btns">
                    {state.built.length > 1 && (
                      <div className="si-nav">
                        <button type="button" className="icon-btn-sm" onClick={() => stepSelectedBuilding(-1)} title="Previous">‹</button>
                        <span className="si-nav-pos">{selectedIdx + 1}/{state.built.length}</span>
                        <button type="button" className="icon-btn-sm" onClick={() => stepSelectedBuilding(1)} title="Next">›</button>
                      </div>
                    )}
                    <button type="button" className="icon-btn-sm" onClick={() => { setSelectedId(null); setEditingDetails(null); }} title="Close">×</button>
                  </div>
                </div>

                {selectedTask.notes && (
                  <p className="si-notes-text">{selectedTask.notes}</p>
                )}

                <div className="forest-sheet-actions">
                  {selectedNotionPage ? (
                    <button
                      type="button"
                      className="build-btn forest-act-btn"
                      onClick={() => navigate(`/notion/${selectedNotionPage.id}`)}
                    >
                      Open Notion Page
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="build-btn forest-act-btn"
                      onClick={() => setNotionTarget({ kind: "built", id: selectedTask.id })}
                    >
                      Task Page
                    </button>
                  )}
                  <button type="button" className="ghost forest-act-btn" onClick={() => startRelocate(selectedTask)}>
                    📍 Relocate
                  </button>
                  <button type="button" className="ghost forest-act-btn" onClick={() => setEditingTask(selectedTask)}>
                    Style 3D
                  </button>
                  <button type="button" className="ghost forest-act-btn" onClick={() => toggleHumanView(selectedTask.x, selectedTask.z + 7.5)}>
                    🚶 Visit
                  </button>
                  <button
                    type="button"
                    className="ghost danger forest-act-btn"
                    onClick={() => {
                      dispatch({ type: "REMOVE_TASK", id: selectedTask.id });
                      setSelectedId(null);
                      toast("Landmark removed", "warn");
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}

            {/* Forest Mobile Build Sheet */}
            {forestBuildOpen && !isVisiting && (
              <div className="msheet-backdrop" onClick={(e) => e.target === e.currentTarget && setForestBuildOpen(false)}>
                <div className="msheet">
                  <div className="msheet-handle" />
                  <div className="msheet-head">
                    <h3>Build Landmark</h3>
                    <button type="button" className="icon-btn-sm" onClick={() => setForestBuildOpen(false)}>×</button>
                  </div>
                  <BuildForm sceneApi={sceneApi} humanView={humanView} />
                </div>
              </div>
            )}

            {/* Forest Mobile View & Camera Controls Sheet */}
            {forestControlsOpen && (
              <div className="msheet-backdrop" onClick={(e) => e.target === e.currentTarget && setForestControlsOpen(false)}>
                <div className="msheet">
                  <div className="msheet-handle" />
                  <div className="msheet-head">
                    <h3>City Camera & View</h3>
                    <button type="button" className="icon-btn-sm" onClick={() => setForestControlsOpen(false)}>×</button>
                  </div>
                  <div className="forest-ctrl-grid">
                    <button type="button" className="build-btn" onClick={() => toggleCarView()}>🚗 Drive Car</button>
                    <button type="button" className="ghost" onClick={() => { setForestControlsOpen(false); toggleHumanView(); }}>🚶 Walk View</button>
                    <button type="button" className="ghost" onClick={() => { applyPreset("iso"); setForestControlsOpen(false); }}>Isometric</button>
                    <button type="button" className="ghost" onClick={() => { applyPreset("top"); setForestControlsOpen(false); }}>Top View</button>
                    <button type="button" className="ghost" onClick={() => { applyPreset("street"); setForestControlsOpen(false); }}>Street View</button>
                    <button type="button" className="ghost" onClick={() => { applyPreset("reset"); setForestControlsOpen(false); }}>Reset Cam</button>
                    <button type="button" className={`ghost${showLabels ? " has-custom" : ""}`} onClick={toggleLabels}>
                      {showLabels ? "Names: On" : "Names: Off"}
                    </button>
                    <button type="button" className={`ghost${autoRotate ? " has-custom" : ""}`} onClick={toggleAutoRotate}>
                      {autoRotate ? "Orbit: On" : "Orbit: Off"}
                    </button>
                    <button type="button" className="ghost" onClick={() => { setForestControlsOpen(false); setMobilePanelOpen(true); }}>
                      Buildings ({state.built.length})
                    </button>
                    <button type="button" className="ghost" onClick={() => { setForestControlsOpen(false); setCreateCityOpen(true); }}>
                      + New City
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : !carView ? (
          <div className="city-bottom-overlay">
            <div className="city-bottom-left">
              {recapOpen && recapTasks.length > 0 && !humanView && (
                <div className="recap-timeline" aria-label="Recap timeline">
                  <div className="recap-timeline-tabs">
                    <button
                      type="button"
                      className={recapJourneyMode === "month" ? "active" : ""}
                      onClick={() => startSkylineRecap()}
                    >
                      🗓️ Month
                    </button>
                    <button
                      type="button"
                      className={recapJourneyMode === "week" ? "active" : ""}
                      onClick={() => switchRecapTimeline("week")}
                    >
                      📅 Week
                    </button>
                  </div>
                  <div className="recap-timeline-track">
                    {recapStops.map((stop, index) => (
                      <button
                        type="button"
                        key={`${recapJourneyMode}-${stop.id}`}
                        className={`recap-timeline-stop${recapJourneyIndex === index ? " active" : ""}`}
                        onClick={() => selectRecapStop(index)}
                      >
                        <span className="recap-timeline-dot" />
                        <span className="recap-timeline-label">
                          {recapJourneyMode === "month"
                            ? (stop.tags?.find((tag) => tag.startsWith("month:")) || "Month").replace(/^month:/, "")
                            : (stop.tags?.find((tag) => tag.startsWith("week:")) || "Week").replace(/^week:/, "")}
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="recap-timeline-drive"
                    onClick={() => startRecapJourney(recapJourneyMode)}
                  >
                    🚗 Drive timeline
                  </button>
                </div>
              )}
              {humanView && (
                <HumanViewControls
                  cameraMode={state.settings.humanCamera}
                  onCameraMode={() => dispatch({
                    type: "SET_SETTING",
                    key: "humanCamera",
                    value: state.settings.humanCamera === "hood"
                      ? "follow"
                      : state.settings.humanCamera === "follow"
                        ? "chase"
                        : "hood",
                  })}
                  onStep={(forward, strafe) => sceneApi.current?.stepHuman(forward, strafe)}
                  onExit={() => toggleHumanView()}
                />
              )}
            </div>

            {!isPhoneView && !isVisiting && (
              <div className={`dash-build-sheet${humanView ? " human-view-build" : ""}`}>
                <BuildForm sceneApi={sceneApi} humanView={humanView} />
              </div>
            )}

            <div className="cam glass">
              <button
                className={`icon-btn${recapOpen ? " active" : ""}`}
                title="Recap journey"
                onClick={toggleRecap}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </button>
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
                  sceneApi.current?.zoomCamera(0.85);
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
                  sceneApi.current?.zoomCamera(1.18);
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /><line x1="8" y1="11" x2="14" y2="11" />
                </svg>
              </button>
            </div>
          </div>
        ) : null}

        {/* Interactive Car Driving HUD (works on both Desktop & Mobile/Phone View) */}
        {carView && (
          <div className="car-hud">
            {recapJourneyIndex !== null && recapStops[recapJourneyIndex] && (
              <div className="recap-journey glass">
                <button
                  type="button"
                  className="car-mini-btn"
                  onClick={() => stepRecapJourney(-1)}
                  title="Previous recap stop"
                >
                  ‹
                </button>
                <div className="recap-journey-copy">
                  <span>
                    {recapJourneyMode === "month" ? "Month" : "Week"} {recapJourneyIndex + 1} / {recapStops.length}
                  </span>
                  <strong>{recapStops[recapJourneyIndex].notes || recapStops[recapJourneyIndex].text}</strong>
                </div>
                <button
                  type="button"
                  className="car-mini-btn"
                  onClick={() => stepRecapJourney(1)}
                  title="Next recap stop"
                >
                  ›
                </button>
              </div>
            )}
            <div className="car-hud-top glass">
              <div className="car-telemetry-pill">
                <span className="car-gear">{carTelemetry.gear}</span>
                <span>·</span>
                <strong>{carTelemetry.speedKmh} km/h</strong>
                <span>·</span>
                <button
                  type="button"
                  className="car-mini-btn"
                  onClick={toggleCarCamera}
                  title="Switch camera angle (C)"
                >
                  {carTelemetry.camMode === "chase" ? "Chase" : "Hood"}
                </button>
                <span>·</span>
                <button
                  type="button"
                  className="car-mini-btn danger"
                  onClick={() => toggleCarView()}
                  title="Exit Car View (Esc)"
                >
                  Exit Car
                </button>
              </div>
            </div>

            <div className="car-controls-row">
              <div className="car-pad-group">
                <button
                  type="button"
                  className="car-pedal steer"
                  aria-label="Steer Left"
                  onPointerDown={() => sceneApi.current?.setCarControl({ steer: -1 })}
                  onPointerUp={() => sceneApi.current?.setCarControl({ steer: 0 })}
                  onPointerLeave={() => sceneApi.current?.setCarControl({ steer: 0 })}
                  onPointerCancel={() => sceneApi.current?.setCarControl({ steer: 0 })}
                >
                  ◀
                </button>
                <button
                  type="button"
                  className="car-pedal steer"
                  aria-label="Steer Right"
                  onPointerDown={() => sceneApi.current?.setCarControl({ steer: 1 })}
                  onPointerUp={() => sceneApi.current?.setCarControl({ steer: 0 })}
                  onPointerLeave={() => sceneApi.current?.setCarControl({ steer: 0 })}
                  onPointerCancel={() => sceneApi.current?.setCarControl({ steer: 0 })}
                >
                  ▶
                </button>
              </div>

              {!isPhoneView && (
                <div className="car-keys-hint glass">
                  <span>WASD / Arrows to drive · Shift Turbo · Space Brake · C Camera · Drag to peek</span>
                </div>
              )}

              <div className="car-pad-group">
                <button
                  type="button"
                  className="car-pedal rev"
                  aria-label="Brake or Reverse"
                  onPointerDown={() => sceneApi.current?.setCarControl({ throttle: -1 })}
                  onPointerUp={() => sceneApi.current?.setCarControl({ throttle: 0 })}
                  onPointerLeave={() => sceneApi.current?.setCarControl({ throttle: 0 })}
                  onPointerCancel={() => sceneApi.current?.setCarControl({ throttle: 0 })}
                >
                  Rev
                </button>
                <button
                  type="button"
                  className="car-pedal gas"
                  aria-label="Accelerate"
                  onPointerDown={() => sceneApi.current?.setCarControl({ throttle: 1 })}
                  onPointerUp={() => sceneApi.current?.setCarControl({ throttle: 0 })}
                  onPointerLeave={() => sceneApi.current?.setCarControl({ throttle: 0 })}
                  onPointerCancel={() => sceneApi.current?.setCarControl({ throttle: 0 })}
                >
                  Gas
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {skylineRecap && (
        <div className="skyline-recap-overlay">
          <div className="skyline-letterbox top" />
          <div className="skyline-letterbox bottom" />
          <div className="skyline-vignette" />

          <button type="button" className="skyline-exit" onClick={exitSkylineRecap}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="18" height="18">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            Exit
          </button>

          <div className="skyline-title-bar">
            <span className="skyline-city-name">{getActiveCity(state)?.name || "Your City"}</span>
            <span className="skyline-subtitle">Journey Recap</span>
          </div>

          <div className="skyline-month-strip">
            {skylineMonthGroups.map((group, i) => (
              <button
                key={group.label}
                type="button"
                className={`skyline-month-pill${skylineMonth === i ? " active" : ""}`}
                onClick={() => skylineGoTo(i)}
              >
                <span className="skyline-month-name">{group.label}</span>
                <span className="skyline-month-count">{group.tasks.length} build{group.tasks.length !== 1 ? "s" : ""}</span>
              </button>
            ))}
          </div>

          {skylineMonthGroups[skylineMonth] && (
            <div className="skyline-info-card glass">
              <h3>{skylineMonthGroups[skylineMonth].label}</h3>
              <div className="skyline-info-tasks">
                {skylineMonthGroups[skylineMonth].tasks.map((task) => (
                  <div key={task.id} className="skyline-task-row">
                    <span className="skyline-task-icon">{CATEGORY_INFO[task.category || "office"]?.icon || "🏢"}</span>
                    <div className="skyline-task-detail">
                      <strong>{task.text}</strong>
                      {task.notes && <span>{task.notes}</span>}
                    </div>
                    <span className="skyline-task-size">{task.size}</span>
                  </div>
                ))}
              </div>
              <div className="skyline-info-stats">
                <span>{skylineMonthGroups[skylineMonth].tasks.length} landmarks</span>
                <span>{skylineMonthGroups[skylineMonth].tasks.reduce((s, t) => s + SIZE_SCORE[t.size], 0)} pts</span>
              </div>
            </div>
          )}

          <div className="skyline-nav-row">
            <button
              type="button"
              className="skyline-nav-btn"
              disabled={skylineMonth <= 0}
              onClick={() => skylineGoTo(skylineMonth - 1)}
            >
              ‹ Prev
            </button>
            <span className="skyline-nav-pos">{skylineMonth + 1} / {skylineMonthGroups.length}</span>
            <button
              type="button"
              className="skyline-nav-btn"
              disabled={skylineMonth >= skylineMonthGroups.length - 1}
              onClick={() => skylineGoTo(skylineMonth + 1)}
            >
              Next ›
            </button>
          </div>
        </div>
      )}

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
