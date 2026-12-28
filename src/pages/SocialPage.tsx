import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import BuildingPreview3D from "../components/BuildingPreview3D";
import { useStore } from "../store";
import { useToast } from "../ToastContext";
import { getActiveCity, getWorkspace } from "../utils";
import {
  decodeSharedCity,
  encodeSharedCity,
  featuredCities,
  FOLLOW_KEY,
  PUBLISHED_KEY,
  readSocialJson,
  createCityCode,
  type SharedCity,
} from "../socialCities";

export default function SocialPage() {
  const { state } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const activeCity = getActiveCity(state);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("all");
  const [following, setFollowing] = useState<string[]>(() => readSocialJson(FOLLOW_KEY, []));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shareCityModal, setShareCityModal] = useState<SharedCity | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [published, setPublished] = useState<SharedCity[]>(() => readSocialJson(PUBLISHED_KEY, []));
  const sharedCity = useMemo(() => {
    const token = params.get("visit");
    return token ? decodeSharedCity(token) : null;
  }, [params]);

  const cities = useMemo(() => {
    const combined = [...published, ...featuredCities];
    const unique = new Map(combined.map((city) => [city.id, city]));
    return Array.from(unique.values());
  }, [published]);

  const filtered = cities.filter((city) => {
    const workspace = getWorkspace(city.workspace);
    const matchesQuery = `${city.name} ${city.owner} ${workspace?.city || ""}`.toLowerCase().includes(query.toLowerCase());
    const matchesSection = section === "all" || section === "following"
      ? section !== "following" || following.includes(city.id)
      : workspace?.section === section;
    return matchesQuery && matchesSection;
  });

  const selected = selectedId
    ? cities.find((city) => city.id === selectedId) || null
    : sharedCity;

  function toggleFollow(id: string) {
    setFollowing((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      localStorage.setItem(FOLLOW_KEY, JSON.stringify(next));
      toast(current.includes(id) ? "Unfollowed city" : "Following city", "ok");
      return next;
    });
  }

  function publishCity() {
    if (!activeCity) return;
    const city: SharedCity = {
      id: `shared-${activeCity.id}`,
      name: activeCity.name,
      owner: "You",
      workspace: activeCity.workspace,
      level: activeCity.level,
      built: activeCity.built,
      createdAt: activeCity.createdAt,
    };
    city.code = createCityCode(city);
    const next = [...published.filter((item) => item.id !== city.id), city];
    localStorage.setItem(PUBLISHED_KEY, JSON.stringify(next));
    setPublished(next);
    shareCity(city);
  }

  function openCity(city: SharedCity) {
    navigate(`/visit/${encodeSharedCity(city)}`);
  }

  async function shareCity(city: SharedCity) {
    const url = `${window.location.origin}/visit/${encodeSharedCity(city)}`;
    setShareCityModal(city);
    try {
      await navigator.clipboard?.writeText(url);
      toast("City visit link ready", "ok");
    } catch {
      toast("City visit link ready", "ok");
    }
  }

  async function copyShareLink(city: SharedCity) {
    const url = `${window.location.origin}/visit/${encodeSharedCity(city)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast("City visit link copied", "ok");
    } catch {
      toast("Could not copy the link", "warn");
    }
  }

  async function copyCityCode(city: SharedCity) {
    try {
      await navigator.clipboard.writeText(createCityCode(city));
      toast("City code copied", "ok");
    } catch {
      toast("Could not copy the code", "warn");
    }
  }

  async function nativeShare(city: SharedCity) {
    const url = `${window.location.origin}/visit/${encodeSharedCity(city)}`;
    const code = createCityCode(city);
    if (!navigator.share) {
      await copyShareLink(city);
      return;
    }
    try {
      await navigator.share({
        title: `${city.name} — Taskopia City`,
        text: `Visit ${city.name}, built by ${city.owner}, in 3D.\nCity code: ${code}`,
        url,
      });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast("Could not open sharing", "warn");
      }
    }
  }

  function joinCity() {
    const trimmed = joinCode.trim();
    const raw = trimmed.split("/").pop()?.trim().replace(/\s+/g, "") || "";
    const clean = raw.toLowerCase().startsWith("ey") ? raw : raw.toUpperCase();
    if (!clean) {
      toast("Enter a city code", "warn");
      return;
    }
    if (clean.startsWith("ey")) {
      navigate(`/visit/${clean}`);
      return;
    }
    const match = [...published, ...featuredCities].find((city) =>
      createCityCode(city) === clean
      || city.id.toUpperCase().replace(/^SHARED-/, "").startsWith(clean)
    );
    if (!match) {
      toast("City code not found on this device", "warn");
      return;
    }
    navigate(`/visit/${encodeSharedCity(match)}`);
  }

  function closeVisit() {
    setSelectedId(null);
    if (params.get("visit")) setParams({});
  }

  return (
    <div className="social-page">
      <header className="social-header">
        <div>
          <p className="eyebrow">Community</p>
          <h1>City Social</h1>
          <p>Discover places built from completed tasks and visit their landmarks.</p>
        </div>
        <button type="button" className="build-btn" onClick={publishCity} disabled={!activeCity}>
          Publish & Share City
        </button>
      </header>

      <form className="social-join" onSubmit={(event) => { event.preventDefault(); joinCity(); }}>
        <div>
          <strong>Join by city code</strong>
          <span>Enter a friend's code or paste a visit link</span>
        </div>
        <input
          value={joinCode}
          onChange={(event) => setJoinCode(event.target.value)}
          placeholder="CITY-CODE"
          aria-label="City code"
          maxLength={120}
        />
        <button type="submit" className="build-btn">Visit</button>
      </form>

      <div className="social-toolbar">
        <label className="social-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
            <circle cx="11" cy="11" r="7" /><line x1="16.65" y1="16.65" x2="21" y2="21" />
          </svg>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search cities or creators" />
        </label>
        <div className="social-filters">
          {["all", "following", "work", "creative", "lifestyle", "nature"].map((item) => (
            <button type="button" key={item} className={section === item ? "active" : ""} onClick={() => setSection(item)}>
              {item === "all" ? "All cities" : item === "following" ? "Following" : item[0].toUpperCase() + item.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="social-empty">
          <strong>No cities found</strong>
          <span>Try another search or publish your first city.</span>
        </div>
      ) : (
        <div className="social-grid">
          {filtered.map((city) => {
            const workspace = getWorkspace(city.workspace);
            const landmark = city.built[0];
            return (
              <article className="social-city-card" key={city.id}>
                <button type="button" className="social-city-preview" onClick={() => openCity(city)} aria-label={`Visit ${city.name}`}>
                  <BuildingPreview3D
                    category={landmark?.category || "tower"}
                    size={landmark?.size || "large"}
                    custom={landmark?.custom}
                    seed={landmark?.seed || 42}
                    height={210}
                  />
                </button>
                <div className="social-city-body">
                  <div className="social-city-heading">
                    <div className="social-avatar" style={{ background: workspace?.palette[2] || "#7ee0b1" }}>
                      {city.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3>{city.name}</h3>
                      <span>by {city.owner} · Level {city.level}</span>
                    </div>
                  </div>
                  <div className="social-city-meta">
                    <span>{workspace?.city || "City"}</span>
                    <span>{city.built.length} landmarks</span>
                  </div>
                  <div className="social-city-actions">
                    <button type="button" className="ghost" onClick={() => toggleFollow(city.id)}>
                      {following.includes(city.id) ? "Following ✓" : "Follow"}
                    </button>
                    <button type="button" className="build-btn" onClick={() => openCity(city)}>
                      Visit City →
                    </button>
                    <button type="button" className="icon-btn-sm" onClick={() => shareCity(city)} title="Share city link" aria-label="Share city link">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="15" height="15">
                        <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.6" y1="10.5" x2="15.4" y2="6.5" /><line x1="8.6" y1="13.5" x2="15.4" y2="17.5" />
                      </svg>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {shareCityModal && (
        <div className="modal-backdrop" onClick={(event) => event.target === event.currentTarget && setShareCityModal(null)}>
          <div className="social-share-modal">
            <button type="button" className="icon-btn-sm social-close" onClick={() => setShareCityModal(null)} aria-label="Close">×</button>
            <div className="social-share-icon">🏙️</div>
            <p className="eyebrow">Share city</p>
            <h2>{shareCityModal.name}</h2>
            <p>Send this link to let friends explore your city in 3D.</p>
            <div className="social-share-code">
              <span>City code</span>
              <strong>{createCityCode(shareCityModal)}</strong>
              <button type="button" onClick={() => copyCityCode(shareCityModal)}>Copy code</button>
            </div>
            <div className="social-share-link">
              <span>{window.location.origin}/visit/{encodeSharedCity(shareCityModal).slice(0, 10)}…</span>
              <button type="button" onClick={() => copyShareLink(shareCityModal)}>Copy</button>
            </div>
            <div className="social-share-actions">
              <button type="button" className="ghost" onClick={() => copyShareLink(shareCityModal)}>Copy Link</button>
              <button type="button" className="build-btn" onClick={() => nativeShare(shareCityModal)}>
                Share with Friends
              </button>
            </div>
          </div>
        </div>
      )}

      {selected && (
        <div className="modal-backdrop" onClick={(event) => event.target === event.currentTarget && closeVisit()}>
          <div className="social-visit-modal">
            <button type="button" className="icon-btn-sm social-close" onClick={closeVisit} aria-label="Close">×</button>
            <div className="social-visit-preview">
              {selected.built.slice(0, 5).map((building, index) => (
                <div key={building.id} className="social-visit-building" style={{ gridArea: `b${index + 1}` }}>
                  <BuildingPreview3D
                    category={building.category}
                    size={building.size}
                    custom={building.custom}
                    seed={building.seed}
                    height={170}
                  />
                  <span>{building.text}</span>
                </div>
              ))}
            </div>
            <div className="social-visit-info">
              <p className="eyebrow">Visiting</p>
              <h2>{selected.name}</h2>
              <p>by {selected.owner} · {getWorkspace(selected.workspace)?.city || "City"}</p>
              <div className="social-visit-stats">
                <span><strong>{selected.level}</strong>Level</span>
                <span><strong>{selected.built.length}</strong>Landmarks</span>
                <span><strong>{selected.built.filter((item) => item.category !== "tree").length}</strong>Built</span>
              </div>
              <button type="button" className="build-btn" onClick={() => toggleFollow(selected.id)}>
                {following.includes(selected.id) ? "Following ✓" : "Follow this city"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
