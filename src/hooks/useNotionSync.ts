import { useState, useCallback } from "react";
import { useStore } from "../store";
import { useToast } from "../ToastContext";
import { useNotionOAuth } from "./useNotionOAuth";
import type { Size } from "../types";

interface NotionTask {
  id: string;
  title: string;
  size: Size;
  theme: string | null;
  completedAt: string;
}

interface SyncResult {
  ok: boolean;
  count: number;
  tasks: NotionTask[];
}

export function useNotionSync() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const { token, isConnected } = useNotionOAuth();
  const [syncing, setSyncing] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  const sync = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    setLastError(null);

    try {
      const headers: Record<string, string> = {};
      if (token) headers["X-Notion-Token"] = token;

      const resp = await fetch("/api/notion-sync", { headers });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: `HTTP ${resp.status}` }));
        throw new Error(err.error || err.message || `Sync failed (${resp.status})`);
      }

      const data: SyncResult = await resp.json();
      if (!data.ok || !Array.isArray(data.tasks)) {
        throw new Error("Invalid response from sync API");
      }

      const newTasks = data.tasks.filter(
        (t) => !state.syncedNotionIds.includes(t.id)
      );

      if (newTasks.length === 0) {
        toast("Notion sync complete — no new tasks", "ok");
        dispatch({ type: "MARK_NOTION_SYNCED", ids: [] });
        setSyncing(false);
        return { synced: 0, total: data.count };
      }

      for (const task of newTasks) {
        dispatch({
          type: "BUILD_TASK",
          text: task.title,
          size: task.size || "medium",
          notionId: task.id,
          source: "notion",
          completedAt: new Date(task.completedAt).getTime() || undefined,
        });
      }

      dispatch({ type: "MARK_NOTION_SYNCED", ids: newTasks.map((t) => t.id) });
      toast(`Synced ${newTasks.length} task${newTasks.length > 1 ? "s" : ""} from Notion`, "ok");
      setSyncing(false);
      return { synced: newTasks.length, total: data.count };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setLastError(msg);
      toast(`Notion sync failed: ${msg}`, "err");
      setSyncing(false);
      return null;
    }
  }, [syncing, state.syncedNotionIds, dispatch, toast]);

  return { sync, syncing, lastError, lastSyncAt: state.lastSyncAt, isConnected };
}
