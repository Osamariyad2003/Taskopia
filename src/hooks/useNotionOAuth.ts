import { useState, useCallback, useEffect } from "react";

const STORAGE_KEY = "taskopia_notion_oauth";

export interface NotionConnection {
  access_token: string;
  workspace_name: string;
  workspace_icon: string;
  bot_id: string;
  connected_at: number;
}

export function useNotionOAuth() {
  const [connection, setConnection] = useState<NotionConnection | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  // Check URL params for connection result on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("notion_connected") === "1") {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) setConnection(JSON.parse(raw));
      } catch { /* ignore */ }
      // Clean up URL
      const url = new URL(window.location.href);
      url.searchParams.delete("notion_connected");
      window.history.replaceState({}, "", url.pathname + url.search);
    }
    const error = params.get("notion_error");
    if (error) {
      const url = new URL(window.location.href);
      url.searchParams.delete("notion_error");
      window.history.replaceState({}, "", url.pathname + url.search);
    }
  }, []);

  const connect = useCallback(() => {
    window.location.href = "/api/notion-auth";
  }, []);

  const disconnect = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setConnection(null);
  }, []);

  return {
    connection,
    isConnected: !!connection,
    connect,
    disconnect,
    token: connection?.access_token || null,
  };
}
