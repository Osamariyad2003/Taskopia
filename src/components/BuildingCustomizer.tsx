import { useState } from "react";
import { useStoreDispatch } from "../store";
import { useToast } from "../ToastContext";
import { SIZES, CATEGORIES, BUILDING_PRESETS, COLOR_SWATCHES } from "../constants";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import BuildingPreview3D from "./BuildingPreview3D";
import type { BuildCategory, BuildingCustom, RoofStyle, RooftopFeature, Size } from "../types";

export interface CustomizerResult {
  text: string;
  size: Size;
  category: BuildCategory;
  custom: BuildingCustom;
}

interface Props {
  title?: string;
  submitLabel?: string;
  initialText?: string;
  initialSize?: Size;
  initialCategory?: BuildCategory;
  initialCustom?: BuildingCustom;
  seed?: number;
  showNameInput?: boolean;
  onApply: (result: CustomizerResult) => void;
  onClose: () => void;
}

const ROOF_STYLES: { id: RoofStyle; label: string }[] = [
  { id: "auto", label: "Default" },
  { id: "flat", label: "Flat" },
  { id: "gable", label: "Peaked" },
  { id: "dome", label: "Dome" },
  { id: "spire", label: "Spire" },
];

const ROOFTOPS: { id: RooftopFeature; label: string }[] = [
  { id: "none", label: "Clean" },
  { id: "antenna", label: "Antenna" },
  { id: "garden", label: "Rooftop Garden" },
  { id: "helipad", label: "Helipad" },
  { id: "chimney", label: "Chimney" },
  { id: "sign", label: "Neon Sign" },
];

const ROTATIONS = [0, 90, 180, 270];

