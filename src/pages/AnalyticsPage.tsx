import { useMemo } from "react";
import { useStore } from "../store";
import { getLevel, getSeason } from "../utils";
import { LEVELS, CATEGORIES } from "../constants";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import type { Size } from "../types";

function BarChart({ data, maxVal, colorFn }: { data: { label: string; value: number }[]; maxVal: number; colorFn?: (i: number) => string }) {
  return (
    <div className="bar-chart">
      {data.map((d, i) => (
        <div key={d.label} className="bar-row">
          <span className="bar-label">{d.label}</span>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{
                width: `${maxVal > 0 ? (d.value / maxVal) * 100 : 0}%`,
                background: colorFn ? colorFn(i) : "var(--accent)",
              }}
            />
          </div>
          <span className="bar-value">{d.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsPage() {
  const { state } = useStore();
  const lvl = getLevel(state.taskCount);
  const season = getSeason(state.taskCount);
  const nextLvl = LEVELS.find(l => l.min > state.taskCount);

  const stats = useMemo(() => {
    const sizeCount: Record<Size, number> = { small: 0, medium: 0, large: 0, epic: 0 };
    const dayMap = new Map<string, number>();
    const weekMap = new Map<number, number>();
    const builtDays = new Set<string>();
    const categoryCounts = new Map<string, number>();
    let streakDays = 0;

    for (const b of state.built) {
      sizeCount[b.size]++;
      const day = new Date(b.t).toLocaleDateString("en-US", { weekday: "short" });
      dayMap.set(day, (dayMap.get(day) || 0) + 1);
      builtDays.add(new Date(b.t).toISOString().slice(0, 10));
      const category = b.category || "office";
      categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
      const weekNum = Math.floor((Date.now() - b.t) / (7 * 86400000));
      weekMap.set(weekNum, (weekMap.get(weekNum) || 0) + 1);
    }

    // Calculate streak
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = 0; i < 365; i++) {
      const checkDate = new Date(today.getTime() - i * 86400000);
      const dateStr = checkDate.toISOString().slice(0, 10);
      if (builtDays.has(dateStr)) streakDays++;
      else break;
    }

    let focusTotal = 0;
    let focusHealthTotal = 0;
    for (const session of state.focusSessions) {
      focusTotal += session.duration;
      focusHealthTotal += session.health;
    }
    const focusAvgHealth = state.focusSessions.length > 0
      ? Math.round(focusHealthTotal / state.focusSessions.length) : 0;

    const dayOrder = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const dayData = dayOrder.map(d => ({ label: d, value: dayMap.get(d) || 0 }));
    const maxDay = Math.max(...dayData.map(d => d.value), 1);

    const sizeData = (["small", "medium", "large", "epic"] as Size[]).map(s => ({
      label: s, value: sizeCount[s],
    }));
    const maxSize = Math.max(...sizeData.map(d => d.value), 1);

    // Weekly trend (last 8 weeks)
    const weekData = [];
    for (let i = 7; i >= 0; i--) {
      weekData.push({ label: i === 0 ? "This wk" : `${i}w ago`, value: weekMap.get(i) || 0 });
    }
    const maxWeek = Math.max(...weekData.map(d => d.value), 1);

    const categoryData = CATEGORIES.map((c) => ({
      label: `${CATEGORY_INFO[c].icon} ${CATEGORY_INFO[c].label}`,
      value: categoryCounts.get(c) || 0,
    }));
    const maxCat = Math.max(...categoryData.map((d) => d.value), 1);

    return { sizeCount, dayData, maxDay, sizeData, maxSize, weekData, maxWeek, categoryData, maxCat, streakDays, focusTotal, focusAvgHealth };
  }, [state.built, state.focusSessions]);

  if (!state.workspace) return <div className="page-empty">Select a workspace first.</div>;

  const progressToNext = nextLvl
    ? ((state.taskCount - lvl.min) / (nextLvl.min - lvl.min)) * 100
    : 100;

  return (
    <div className="analytics-page">
      <div className="analytics-header">
        <h1>Analytics</h1>
        <p className="analytics-sub">Your productivity insights</p>
      </div>

      <div className="analytics-top-stats">
        <div className="stat-card glass accent">
          <span className="k">Level</span>
          <span className="v">{lvl.lvl} - {lvl.name}</span>
          {nextLvl && (
            <div className="level-progress">
              <div className="level-bar">
                <div className="level-fill" style={{ width: `${progressToNext}%` }} />
              </div>
              <span className="level-next">{state.taskCount}/{nextLvl.min} to {nextLvl.name}</span>
            </div>
          )}
        </div>
        <div className="stat-card glass">
          <span className="k">Total Score</span>
          <span className="v">{state.score.toLocaleString()}</span>
        </div>
        <div className="stat-card glass warn">
          <span className="k">CO2 Saved</span>
          <span className="v">{state.co2}g</span>
        </div>
        <div className="stat-card glass">
          <span className="k">Streak</span>
          <span className="v">{stats.streakDays} days</span>
        </div>
        <div className="stat-card glass">
          <span className="k">Season</span>
          <span className="v">{season.name}</span>
        </div>
        <div className="stat-card glass">
          <span className="k">Focus Time</span>
          <span className="v">{Math.round(stats.focusTotal / 60)}m</span>
        </div>
      </div>

      <div className="analytics-charts">
        <div className="chart-card glass">
          <h3>Tasks by Day</h3>
          <BarChart
            data={stats.dayData}
            maxVal={stats.maxDay}
            colorFn={(i) => {
              const colors = ["var(--accent-3)", "var(--accent)", "var(--accent)", "var(--accent)", "var(--accent)", "var(--accent)", "var(--accent-2)"];
              return colors[i] || "var(--accent)";
            }}
          />
        </div>

        <div className="chart-card glass">
          <h3>Tasks by Size</h3>
          <BarChart
            data={stats.sizeData}
            maxVal={stats.maxSize}
            colorFn={(i) => ["var(--accent)", "var(--accent-3)", "var(--accent-2)", "var(--warn)"][i]}
          />
        </div>

        <div className="chart-card glass">
          <h3>Weekly Trend</h3>
          <BarChart data={stats.weekData} maxVal={stats.maxWeek} />
        </div>

        <div className="chart-card glass">
          <h3>Districts Built</h3>
          <BarChart data={stats.categoryData} maxVal={stats.maxCat} colorFn={() => "var(--ink)"} />
        </div>

        <div className="chart-card glass">
          <h3>Focus Sessions</h3>
          <div className="focus-analytics-grid">
            <div className="fa-stat">
              <span className="k">Sessions</span>
              <span className="v">{state.focusSessions.length}</span>
            </div>
            <div className="fa-stat">
              <span className="k">Total Time</span>
              <span className="v">{Math.round(stats.focusTotal / 60)}m</span>
            </div>
            <div className="fa-stat">
              <span className="k">Avg Health</span>
              <span className="v">{stats.focusAvgHealth}%</span>
            </div>
            <div className="fa-stat">
              <span className="k">Landmarks Built</span>
              <span className="v">{state.focusSessions.length}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
