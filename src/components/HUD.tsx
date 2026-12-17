import { useStore } from "../store";
import { getLevel, getSeason } from "../utils";

export default function HUD() {
  const { state } = useStore();
  const lvl = getLevel(state.taskCount);
  const season = getSeason(state.taskCount);

  return (
    <div className="hud">
      <div className="stat text accent">
        <span className="k">Level {lvl.lvl}</span>
        <span className="v">{lvl.name}</span>
      </div>
      <div className="stat text">
        <span className="k">Season</span>
        <span className="v">{season.name}</span>
      </div>
      <div className="stat">
        <span className="k">Tasks</span>
        <span className="v">{state.taskCount}</span>
      </div>
      <div className="stat">
        <span className="k">Score</span>
        <span className="v">{state.score.toLocaleString()}</span>
      </div>
      <div className="stat warn">
        <span className="k">CO2 saved</span>
        <span className="v">{state.co2}g</span>
      </div>
      <div className="stat">
        <span className="k">Objects</span>
        <span className="v">{state.built.length}</span>
      </div>
    </div>
  );
}
