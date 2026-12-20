import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useNotionOAuth } from "../hooks/useNotionOAuth";
import { useNotionPages, type NotionPageSummary } from "../hooks/useNotionPages";
import { formatTime } from "../utils";

interface Props {
  onClose: () => void;
}

export default function NotionPagePickerModal({ onClose }: Props) {
  const navigate = useNavigate();
  const { isConnected, connect, connection } = useNotionOAuth();
  const {
    pages: savedPages,
    loadingList,
    fetchingId,
    fetchingAll,
    listPages,
    fetchPage,
    fetchAllPages,
  } = useNotionPages();

  const [available, setAvailable] = useState<NotionPageSummary[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [directInput, setDirectInput] = useState("");
  const [onlyStandalone, setOnlyStandalone] = useState(false);

  const savedIds = useMemo(() => new Set(savedPages.map((p) => p.id)), [savedPages]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    listPages()
      .then((list) => {
        if (active) {
          setListError(null);
          setAvailable(list);
        }
      })
      .catch((err) => {
        if (active) {
          setListError(err instanceof Error ? err.message : String(err));
        }
      });
    return () => {
      active = false;
    };
  }, [listPages]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return available.filter((p) => {
      if (onlyStandalone && p.parentType === "database_id") return false;
      if (!q) return true;
      return (p.title || "Untitled").toLowerCase().includes(q);
    });
  }, [available, query, onlyStandalone]);

  async function handleFetchOne(idOrUrl: string) {
    const page = await fetchPage(idOrUrl);
    if (page) {
      onClose();
      navigate(`/notion/${page.id}`);
    }
  }

  async function handleDirectSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!directInput.trim()) return;
    await handleFetchOne(directInput);
  }

  async function handleFetchAll() {
    const fetched = await fetchAllPages();
    if (fetched.length > 0) {
      onClose();
      navigate(`/notion/${fetched[0].id}`);
    }
  }

  const needsConnect =
    !isConnected &&
    Boolean(listError && listError.toLowerCase().includes("not connected"));

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card notion-picker-modal" onClick={(e) => e.stopPropagation()}>
        <div className="npick-head">
          <div>
            <div className="eyebrow">Notion Workspace</div>
            <h2>Fetch Pages from Notion</h2>
            <p>
              Fetched pages appear directly under <strong>Workspace</strong> in your sidebar with all of their contents.
            </p>
          </div>
          <button type="button" className="icon-btn-sm" onClick={onClose} title="Close">
            ×
          </button>
        </div>

        {needsConnect ? (
          <div className="npick-connect-box">
            <strong>Connect your Notion account first</strong>
            <p>
              Authorize Taskopia to read the Notion pages you choose, then fetch any page into your sidebar.
            </p>
            <button type="button" className="build-btn" onClick={connect}>
              Connect to Notion
            </button>
          </div>
        ) : (
          <>
            <form className="npick-url-form" onSubmit={handleDirectSubmit}>
              <input
                className="input"
                value={directInput}
                onChange={(e) => setDirectInput(e.target.value)}
                placeholder="Paste a Notion page URL or page ID..."
              />
              <button
                type="submit"
                className="build-btn"
                disabled={!directInput.trim() || Boolean(fetchingId)}
              >
                {fetchingId && fetchingId === directInput.trim() ? "Fetching..." : "Fetch Page"}
              </button>
            </form>

            <div className="npick-toolbar">
              <input
                className="input npick-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Filter ${connection?.workspace_name || "Notion"} pages...`}
              />
              <label className="npick-filter-check">
                <input
                  type="checkbox"
                  checked={onlyStandalone}
                  onChange={(e) => setOnlyStandalone(e.target.checked)}
                />
                <span>Docs only</span>
              </label>
              {available.length > 0 && (
                <button
                  type="button"
                  className="ghost npick-all-btn"
                  disabled={fetchingAll || loadingList}
                  onClick={handleFetchAll}
                >
                  {fetchingAll ? "Fetching..." : "Fetch All"}
                </button>
              )}
            </div>

            <div className="npick-list">
              {loadingList ? (
                <div className="npick-empty">Loading pages from Notion...</div>
              ) : listError ? (
                <div className="npick-error">
                  <span>{listError}</span>
                  <button type="button" className="ghost" onClick={() => connect()}>
                    Reconnect Notion
                  </button>
                </div>
              ) : filtered.length === 0 ? (
                <div className="npick-empty">
                  {available.length === 0
                    ? "No pages shared with Taskopia yet. Share pages in Notion or paste a page URL above."
                    : "No Notion pages match your search."}
                </div>
              ) : (
                filtered.map((item) => {
                  const isSaved = savedIds.has(item.id);
                  const isBusy = fetchingId === item.id;
                  const editedTs = item.lastEditedTime ? new Date(item.lastEditedTime).getTime() : 0;
                  const parentLabel =
                    item.parentType === "database_id"
                      ? "Database item"
                      : item.parentType === "page_id"
                        ? "Subpage"
                        : "Workspace page";

                  return (
                    <div key={item.id} className="npick-row">
                      <div className="npick-row-icon">
                        {item.iconType === "image" && item.icon ? (
                          <img src={item.icon} alt="" />
                        ) : item.icon ? (
                          <span>{item.icon}</span>
                        ) : (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                          </svg>
                        )}
                      </div>
                      <div className="npick-row-meta">
                        <strong>{item.title || "Untitled"}</strong>
                        <span>
                          {parentLabel}
                          {editedTs > 0 ? ` · Edited ${formatTime(editedTs)}` : ""}
                        </span>
                      </div>
                      <div className="npick-row-actions">
                        {isSaved && (
                          <button
                            type="button"
                            className="ghost npick-sm-btn"
                            onClick={() => {
                              onClose();
                              navigate(`/notion/${item.id}`);
                            }}
                          >
                            Open
                          </button>
                        )}
                        <button
                          type="button"
                          className={isSaved ? "ghost npick-sm-btn" : "build-btn npick-sm-btn"}
                          disabled={isBusy || fetchingAll}
                          onClick={() => handleFetchOne(item.id)}
                        >
                          {isBusy ? "Fetching..." : isSaved ? "Refresh" : "Fetch"}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
