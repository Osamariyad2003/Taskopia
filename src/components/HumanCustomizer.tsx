import { useStore } from "../store";
import { HumanPreview3D } from "./ViewPreviews3D";

interface Props {
  onClose: () => void;
}

const outfits = [
  { id: "green" as const, name: "Forest", color: "#10b981" },
  { id: "blue" as const, name: "Ocean", color: "#3b82f6" },
  { id: "amber" as const, name: "Amber", color: "#f59e0b" },
  { id: "violet" as const, name: "Violet", color: "#8b5cf6" },
];

const skins = [
  { id: "fair" as const, name: "Fair", color: "#f1d2b6" },
  { id: "tan" as const, name: "Tan", color: "#c9956d" },
  { id: "brown" as const, name: "Brown", color: "#8d5b45" },
  { id: "deep" as const, name: "Deep", color: "#553426" },
];

export default function HumanCustomizer({ onClose }: Props) {
  const { state, dispatch } = useStore();
  const outfit = outfits.find((item) => item.id === state.settings.humanOutfit) || outfits[0];
  const skin = skins.find((item) => item.id === state.settings.humanSkin) || skins[1];

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card human-customizer-modal" role="dialog" aria-modal="true" aria-label="Customize human view">
        <div className="customizer-header">
          <div>
            <span className="settings-eyebrow">Walk mode</span>
            <h2>Customize Human</h2>
          </div>
          <button type="button" className="icon-btn-sm" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="human-customizer-body">
          <div className="human-customizer-preview">
            <HumanPreview3D
              outfit={outfit.color}
              skin={skin.color}
              heightSetting={state.settings.humanHeight}
              height={330}
            />
          </div>

          <div className="human-customizer-controls">
            <div className="car-setting-block">
              <span className="car-setting-label">Camera</span>
              <div className="settings-choice-row">
                {(["hood", "follow", "chase"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`settings-choice${state.settings.humanCamera === mode ? " active" : ""}`}
                    onClick={() => dispatch({ type: "SET_SETTING", key: "humanCamera", value: mode })}
                  >
                    <strong>{mode === "hood" ? "Hood" : mode === "follow" ? "Follow" : "Chase"}</strong>
                    <span>{mode === "hood" ? "First-person" : mode === "follow" ? "Third-person" : "Behind & above"}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="car-setting-block">
              <span className="car-setting-label">Outfit</span>
              <div className="accent-swatch-row">
                {outfits.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`outfit-choice${state.settings.humanOutfit === item.id ? " active" : ""}`}
                    onClick={() => dispatch({ type: "SET_SETTING", key: "humanOutfit", value: item.id })}
                  >
                    <i style={{ background: item.color }} />
                    <span>{item.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="car-setting-block">
              <span className="car-setting-label">Skin tone</span>
              <div className="accent-swatch-row">
                {skins.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`accent-swatch${state.settings.humanSkin === item.id ? " active" : ""}`}
                    style={{ background: item.color }}
                    onClick={() => dispatch({ type: "SET_SETTING", key: "humanSkin", value: item.id })}
                    aria-label={item.name}
                  />
                ))}
              </div>
            </div>

            <div className="car-setting-block">
              <span className="car-setting-label">Height</span>
              <div className="settings-choice-row three">
                {(["short", "standard", "tall"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={`settings-choice compact${state.settings.humanHeight === option ? " active" : ""}`}
                    onClick={() => dispatch({ type: "SET_SETTING", key: "humanHeight", value: option })}
                  >
                    <strong>{option[0].toUpperCase() + option.slice(1)}</strong>
                  </button>
                ))}
              </div>
            </div>

            <div className="car-setting-block">
              <span className="car-setting-label">Walking pace</span>
              <div className="settings-choice-row three">
                {(["walk", "brisk", "run"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={`settings-choice compact${state.settings.humanSpeed === option ? " active" : ""}`}
                    onClick={() => dispatch({ type: "SET_SETTING", key: "humanSpeed", value: option })}
                  >
                    <strong>{option[0].toUpperCase() + option.slice(1)}</strong>
                    <span>{option === "walk" ? "Relaxed" : option === "brisk" ? "Balanced" : "Fastest"}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="customizer-actions">
          <button type="button" className="build-btn" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
