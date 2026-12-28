import { useState } from "react";
import { FEATURED_WORKSPACES, WORKSPACE_SECTIONS } from "../constants";
import { useStore } from "../store";
import { useToast } from "../ToastContext";
import type { Workspace } from "../types";

interface Props {
  onClose: () => void;
  onCreated?: () => void;
}

export default function CreateCityModal({ onClose, onCreated }: Props) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [selectedWs, setSelectedWs] = useState("developer");
  const [sectionFilter, setSectionFilter] = useState<"all" | Workspace["section"]>("all");
  const [customName, setCustomName] = useState("");

  const activeTheme = FEATURED_WORKSPACES.find((w) => w.id === selectedWs) || FEATURED_WORKSPACES[0];
  const filtered = sectionFilter === "all"
    ? FEATURED_WORKSPACES
    : FEATURED_WORKSPACES.filter((w) => w.section === sectionFilter);

  const defaultSuggestedName = `${activeTheme.city} ${state.cities.length + 1}`;

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const finalName = customName.trim() || defaultSuggestedName;
    dispatch({ type: "CREATE_CITY", workspace: selectedWs, name: finalName });
    toast(`Created new city "${finalName}"`, "ok");
    onCreated?.();
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal-card create-city-modal" onSubmit={handleCreate}>
        <div className="cc-head">
          <div>
            <p className="eyebrow">New City</p>
            <h2>Build Another City</h2>
          </div>
          <button type="button" className="icon-btn-sm" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="cc-name-row">
          <label className="lbl" htmlFor="new-city-name">City Name</label>
          <input
            id="new-city-name"
            className="input"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder={defaultSuggestedName}
            maxLength={40}
            autoFocus
          />
        </div>

        <div className="lp-section-tabs" role="tablist" aria-label="Filter city themes by section">
          <button
            type="button"
            role="tab"
            aria-selected={sectionFilter === "all"}
            className={`lp-section-tab${sectionFilter === "all" ? " active" : ""}`}
            onClick={() => setSectionFilter("all")}
          >
            All ({FEATURED_WORKSPACES.length})
          </button>
          {WORKSPACE_SECTIONS.filter((sec) => FEATURED_WORKSPACES.some((ws) => ws.section === sec.id)).map((sec) => (
            <button
              key={sec.id}
              type="button"
              role="tab"
              aria-selected={sectionFilter === sec.id}
              className={`lp-section-tab${sectionFilter === sec.id ? " active" : ""}`}
              onClick={() => setSectionFilter(sec.id)}
            >
              {sec.label}
            </button>
          ))}
        </div>

        <div className="ws-select-grid cc-grid">
          {filtered.map((ws) => (
            <button
              key={ws.id}
              type="button"
              className={`ws-select-card${selectedWs === ws.id ? " active" : ""}`}
              onClick={() => setSelectedWs(ws.id)}
            >
              <div className="ws-select-colors">
                {ws.palette.map((c, i) => (
                  <span key={i} className="ws-color-dot" style={{ background: c }} />
                ))}
              </div>
              <strong>{ws.city}</strong>
              <span className="ws-select-city">{ws.role}</span>
              <span className="ws-select-desc">{ws.desc}</span>
            </button>
          ))}
        </div>

        <div className="cc-actions">
          <button type="button" className="ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="build-btn">
            Create City →
          </button>
        </div>
      </form>
    </div>
  );
}
