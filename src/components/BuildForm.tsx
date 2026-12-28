import { useState } from "react";
import { useBuildTask } from "../store";
import { useToast } from "../ToastContext";
import { SIZES, CATEGORIES } from "../constants";
import type { Size, BuildCategory, BuildingCustom } from "../types";
import type { SceneAPI } from "../scene/WorldScene";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import BuildingCustomizer from "./BuildingCustomizer";

interface Props {
  sceneApi?: React.MutableRefObject<SceneAPI | null>;
  humanView?: boolean;
}

export default function BuildForm({ sceneApi, humanView }: Props) {
  const [text, setText] = useState("");
  const [size, setSize] = useState<Size>("medium");
  const [category, setCategory] = useState<BuildCategory>("office");
  const [custom, setCustom] = useState<BuildingCustom | undefined>(undefined);
  const [placing, setPlacing] = useState(false);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const buildTask = useBuildTask();
  const toast = useToast();

  function startPlacement(taskName: string, taskSize: Size, taskCategory: BuildCategory, taskCustom?: BuildingCustom) {
    const api = sceneApi?.current;
    if (api) {
      setPlacing(true);
      toast("Click an empty plot to place your building", "ok");
      api.enterPlacementMode((x: number, z: number) => {
        buildTask(taskName, taskSize, { category: taskCategory, custom: taskCustom, x, z });
        setText("");
        setPlacing(false);
      });
    } else {
      buildTask(taskName, taskSize, { category: taskCategory, custom: taskCustom });
      setText("");
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    startPlacement(text.trim(), size, category, custom);
  }

  function handleCancel() {
    const api = sceneApi?.current;
    if (api) api.exitPlacementMode();
    setPlacing(false);
  }

  if (!expanded && !placing) {
    return (
      <button
        type="button"
        className="build-landmark-trigger"
        onClick={() => setExpanded(true)}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
        Build Landmark
      </button>
    );
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="build-form-container dash-build-form">
        <div className="msheet-handle" onClick={() => { if (!placing) setExpanded(false); }} />
        <div className="build-form-row">
          <div className="bf-name-wrap">
            <span className="lbl">Name</span>
            <input
              className="input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="What did you accomplish?"
              disabled={placing}
              autoFocus
            />
          </div>
          <div className="bf-size-wrap">
            <span className="lbl">Size</span>
            <select className="select" value={size} onChange={(e) => setSize(e.target.value as Size)} disabled={placing}>
              {SIZES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          {!placing ? (
            <div className="bf-actions">
              <button
                type="button"
                className={`ghost customize-trigger bf-btn${custom ? " has-custom" : ""}`}
                onClick={() => setShowCustomizer(true)}
                title="Customize colors, roof, height & details"
              >
                Customize
              </button>
              <button type="submit" className="build-btn bf-btn">
                Build Landmark
              </button>
            </div>
          ) : (
            <div className="bf-actions">
              {humanView && (
                <button
                  type="button"
                  className="build-btn bf-btn"
                  onClick={() => sceneApi?.current?.placeAtNearest()}
                  title="Place building at the nearest available plot"
                >
                  Place Here
                </button>
              )}
              <button type="button" className="ghost danger bf-btn" style={{ height: 44 }} onClick={handleCancel}>
                Cancel
              </button>
            </div>
          )}
        </div>
        <div className="category-picker">
          {CATEGORIES.map((cat) => {
            const info = CATEGORY_INFO[cat];
            return (
              <button
                key={cat}
                type="button"
                className={`category-chip ${category === cat ? "active" : ""}`}
                onClick={() => setCategory(cat)}
                disabled={placing}
                title={info.desc}
              >
                <span className="category-icon">{info.icon}</span>
                <span className="category-label">{info.label}</span>
              </button>
            );
          })}
        </div>
      </form>
      {placing && (
        <div className="placement-hint">
          📍 Click a glowing plot to place your building
        </div>
      )}

      {showCustomizer && (
        <BuildingCustomizer
          title="Customize & Place Building"
          submitLabel="Place on City Plot"
          initialText={text}
          initialSize={size}
          initialCategory={category}
          initialCustom={custom}
          onClose={() => setShowCustomizer(false)}
          onApply={(res) => {
            setText(res.text);
            setSize(res.size);
            setCategory(res.category);
            setCustom(res.custom);
            setShowCustomizer(false);
            startPlacement(res.text, res.size, res.category, res.custom);
          }}
        />
      )}
    </>
  );
}