export default function BuildingCustomizer({
  title = "Customize Building",
  submitLabel = "Apply & Build",
  initialText = "",
  initialSize = "medium",
  initialCategory = "office",
  initialCustom,
  seed = 42,
  showNameInput = true,
  onApply,
  onClose,
}: Props) {
  const dispatch = useStoreDispatch();
  const toast = useToast();

  const [text, setText] = useState(initialText);
  const [size, setSize] = useState<Size>(initialSize);
  const [category, setCategory] = useState<BuildCategory>(initialCategory);
  const [custom, setCustom] = useState<BuildingCustom>({
    primaryColor: "#1d3557",
    accentColor: "#7ee0b1",
    windowColor: "#ffe49e",
    roofStyle: "auto",
    rooftop: "none",
    heightScale: 1,
    widthScale: 1,
    rotation: 0,
    glowing: true,
    ...initialCustom,
  });
  const [blueprintName, setBlueprintName] = useState("");
  const [savingBp, setSavingBp] = useState(false);

  const isArchitecture = category === "office" || category === "house" || category === "cafe" || category === "restaurant";

  function patchCustom(patch: Partial<BuildingCustom>) {
    setCustom((prev) => ({ ...prev, ...patch }));
  }

  function handleSaveBlueprint() {
    const bpName = blueprintName.trim() || `${CATEGORY_INFO[category].label} Style`;
    dispatch({ type: "SAVE_BLUEPRINT", name: bpName, category, size, custom });
    toast(`Saved blueprint "${bpName}"`, "ok");
    setBlueprintName("");
    setSavingBp(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onApply({
      text: text.trim() || `Custom ${CATEGORY_INFO[category].label}`,
      size,
      category,
      custom,
    });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card customizer-modal" onClick={(e) => e.stopPropagation()}>
        <div className="customizer-header">
          <div>
            <p className="eyebrow">Building Studio</p>
            <h2>{title}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} title="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="customizer-body">
          <div className="customizer-left">
            <BuildingPreview3D category={category} size={size} custom={custom} seed={seed} height={260} />

            <div className="customizer-section">
              <span className="lbl">Style Presets</span>
              <div className="preset-grid">
                {BUILDING_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="preset-btn"
                    onClick={() => patchCustom(p.custom)}
                    title={p.desc}
                  >
                    <span className="preset-dots">
                      <i style={{ background: p.custom.primaryColor }} />
                      <i style={{ background: p.custom.accentColor }} />
                      <i style={{ background: p.custom.windowColor }} />
                    </span>
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="customizer-blueprint-bar">
              {!savingBp ? (
                <button type="button" className="ghost" onClick={() => setSavingBp(true)} style={{ width: "100%" }}>
                  Save Design as Blueprint
                </button>
              ) : (
                <div className="bp-save-row">
                  <input
                    className="input"
                    placeholder="Blueprint name..."
                    value={blueprintName}
                    onChange={(e) => setBlueprintName(e.target.value)}
                    autoFocus
                  />
                  <button type="button" className="build-btn" onClick={handleSaveBlueprint} style={{ height: 42 }}>
                    Save
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="customizer-right">
            {showNameInput && (
              <div className="customizer-row-2">
                <div className="customizer-name-wrap">
                  <span className="lbl">Task / Landmark Name</span>
                  <input
                    className="input"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="e.g., Launch v2 Landing Page"
                  />
                </div>
                <div className="customizer-size-wrap">
                  <span className="lbl">Size</span>
                  <select className="select" value={size} onChange={(e) => setSize(e.target.value as Size)}>
                    {SIZES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="customizer-section">
              <span className="lbl">Structure Type</span>
              <div className="category-picker">
                {CATEGORIES.map((cat) => {
                  const info = CATEGORY_INFO[cat];
                  return (
                    <button
                      key={cat}
                      type="button"
                      className={`category-chip ${category === cat ? "active" : ""}`}
                      onClick={() => setCategory(cat)}
                    >
                      <span className="category-icon">{info.icon}</span>
                      <span className="category-label">{info.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="customizer-colors-grid">
              <div className="color-control">
                <span className="lbl">Primary Color</span>
                <div className="color-input-row">
                  <input
                    type="color"
                    className="color-picker-native"
                    value={custom.primaryColor || "#1d3557"}
                    onChange={(e) => patchCustom({ primaryColor: e.target.value })}
                  />
                  <div className="swatch-row">
                    {COLOR_SWATCHES.slice(0, 7).map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={`swatch-dot${custom.primaryColor === hex ? " active" : ""}`}
                        style={{ background: hex }}
                        onClick={() => patchCustom({ primaryColor: hex })}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="color-control">
                <span className="lbl">Accent & Roof</span>
                <div className="color-input-row">
                  <input
                    type="color"
                    className="color-picker-native"
                    value={custom.accentColor || "#7ee0b1"}
                    onChange={(e) => patchCustom({ accentColor: e.target.value })}
                  />
                  <div className="swatch-row">
                    {COLOR_SWATCHES.slice(8, 15).map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={`swatch-dot${custom.accentColor === hex ? " active" : ""}`}
                        style={{ background: hex }}
                        onClick={() => patchCustom({ accentColor: hex })}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="color-control">
                <span className="lbl">Windows & Lights</span>
                <div className="color-input-row">
                  <input
                    type="color"
                    className="color-picker-native"
                    value={custom.windowColor || "#ffe49e"}
                    onChange={(e) => patchCustom({ windowColor: e.target.value })}
                  />
                  <label className="mini-toggle">
                    <input
                      type="checkbox"
                      checked={custom.glowing !== false}
                      onChange={(e) => patchCustom({ glowing: e.target.checked })}
                    />
                    <span>Lit Windows</span>
                  </label>
                </div>
              </div>
            </div>

            {isArchitecture && (
              <>
                <div className="customizer-section">
                  <span className="lbl">Roof Silhouette</span>
                  <div className="pill-row">
                    {ROOF_STYLES.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        className={`pill-btn${(custom.roofStyle || "auto") === r.id ? " active" : ""}`}
                        onClick={() => patchCustom({ roofStyle: r.id })}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="customizer-section">
                  <span className="lbl">Rooftop Feature</span>
                  <div className="pill-row">
                    {ROOFTOPS.map((rt) => (
                      <button
                        key={rt.id}
                        type="button"
                        className={`pill-btn${(custom.rooftop || "none") === rt.id ? " active" : ""}`}
                        onClick={() => patchCustom({ rooftop: rt.id })}
                      >
                        {rt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="customizer-sliders">
              <div>
                <div className="slider-head">
                  <span className="lbl">Height</span>
                  <span className="slider-val">{(custom.heightScale ?? 1).toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.6}
                  step={0.05}
                  value={custom.heightScale ?? 1}
                  onChange={(e) => patchCustom({ heightScale: parseFloat(e.target.value) })}
                  className="range-input"
                />
              </div>

              <div>
                <div className="slider-head">
                  <span className="lbl">Width</span>
                  <span className="slider-val">{(custom.widthScale ?? 1).toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={1.3}
                  step={0.05}
                  value={custom.widthScale ?? 1}
                  onChange={(e) => patchCustom({ widthScale: parseFloat(e.target.value) })}
                  className="range-input"
                />
              </div>

              <div>
                <span className="lbl">Orientation</span>
                <div className="pill-row">
                  {ROTATIONS.map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      className={`pill-btn${(custom.rotation ?? 0) === deg ? " active" : ""}`}
                      onClick={() => patchCustom({ rotation: deg })}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="customizer-actions">
              <button type="button" className="ghost" onClick={onClose}>Cancel</button>
              <button type="submit" className="build-btn">{submitLabel}</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
