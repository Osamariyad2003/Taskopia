import { useState, useCallback } from "react";
import { useStore } from "../store";
import { useToast } from "../ToastContext";
import { useNotionOAuth } from "./useNotionOAuth";
import { useNotionPages } from "./useNotionPages";
import type { Size, BuildCategory } from "../types";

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
  partial?: boolean;
  warnings?: Array<{ databaseId: string; message: string }>;
}

const THEME_CATEGORY_MAP: Record<string, BuildCategory> = {
  developer: "office",
  writer: "library",
  designer: "studio",
  student: "school",
  founder: "tower",
  athlete: "gym",
};

function mapThemeToCategory(theme: string | null): BuildCategory | undefined {
  if (!theme) return undefined;
  return THEME_CATEGORY_MAP[theme] || undefined;
}

export function useNotionSync() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const { token, isConnected } = useNotionOAuth();
  const { fetchAllPages } = useNotionPages();
  const [syncing, setSyncing] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  const sync = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    setLastError(null);

    try {
      const headers: Record<string, string> = {};
      if (token) headers["X-Notion-Token"] = token;

      const [resp, fetchedPages] = await Promise.all([
        fetch("/api/notion-sync", { headers }),
        fetchAllPages({ silent: true, maxPages: 12 }).catch(() => []),
      ]);

      if (!resp.ok && resp.status !== 207) {
        const err = await resp.json().catch(() => ({ error: `HTTP ${resp.status}` }));
        throw new Error(err.error || err.message || `Sync failed (${resp.status})`);
      }

      const data: SyncResult = await resp.json();
      if (!data.ok || !Array.isArray(data.tasks)) {
        throw new Error("Invalid response from sync API");
      }
      if (data.partial) {
        toast(`Notion sync completed partially (${data.warnings?.length || 0} database warning(s))`, "warn");
      }

      const newTasks = data.tasks.filter(
        (t) => !state.syncedNotionIds.includes(t.id)
      );

      for (const task of newTasks) {
        dispatch({
          type: "BUILD_TASK",
          text: task.title,
          size: task.size || "medium",
          category: mapThemeToCategory(task.theme),
          notionId: task.id,
          source: "notion",
          completedAt: new Date(task.completedAt).getTime() || undefined,
        });
      }

      dispatch({ type: "MARK_NOTION_SYNCED", ids: newTasks.map((t) => t.id) });

      const pageCount = fetchedPages.length;
      if (newTasks.length === 0 && pageCount === 0) {
        toast("Notion sync complete — no new tasks or pages", "ok");
      } else if (newTasks.length > 0 && pageCount > 0) {
        toast(
          `Synced ${newTasks.length} task${newTasks.length > 1 ? "s" : ""} & ${pageCount} page${pageCount > 1 ? "s" : ""} from Notion`,
          "ok",
        );
      } else if (newTasks.length > 0) {
        toast(`Synced ${newTasks.length} task${newTasks.length > 1 ? "s" : ""} from Notion`, "ok");
      } else {
        toast(`Synced ${pageCount} Notion page${pageCount > 1 ? "s" : ""} to Workspace`, "ok");
      }

      setSyncing(false);
      return { synced: newTasks.length, total: data.count, pages: pageCount };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setLastError(msg);
      toast(`Notion sync failed: ${msg}`, "err");
      setSyncing(false);
      return null;
    }
  }, [syncing, token, state.syncedNotionIds, dispatch, toast, fetchAllPages]);

  return { sync, syncing, lastError, lastSyncAt: state.lastSyncAt, isConnected };
}
