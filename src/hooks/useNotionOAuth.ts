import { useState, useCallback, useEffect } from "react";

const STORAGE_KEY = "taskopia_notion_oauth";
const CHANGE_EVENT = "taskopia:notion-oauth-change";

export interface NotionConnection {
  access_token: string;
  workspace_name: string;
  workspace_icon: string;
  bot_id: string;
  connected_at: number;
  mode?: "oauth" | "token" | "server";
}

export interface NotionServerStatus {
  oauthConfigured: boolean;
  hasServerToken: boolean;
  serverTokenValid: boolean;
  workspaceName: string;
}

let lastOAuthError: string | null = null;
let urlProcessed = false;

function readStoredConnection(): NotionConnection | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as NotionConnection) : null;
  } catch {
    return null;
  }
}

function broadcastChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
}

function processCallbackUrlOnce() {
  if (urlProcessed || typeof window === "undefined") return;
  urlProcessed = true;

  const url = new URL(window.location.href);
  let dirty = false;

  // Handle token returned via URL hash fragment (localhost dev callback)
  if (url.hash && url.hash.includes("notion_oauth=")) {
    const hashBody = url.hash.replace(/^#/, "");
    const hashParams = new URLSearchParams(hashBody);
    const raw = hashParams.get("notion_oauth");
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as NotionConnection;
        if (parsed && parsed.access_token) {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ ...parsed, mode: "oauth" }),
          );
          lastOAuthError = null;
        }
      } catch {
        lastOAuthError = "Failed to parse Notion OAuth response.";
      }
    }
    url.hash = "#notion";
    dirty = true;
  }

  if (url.searchParams.get("notion_connected") === "1") {
    lastOAuthError = null;
    url.searchParams.delete("notion_connected");
    dirty = true;
  }

  const err = url.searchParams.get("notion_error");
  if (err) {
    lastOAuthError = err;
    url.searchParams.delete("notion_error");
    dirty = true;
  }

  if (dirty) {
    const nextUrl = url.pathname + url.search + url.hash;
    window.history.replaceState({}, "", nextUrl);
    broadcastChange();
  }
}

export function useNotionOAuth() {
  const [connection, setConnection] = useState<NotionConnection | null>(() => {
    processCallbackUrlOnce();
    return readStoredConnection();
  });
  const [oauthError, setOAuthError] = useState<string | null>(() => {
    processCallbackUrlOnce();
    return lastOAuthError;
  });

  useEffect(() => {
    processCallbackUrlOnce();

    const syncFromStorage = () => {
      setConnection(readStoredConnection());
      setOAuthError(lastOAuthError);
    };

    window.addEventListener(CHANGE_EVENT, syncFromStorage);
    window.addEventListener("storage", syncFromStorage);
    return () => {
      window.removeEventListener(CHANGE_EVENT, syncFromStorage);
      window.removeEventListener("storage", syncFromStorage);
    };
  }, []);

  const connect = useCallback(() => {
    lastOAuthError = null;
    const returnTo = window.location.origin;
    window.location.href = `/api/notion-auth?return_to=${encodeURIComponent(returnTo)}`;
  }, []);

  const connectServerToken = useCallback((workspaceName?: string) => {
    const conn: NotionConnection = {
      access_token: "",
      workspace_name: workspaceName || "Local Notion Integration",
      workspace_icon: "",
      bot_id: "server_env",
      connected_at: Date.now(),
      mode: "server",
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conn));
    lastOAuthError = null;
    setConnection(conn);
    setOAuthError(null);
    broadcastChange();
  }, []);

  const connectWithToken = useCallback(async (rawToken: string, workspaceName?: string) => {
    const trimmed = rawToken.trim();
    if (!trimmed) return;
    let resolvedWorkspaceName = workspaceName || "";
    if (!resolvedWorkspaceName) {
      try {
        const resp = await fetch("/api/notion-auth?mode=status", {
          headers: { "X-Notion-Token": trimmed },
        });
        if (resp.ok) {
          const data = await resp.json();
          resolvedWorkspaceName = data.workspaceName || "";
        }
      } catch {
        resolvedWorkspaceName = "";
      }
    }
    const conn: NotionConnection = {
      access_token: trimmed,
      workspace_name: resolvedWorkspaceName || "Notion Workspace",
      workspace_icon: "",
      bot_id: "manual_token",
      connected_at: Date.now(),
      mode: "token",
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conn));
    lastOAuthError = null;
    setConnection(conn);
    setOAuthError(null);
    broadcastChange();
  }, []);

  const disconnect = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    lastOAuthError = null;
    setConnection(null);
    setOAuthError(null);
    broadcastChange();
  }, []);

  const checkServerStatus = useCallback(async (): Promise<NotionServerStatus | null> => {
    try {
      const resp = await fetch("/api/notion-auth?mode=status");
      if (!resp.ok) return null;
      const data = await resp.json();
      if (!data?.ok) return null;
      return {
        oauthConfigured: Boolean(data.oauthConfigured),
        hasServerToken: Boolean(data.hasServerToken),
        serverTokenValid: Boolean(data.serverTokenValid),
        workspaceName: data.workspaceName || "",
      };
    } catch {
      return null;
    }
  }, []);

  return {
    connection,
    isConnected: Boolean(connection),
    oauthError,
    connect,
    connectServerToken,
    connectWithToken,
    disconnect,
    checkServerStatus,
    token: connection?.mode === "server" ? null : (connection?.access_token || null),
  };
}
