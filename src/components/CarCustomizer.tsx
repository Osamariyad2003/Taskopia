import { useStore } from "../store";
import { CAR_COLORS } from "../scene/playerCar";
import { CarPreview3D } from "./ViewPreviews3D";

interface Props {
  onClose: () => void;
}

export default function CarCustomizer({ onClose }: Props) {
  const { state, dispatch } = useStore();
  const size = state.settings.carSize;
  const accents = ["#d8e0e8", "#111827", "#d4a853", "#ef4444"];
  const styles = [
    { id: "sleek" as const, name: "Sleek", detail: "Clean lines" },
    { id: "classic" as const, name: "Classic", detail: "Chrome details" },
    { id: "sport" as const, name: "Sport", detail: "Bold stance" },
  ];

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card car-customizer-modal" role="dialog" aria-modal="true" aria-label="Customize car">
        <div className="customizer-header">
          <div>
            <span className="settings-eyebrow">City vehicle</span>
            <h2>Customize Car</h2>
          </div>
          <button type="button" className="icon-btn-sm" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="car-customizer-body">
          <div className="car-customizer-preview">
            <CarPreview3D
              color={state.settings.carColor}
              accent={state.settings.carAccent}
              size={size}
              style={state.settings.carStyle}
              height={330}
            />
            <span className="car-preview-label">
              {CAR_COLORS.find((color) => color.hex === state.settings.carColor)?.name || "Custom"} · {size}
            </span>
          </div>

          <div className="car-customizer-controls">
            <div className="car-setting-block">
              <span className="car-setting-label">Car color</span>
              <div className="car-color-grid" role="radiogroup" aria-label="Car color">
                {CAR_COLORS.map((color) => (
                  <button
                    key={color.hex}
                    type="button"
                    role="radio"
                    aria-checked={state.settings.carColor === color.hex}
                    className={`car-color-choice${state.settings.carColor === color.hex ? " active" : ""}`}
                    onClick={() => dispatch({ type: "SET_SETTING", key: "carColor", value: color.hex })}
                  >
                    <i style={{ background: color.hex }} />
                    <span>{color.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="car-setting-block">
              <span className="car-setting-label">Camera</span>
              <div className="settings-choice-row" role="radiogroup" aria-label="Car camera">
                {(["chase", "hood"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={state.settings.carCamera === mode}
                    className={`settings-choice${state.settings.carCamera === mode ? " active" : ""}`}
                    onClick={() => dispatch({ type: "SET_SETTING", key: "carCamera", value: mode })}
                  >
                    <strong>{mode === "chase" ? "Chase" : "Hood"}</strong>
                    <span>{mode === "chase" ? "See the road ahead" : "First-person view"}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="car-setting-block">
              <span className="car-setting-label">Accent</span>
              <div className="accent-swatch-row" role="radiogroup" aria-label="Car accent">
                {accents.map((accent) => (
                  <button
                    key={accent}
                    type="button"
                    role="radio"
                    aria-checked={state.settings.carAccent === accent}
                    className={`accent-swatch${state.settings.carAccent === accent ? " active" : ""}`}
                    style={{ background: accent }}
                    onClick={() => dispatch({ type: "SET_SETTING", key: "carAccent", value: accent })}
                    aria-label={`Accent ${accent}`}
                  />
                ))}
              </div>
            </div>

            <div className="car-setting-block">
              <span className="car-setting-label">Style</span>
              <div className="settings-choice-row three" role="radiogroup" aria-label="Car style">
                {styles.map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    role="radio"
                    aria-checked={state.settings.carStyle === style.id}
                    className={`settings-choice compact${state.settings.carStyle === style.id ? " active" : ""}`}
                    onClick={() => dispatch({ type: "SET_SETTING", key: "carStyle", value: style.id })}
                  >
                    <strong>{style.name}</strong>
                    <span>{style.detail}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="car-setting-block">
              <span className="car-setting-label">Car size</span>
              <div className="settings-choice-row three" role="radiogroup" aria-label="Car size">
                {(["compact", "standard", "large"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={size === option}
                    className={`settings-choice compact${size === option ? " active" : ""}`}
                    onClick={() => dispatch({ type: "SET_SETTING", key: "carSize", value: option })}
                  >
                    <strong>{option[0].toUpperCase() + option.slice(1)}</strong>
                    <span>{option === "compact" ? "Quick handling" : option === "standard" ? "Balanced" : "More presence"}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="car-setting-block">
              <span className="car-setting-label">Top speed</span>
              <div className="settings-choice-row three" role="radiogroup" aria-label="Top speed">
                {(["cruise", "sport", "turbo"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={state.settings.carSpeed === option}
                    className={`settings-choice compact${state.settings.carSpeed === option ? " active" : ""}`}
                    onClick={() => dispatch({ type: "SET_SETTING", key: "carSpeed", value: option })}
                  >
                    <strong>{option[0].toUpperCase() + option.slice(1)}</strong>
                    <span>{option === "cruise" ? "Relaxed" : option === "sport" ? "Balanced" : "Fastest"}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="car-setting-block">
              <span className="car-setting-label">Car sound</span>
              <div className="settings-choice-row" role="radiogroup" aria-label="Car sound">
                {([true, false] as const).map((enabled) => (
                  <button
                    key={String(enabled)}
                    type="button"
                    role="radio"
                    aria-checked={state.settings.carSound === enabled}
                    className={`settings-choice${state.settings.carSound === enabled ? " active" : ""}`}
                    onClick={() => dispatch({ type: "SET_SETTING", key: "carSound", value: enabled })}
                  >
                    <strong>{enabled ? "With sound" : "Without sound"}</strong>
                    <span>{enabled ? "Engine and tire audio" : "Silent driving"}</span>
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
