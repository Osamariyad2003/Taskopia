import { useState, useCallback } from "react";
import { useStore } from "../store";
import { useToast } from "../ToastContext";
import { useNotionOAuth } from "./useNotionOAuth";
import { inferBuildingForNotionPage } from "../notionBuilding";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import type { NotionPageItem, NotionPageProperty } from "../types";

export interface NotionPageSummary {
  id: string;
  title: string;
  icon?: string | null;
  iconType?: "emoji" | "image" | null;
  cover?: string | null;
  url?: string;
  parentType?: string;
  parentId?: string | null;
  createdTime?: string;
  lastEditedTime?: string;
  properties?: NotionPageProperty[];
}

interface ListResponse {
  ok: boolean;
  count: number;
  pages: NotionPageSummary[];
}

interface PageResponse {
  ok: boolean;
  page: NotionPageItem;
}

export function useNotionPages() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const { token, isConnected } = useNotionOAuth();
  const [loadingList, setLoadingList] = useState(false);
  const [fetchingId, setFetchingId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [fetchingAll, setFetchingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildHeaders = useCallback(() => {
    const headers: Record<string, string> = {};
    if (token) headers["X-Notion-Token"] = token;
    return headers;
  }, [token]);

  const buildLandmarkForPage = useCallback(
    (page: NotionPageItem, opts?: { force?: boolean; silent?: boolean }) => {
      if (!state.workspace) return null;
      const existing = state.built.find(
        (b) => b.notionId === page.id || b.id === `n_${page.id}`,
      );
      if (existing && !opts?.force) return existing;

      const inferred = inferBuildingForNotionPage(page);
      dispatch({
        type: "BUILD_TASK",
        text: inferred.text,
        size: inferred.size,
        category: inferred.category,
        notes: inferred.notes,
        subtasks: inferred.subtasks,
        tags: inferred.tags,
        notionId: page.id,
        source: "notion",
        completedAt: page.lastEditedTime
          ? new Date(page.lastEditedTime).getTime() || undefined
          : undefined,
      });
      dispatch({ type: "MARK_NOTION_SYNCED", ids: [page.id] });

      if (!opts?.silent) {
        const catLabel = CATEGORY_INFO[inferred.category]?.label || "Building";
        toast(`Built 3D ${catLabel} for "${inferred.text}"`, "ok");
      }
      return { id: `n_${page.id}`, ...inferred };
    },
    [state.workspace, state.built, dispatch, toast],
  );

  const listPages = useCallback(async (): Promise<NotionPageSummary[]> => {
    setLoadingList(true);
    setError(null);
    try {
      const resp = await fetch("/api/notion-pages", { headers: buildHeaders() });
      const data = await resp.json().catch(() => ({ error: `HTTP ${resp.status}` }));
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || `Failed to list Notion pages (${resp.status})`);
      }
      return (data as ListResponse).pages || [];
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      throw err;
    } finally {
      setLoadingList(false);
    }
  }, [buildHeaders]);

  const fetchPage = useCallback(
    async (
      idOrUrl: string,
      opts?: { silent?: boolean; autoBuild?: boolean },
    ): Promise<NotionPageItem | null> => {
      const trimmed = idOrUrl.trim();
      if (!trimmed) return null;

      setFetchingId(trimmed);
      setError(null);
      try {
        const resp = await fetch(
          `/api/notion-pages?id=${encodeURIComponent(trimmed)}`,
          { headers: buildHeaders() },
        );
        const data = await resp.json().catch(() => ({ error: `HTTP ${resp.status}` }));
        if (!resp.ok || !data.ok || !(data as PageResponse).page) {
          throw new Error(data.error || `Failed to fetch Notion page (${resp.status})`);
        }
        const page = (data as PageResponse).page;
        dispatch({ type: "UPSERT_NOTION_PAGE", page: { ...page, dirty: false } });

        if (!opts?.silent) {
          toast(`Fetched "${page.title || "Untitled"}" to Workspace`, "ok");
        }
        return page;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
        if (!opts?.silent) {
          toast(`Failed to fetch Notion page: ${msg}`, "err");
        }
        return null;
      } finally {
        setFetchingId(null);
      }
    },
    [buildHeaders, dispatch, toast],
  );

  const fetchAllPages = useCallback(
    async (opts?: { silent?: boolean; maxPages?: number; autoBuild?: boolean }): Promise<NotionPageItem[]> => {
      if (fetchingAll) return [];
      setFetchingAll(true);
      setError(null);
      try {
        const summaries = await listPages();
        if (summaries.length === 0) {
          if (!opts?.silent) toast("No Notion pages found in your connected workspace", "warn");
          return [];
        }

        const standalone = summaries.filter((p) => p.parentType !== "database_id");
        const candidates = (standalone.length > 0 ? standalone : summaries).slice(
          0,
          opts?.maxPages ?? 15,
        );

        const fetched: NotionPageItem[] = [];
        const BATCH = 3;
        for (let i = 0; i < candidates.length; i += BATCH) {
          const slice = candidates.slice(i, i + BATCH);
          const results = await Promise.all(
            slice.map(async (summary) => {
              try {
                const resp = await fetch(
                  `/api/notion-pages?id=${encodeURIComponent(summary.id)}`,
                  { headers: buildHeaders() },
                );
                if (!resp.ok) return null;
                const data = (await resp.json()) as PageResponse;
                return data.ok && data.page ? data.page : null;
              } catch {
                return null;
              }
            }),
          );
          for (const page of results) {
            if (page) fetched.push(page);
          }
        }

        if (fetched.length > 0) {
          dispatch({
            type: "UPSERT_NOTION_PAGES",
            pages: fetched.map((p) => ({ ...p, dirty: false })),
          });
          if (!opts?.silent) {
            toast(
              `Added ${fetched.length} Notion page${fetched.length > 1 ? "s" : ""} under Workspace`,
              "ok",
            );
          }
        }
        return fetched;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
        if (!opts?.silent) {
          toast(`Failed to fetch Notion pages: ${msg}`, "err");
        }
        return [];
      } finally {
        setFetchingAll(false);
      }
    },
    [fetchingAll, listPages, buildHeaders, dispatch, toast],
  );

  const updatePage = useCallback(
    (page: NotionPageItem) => {
      dispatch({ type: "UPSERT_NOTION_PAGE", page: { ...page, dirty: true } });
    },
    [dispatch],
  );

  const savePageToNotion = useCallback(
    async (page: NotionPageItem, deletedBlockIds: string[] = []): Promise<NotionPageItem | null> => {
      setSavingId(page.id);
      setError(null);
      try {
        const resp = await fetch(`/api/notion-pages?id=${encodeURIComponent(page.id)}`, {
          method: "PATCH",
          headers: {
            ...buildHeaders(),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: page.title,
            icon: page.iconType === "emoji" ? page.icon : undefined,
            blocks: page.blocks,
            deletedBlockIds,
          }),
        });
        const data = await resp.json().catch(() => ({ error: `HTTP ${resp.status}` }));
        if (!resp.ok || !data.ok) {
          throw new Error(data.error || `Failed to save to Notion (${resp.status})`);
        }
        const savedPage: NotionPageItem = data.page
          ? { ...data.page, dirty: false }
          : { ...page, dirty: false, fetchedAt: Date.now() };
        dispatch({ type: "UPSERT_NOTION_PAGE", page: savedPage });
        toast(`Saved "${savedPage.title || "Untitled"}" to Notion`, "ok");
        return savedPage;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
        toast(`Saved locally (Notion sync failed: ${msg})`, "warn");
        return null;
      } finally {
        setSavingId(null);
      }
    },
    [buildHeaders, dispatch, toast],
  );

  const removePage = useCallback(
    (id: string) => {
      dispatch({ type: "REMOVE_NOTION_PAGE", id });
    },
    [dispatch],
  );

  return {
    pages: state.notionPages,
    isConnected,
    loadingList,
    fetchingId,
    savingId,
    fetchingAll,
    error,
    listPages,
    fetchPage,
    fetchAllPages,
    updatePage,
    savePageToNotion,
    buildLandmarkForPage,
    removePage,
  };
}
