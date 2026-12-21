interface Props {
  onStep: (forward: number, strafe: number) => void;
  onExit: () => void;
  onCameraMode?: () => void;
  cameraMode?: "hood" | "follow" | "chase";
  compact?: boolean;
}

export default function HumanViewControls({ onStep, onExit, onCameraMode, cameraMode = "hood", compact = false }: Props) {
  return (
    <div className={`human-hud glass${compact ? " human-hud-compact" : ""}`}>
      {!compact && (
        <div className="human-hud-info">
          <strong>Human View</strong>
          <span>Walk · Drag to look · Shift to sprint</span>
        </div>
      )}
      <div className="human-hud-controls">
        <button type="button" className="human-step-btn" onClick={() => onStep(0, -1)} title="Strafe Left" aria-label="Strafe Left">←</button>
        <button type="button" className="human-step-btn" onClick={() => onStep(1, 0)} title="Walk Forward" aria-label="Walk Forward">↑</button>
        <button type="button" className="human-step-btn" onClick={() => onStep(-1, 0)} title="Walk Back" aria-label="Walk Back">↓</button>
        <button type="button" className="human-step-btn" onClick={() => onStep(0, 1)} title="Strafe Right" aria-label="Strafe Right">→</button>
        {onCameraMode && (
          <button type="button" className="human-camera-btn" onClick={onCameraMode} title="Switch camera">
            {cameraMode === "hood" ? "Hood" : cameraMode === "follow" ? "Follow" : "Chase"}
          </button>
        )}
        <button type="button" className="ghost danger human-exit-btn" onClick={onExit}>
          Exit
        </button>
      </div>
    </div>
  );
}
