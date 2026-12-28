import { useEffect, useRef } from "react";
import { LEVELS } from "../constants";

interface Props {
  level: number;
  onClose: () => void;
}

export default function LevelUp({ level, onClose }: Props) {
  const lvlData = LEVELS.find((l) => l.lvl === level) || LEVELS[0];
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  useEffect(() => {
    if (!ref.current) return;
    const colors = ["#7ee0b1", "#f5c674", "#9ab8ff", "#ff8a8a", "#b89aff"];
    for (let i = 0; i < 40; i++) {
      const el = document.createElement("div");
      el.className = "confetti";
      el.style.background = colors[Math.floor(Math.random() * colors.length)];
      el.style.left = Math.random() * 100 + "%";
      el.style.top = "-20px";
      el.style.setProperty("--dx", (Math.random() - 0.5) * 200 + "px");
      el.style.animationDelay = Math.random() * 0.4 + "s";
      ref.current.appendChild(el);
    }
    return () => {
      if (ref.current) {
        ref.current.querySelectorAll(".confetti").forEach((c) => c.remove());
      }
    };
  }, []);

  return (
    <div className="modal-backdrop" onClick={onClose} ref={ref}>
      <div className="modal-card small" onClick={(e) => e.stopPropagation()} style={{ textAlign: "center" }}>
        <p className="eyebrow">Level Up!</p>
        <h2 style={{ fontSize: 32 }}>Level {lvlData.lvl}</h2>
        <p style={{ fontSize: 18, fontWeight: 700, color: "var(--ink)", marginTop: 4 }}>{lvlData.name}</p>
        <p style={{ marginTop: 8 }}>Your city grows stronger. Keep building!</p>
      </div>
    </div>
  );
}
