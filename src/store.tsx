import { createContext, useContext, useReducer, useEffect, useCallback, useRef, useState, type ReactNode } from "react";
import type {
  AppState,
  BuiltTask,
  CityProfile,
  Size,
  BuildCategory,
  BuildingCustom,
  SubtaskItem,
  TodoItem,
  TodoPriority,
  TodoStatus,
  BuildingBlueprint,
  NotionPageItem,
} from "./types";
import { SIZE_SCORE, SIZE_CO2 } from "./constants";
import { defaultState, getLevel, getSeason, getWorkspace, rand } from "./utils";
import { getSectionPlotPosition, resolveCityCollisions } from "./scene/cityGrid";
import { isPersistedAppState, readPersistedState, STATE_SYNC_KEY, writePersistedState } from "./persistence";

type Action =
  | { type: "LOAD"; state: AppState }
  | { type: "PICK_WORKSPACE"; id: string; fresh?: boolean }
  | { type: "CREATE_CITY"; workspace: string; name?: string }
  | { type: "SWITCH_CITY"; id: string }
  | { type: "RENAME_CITY"; id: string; name: string }
  | { type: "DELETE_CITY"; id: string }
  | { type: "BUILD_TASK"; text: string; size: Size; category?: BuildCategory; custom?: BuildingCustom; notes?: string; dueDate?: string; tags?: string[]; subtasks?: SubtaskItem[]; priority?: TodoPriority; seed?: number; notionId?: string; source?: "manual" | "notion" | "focus"; completedAt?: number; x?: number; z?: number }
  | { type: "UPDATE_TASK"; id: string; patch: { text?: string; notes?: string; dueDate?: string; tags?: string[]; subtasks?: SubtaskItem[]; priority?: TodoPriority; size?: Size; category?: BuildCategory; custom?: BuildingCustom } }
  | { type: "RELOCATE_TASK"; id: string; x: number; z: number }
  | { type: "REMOVE_TASK"; id: string }
  | { type: "ADD_TODO"; text: string; size: Size; category: BuildCategory; priority?: TodoPriority; custom?: BuildingCustom; notes?: string; dueDate?: string; tags?: string[]; subtasks?: SubtaskItem[]; notionId?: string }
  | { type: "UPDATE_TODO"; id: string; patch: Partial<Pick<TodoItem, "text" | "status" | "priority" | "size" | "category" | "custom" | "notes" | "dueDate" | "tags" | "subtasks">> }
  | { type: "DELETE_TODO"; id: string }
  | { type: "COMPLETE_TODO"; id: string }
  | { type: "SAVE_BLUEPRINT"; name: string; category: BuildCategory; size: Size; custom: BuildingCustom }
  | { type: "DELETE_BLUEPRINT"; id: string }
  | { type: "SET_DAILY_GOAL"; goal: number }
  | { type: "SET_SETTING"; key: keyof AppState["settings"]; value: boolean | string }
  | { type: "RESET" }
  | { type: "IMPORT"; state: AppState }
  | { type: "ADD_FOCUS_SESSION"; duration: number; size: Size; health: number }
  | { type: "MARK_NOTION_SYNCED"; ids: string[] }
  | { type: "UPSERT_NOTION_PAGE"; page: NotionPageItem }
  | { type: "UPSERT_NOTION_PAGES"; pages: NotionPageItem[] }
  | { type: "REMOVE_NOTION_PAGE"; id: string };

function createCityProfile(workspaceId: string, name?: string, existingCount = 0): CityProfile {
  const ws = getWorkspace(workspaceId);
  const fallbackName = existingCount > 0 && ws
    ? `${ws.city} #${existingCount + 1}`
    : (ws?.city || "My City");
  const cleanName = (name || "").trim().slice(0, 40) || fallbackName;
  return {
    id: "city_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6),
    name: cleanName,
    workspace: workspaceId,
    taskCount: 0,
    level: 1,
    season: "spring",
    score: 0,
    co2: 0,
    dailyGoal: 5,
    built: [],
    log: [],
    todos: [],
    focusSessions: [],
    createdAt: Date.now(),
  };
}

function applyCityToState(state: AppState, city: CityProfile): AppState {
  return {
    ...state,
    activeCityId: city.id,
    workspace: city.workspace,
    taskCount: city.taskCount,
    level: city.level,
    season: city.season,
    score: city.score,
    co2: city.co2,
    dailyGoal: city.dailyGoal,
    built: city.built,
    log: city.log,
    todos: city.todos,
    focusSessions: city.focusSessions,
  };
}

function syncCurrentCity(state: AppState): AppState {
  if (!state.activeCityId || !state.workspace) return state;
  const idx = state.cities.findIndex((c) => c.id === state.activeCityId);
  if (idx < 0) return state;
  const updated: CityProfile = {
    ...state.cities[idx],
    workspace: state.workspace,
    taskCount: state.taskCount,
    level: state.level,
    season: state.season,
    score: state.score,
    co2: state.co2,
    dailyGoal: state.dailyGoal,
    built: state.built,
    log: state.log,
    todos: state.todos,
    focusSessions: state.focusSessions,
  };
  const cities = state.cities.map((c, i) => (i === idx ? updated : c));
  return { ...state, cities };
}

function hydrateMultiCity(rawState: AppState): AppState {
  const def = defaultState();
  if (!rawState || typeof rawState !== "object") return def;
  const finiteOr = (value: unknown, fallback: number) =>
    typeof value === "number" && Number.isFinite(value) ? value : fallback;
  const base: AppState = {
    ...def,
    ...rawState,
    todos: Array.isArray(rawState.todos) ? rawState.todos : def.todos,
    blueprints: Array.isArray(rawState.blueprints) ? rawState.blueprints : def.blueprints,
    notionPages: Array.isArray(rawState.notionPages) ? rawState.notionPages : def.notionPages,
    syncedNotionIds: Array.isArray(rawState.syncedNotionIds) ? rawState.syncedNotionIds.filter((id) => typeof id === "string") : def.syncedNotionIds,
    dailyGoal: Math.max(1, Math.min(50, Math.round(finiteOr(rawState.dailyGoal, def.dailyGoal)))),
    score: Math.max(0, finiteOr(rawState.score, def.score)),
    co2: Math.max(0, finiteOr(rawState.co2, def.co2)),
    taskCount: Math.max(0, Math.round(finiteOr(rawState.taskCount, def.taskCount))),
    settings: { ...def.settings, ...(rawState.settings || {}) },
    focusSessions: Array.isArray(rawState.focusSessions) ? rawState.focusSessions : def.focusSessions,
  };

  if (Array.isArray(rawState.cities) && rawState.cities.length > 0) {
    const cities = rawState.cities
      .filter((c): c is CityProfile => Boolean(c && typeof c === "object" && typeof c.id === "string"))
      .map((c) => ({
        ...c,
        name: typeof c.name === "string" ? c.name.trim().slice(0, 40) || "My City" : "My City",
        taskCount: Math.max(0, Math.round(finiteOr(c.taskCount, c.built?.length || 0))),
        score: Math.max(0, finiteOr(c.score, 0)),
        co2: Math.max(0, finiteOr(c.co2, 0)),
        dailyGoal: Math.max(1, Math.min(50, Math.round(finiteOr(c.dailyGoal, 5)))),
        built: resolveCityCollisions(Array.isArray(c.built) ? c.built.filter((b) => b && typeof b.id === "string") : []),
        log: Array.isArray(c.log) ? c.log.filter((b) => b && typeof b.id === "string") : [],
        todos: Array.isArray(c.todos) ? c.todos.filter((t) => t && typeof t.id === "string") : [],
        focusSessions: Array.isArray(c.focusSessions) ? c.focusSessions.filter((s) => s && Number.isFinite(s.duration)) : [],
      }));
    if (cities.length === 0) return { ...base, cities: [], activeCityId: null };
    const active = cities.find((c) => c.id === rawState.activeCityId) || cities[0];
    return applyCityToState({ ...base, cities }, active);
  }

  if (base.workspace) {
    const ws = getWorkspace(base.workspace);
    const resolvedBuilt = resolveCityCollisions(Array.isArray(base.built) ? base.built : []);
    const initialCity: CityProfile = {
      id: "city_" + (base.createdAt || Date.now()).toString(36),
      name: ws?.city || "My City",
      workspace: base.workspace,
      taskCount: resolvedBuilt.length,
      level: getLevel(resolvedBuilt.length).lvl,
      season: getSeason(resolvedBuilt.length).id,
      score: base.score,
      co2: base.co2,
      dailyGoal: base.dailyGoal,
      built: resolvedBuilt,
      log: Array.isArray(base.log) ? base.log : [],
      todos: base.todos,
      focusSessions: base.focusSessions,
      createdAt: base.createdAt || Date.now(),
    };
    return applyCityToState({ ...base, cities: [initialCity] }, initialCity);
  }

  return { ...base, cities: [], activeCityId: null };
}

function createBuiltEntry(
  state: AppState,
  opts: {
    text: string;
    size: Size;
    category?: BuildCategory;
    custom?: BuildingCustom;
    notes?: string;
    dueDate?: string;
    tags?: string[];
    subtasks?: SubtaskItem[];
    priority?: TodoPriority;
    seed?: number;
    notionId?: string;
    source?: "manual" | "notion" | "focus";
    completedAt?: number;
    x?: number;
    z?: number;
  },
): BuiltTask {
  const idx = state.built.length;
  const seed = opts.seed ?? ((Date.now() & 0xffffffff) ^ idx);
  const r = rand(seed);
  let pos: { x: number; z: number };
  if (opts.x !== undefined && opts.z !== undefined) {
    pos = { x: opts.x, z: opts.z };
  } else {
    pos = getSectionPlotPosition(opts.category || "office", opts.size, state.built);
    if (opts.size === "small" || opts.size === "medium") {
      pos.x += (r() - 0.5) * 0.5;
      pos.z += (r() - 0.5) * 0.5;
    }
  }

  return {
    id: opts.notionId
      ? "n_" + opts.notionId
      : "t_" + Date.now().toString(36) + "_" + idx + "_" + Math.random().toString(36).slice(2, 6),
    text: (opts.text || "Task completed").slice(0, 80),
    notes: opts.notes ? opts.notes.trim().slice(0, 2000) : undefined,
    dueDate: opts.dueDate || undefined,
    tags: Array.isArray(opts.tags) && opts.tags.length > 0 ? opts.tags : undefined,
    subtasks: Array.isArray(opts.subtasks) && opts.subtasks.length > 0 ? opts.subtasks : undefined,
    priority: opts.priority,
    size: opts.size,
    category: opts.category || "office",
    custom: opts.custom ? { ...opts.custom } : undefined,
    ws: state.workspace!,
    t: opts.completedAt ? new Date(opts.completedAt).getTime() : Date.now(),
    seed,
    x: pos.x,
    z: pos.z,
    source: opts.source || (opts.notionId ? "notion" : "manual"),
    notionId: opts.notionId,
  };
}

function appendBuilt(state: AppState, entry: BuiltTask): AppState {
  const built = [...state.built, entry];
  const log = [entry, ...state.log].slice(0, 80);
  const taskCount = built.length;
  const score = state.score + SIZE_SCORE[entry.size];
  const co2 = state.co2 + SIZE_CO2[entry.size];
  const level = getLevel(taskCount).lvl;
  const season = getSeason(taskCount).id;
  return { ...state, built, log, taskCount, score, co2, level, season };
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "LOAD":
      return hydrateMultiCity(action.state);

    case "PICK_WORKSPACE": {
      if (action.fresh || !state.activeCityId || state.cities.length === 0) {
        const city = createCityProfile(action.id);
        const base = action.fresh ? defaultState() : state;
        return applyCityToState({ ...base, cities: [city] }, city);
      }
      const oldWs = getWorkspace(state.workspace);
      const newWs = getWorkspace(action.id);
      const curCity = state.cities.find((c) => c.id === state.activeCityId);
      const shouldUpdateName = curCity && oldWs && newWs && curCity.name === oldWs.city;
      const updatedCities = state.cities.map((c) =>
        c.id === state.activeCityId
          ? { ...c, workspace: action.id, name: shouldUpdateName ? newWs.city : c.name }
          : c,
      );
      return {
        ...state,
        workspace: action.id,
        cities: updatedCities,
        season: getSeason(state.taskCount).id,
        level: getLevel(state.taskCount).lvl,
      };
    }

    case "CREATE_CITY": {
      const synced = syncCurrentCity(state);
      const newCity = createCityProfile(action.workspace, action.name, synced.cities.length);
      return applyCityToState({ ...synced, cities: [...synced.cities, newCity] }, newCity);
    }

    case "SWITCH_CITY": {
      if (action.id === state.activeCityId) return state;
      const synced = syncCurrentCity(state);
      const target = synced.cities.find((c) => c.id === action.id);
      if (!target) return synced;
      return applyCityToState(synced, target);
    }

    case "RENAME_CITY": {
      const clean = action.name.trim().slice(0, 40);
      if (!clean) return state;
      return {
        ...state,
        cities: state.cities.map((c) => (c.id === action.id ? { ...c, name: clean } : c)),
      };
    }

    case "DELETE_CITY": {
      const remaining = state.cities.filter((c) => c.id !== action.id);
      if (remaining.length === 0) {
        return defaultState();
      }
      if (state.activeCityId === action.id) {
        return applyCityToState({ ...state, cities: remaining }, remaining[0]);
      }
      return { ...state, cities: remaining };
    }

    case "BUILD_TASK": {
      if (!state.workspace) return state;
      const entry = createBuiltEntry(state, action);
      return syncCurrentCity(appendBuilt(state, entry));
    }

    case "UPDATE_TASK": {
      const existing = state.built.find((b) => b.id === action.id);
      if (!existing) return state;
      const nextSize = action.patch.size ?? existing.size;
      const nextCat = action.patch.category ?? existing.category;
      const scoreDiff = SIZE_SCORE[nextSize] - SIZE_SCORE[existing.size];
      const co2Diff = SIZE_CO2[nextSize] - SIZE_CO2[existing.size];
      const updated: BuiltTask = {
        ...existing,
        text: action.patch.text !== undefined ? action.patch.text.slice(0, 80) : existing.text,
        notes: action.patch.notes !== undefined ? (action.patch.notes.trim().slice(0, 2000) || undefined) : existing.notes,
        dueDate: action.patch.dueDate !== undefined ? (action.patch.dueDate || undefined) : existing.dueDate,
        tags: action.patch.tags !== undefined ? action.patch.tags : existing.tags,
        subtasks: action.patch.subtasks !== undefined ? action.patch.subtasks : existing.subtasks,
        priority: action.patch.priority !== undefined ? action.patch.priority : existing.priority,
        size: nextSize,
        category: nextCat,
        custom: action.patch.custom !== undefined ? { ...action.patch.custom } : existing.custom,
      };
      const nextBuiltRaw = state.built.map((b) => (b.id === action.id ? updated : b));
      const nextBuilt = (nextSize !== existing.size || nextCat !== existing.category)
        ? resolveCityCollisions(nextBuiltRaw)
        : nextBuiltRaw;
      return syncCurrentCity({
        ...state,
        built: nextBuilt,
        log: state.log.map((b) => nextBuilt.find((nb) => nb.id === b.id) || b),
        score: Math.max(0, state.score + scoreDiff),
        co2: Math.max(0, state.co2 + co2Diff),
      });
    }

    case "RELOCATE_TASK": {
      const existing = state.built.find((b) => b.id === action.id);
      if (!existing) return state;
      const moved: BuiltTask = { ...existing, x: action.x, z: action.z };
      const nextBuilt = state.built.map((b) => (b.id === action.id ? moved : b));
      const nextLog = state.log.map((b) => (b.id === action.id ? moved : b));
      return syncCurrentCity({ ...state, built: nextBuilt, log: nextLog });
    }

    case "REMOVE_TASK": {
      const idx = state.built.findIndex((b) => b.id === action.id);
      if (idx < 0) return state;
      const removed = state.built[idx];
      const built = state.built.filter((_, i) => i !== idx);
      const log = state.log.filter((b) => b.id !== action.id);
      const taskCount = built.length;
      return syncCurrentCity({
        ...state,
        built,
        log,
        taskCount,
        score: Math.max(0, state.score - SIZE_SCORE[removed.size]),
        co2: Math.max(0, state.co2 - SIZE_CO2[removed.size]),
        level: getLevel(taskCount).lvl,
        season: getSeason(taskCount).id,
      });
    }

    case "ADD_TODO": {
      const todo: TodoItem = {
        id: "todo_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6),
        text: action.text.trim().slice(0, 100),
        notionId: action.notionId,
        status: "todo",
        priority: action.priority || "medium",
        size: action.size,
        category: action.category,
        custom: action.custom ? { ...action.custom } : undefined,
        notes: action.notes ? action.notes.trim().slice(0, 2000) : undefined,
        dueDate: action.dueDate || undefined,
        tags: action.tags,
        subtasks: action.subtasks,
        createdAt: Date.now(),
      };
      return syncCurrentCity({ ...state, todos: [todo, ...state.todos] });
    }

    case "UPDATE_TODO": {
      return syncCurrentCity({
        ...state,
        todos: state.todos.map((t) => (t.id === action.id ? { ...t, ...action.patch } : t)),
      });
    }

    case "DELETE_TODO": {
      return syncCurrentCity({
        ...state,
        todos: state.todos.filter((t) => t.id !== action.id),
      });
    }

    case "COMPLETE_TODO": {
      const todo = state.todos.find((t) => t.id === action.id);
      if (!todo || !state.workspace) return state;
      if (todo.status === "done" && todo.builtId) return state;
      const entry = createBuiltEntry(state, {
        text: todo.text,
        size: todo.size,
        category: todo.category,
        custom: todo.custom,
        notes: todo.notes,
        dueDate: todo.dueDate,
        tags: todo.tags,
        subtasks: todo.subtasks,
        priority: todo.priority,
        notionId: todo.notionId,
        source: todo.notionId ? "notion" : "manual",
      });
      const withBuild = appendBuilt(state, entry);
      const status: TodoStatus = "done";
      return syncCurrentCity({
        ...withBuild,
        todos: withBuild.todos.map((t) =>
          t.id === action.id ? { ...t, status, builtId: entry.id } : t,
        ),
      });
    }

    case "SAVE_BLUEPRINT": {
      const bp: BuildingBlueprint = {
        id: "bp_" + Date.now().toString(36),
        name: (action.name || "Custom Building").slice(0, 40),
        category: action.category,
        size: action.size,
        custom: { ...action.custom },
        createdAt: Date.now(),
      };
      return { ...state, blueprints: [bp, ...state.blueprints].slice(0, 24) };
    }

    case "DELETE_BLUEPRINT": {
      return { ...state, blueprints: state.blueprints.filter((b) => b.id !== action.id) };
    }

    case "SET_DAILY_GOAL": {
      return syncCurrentCity({ ...state, dailyGoal: Math.max(1, Math.min(50, Math.round(action.goal))) });
    }

    case "SET_SETTING":
      return { ...state, settings: { ...state.settings, [action.key]: action.value } };

    case "RESET":
      return defaultState();

    case "IMPORT":
      return hydrateMultiCity(action.state);

    case "MARK_NOTION_SYNCED": {
      return {
        ...state,
        syncedNotionIds: [...new Set([...state.syncedNotionIds, ...action.ids])],
        lastSyncAt: Date.now(),
      };
    }

    case "UPSERT_NOTION_PAGE": {
      const idx = state.notionPages.findIndex((p) => p.id === action.page.id);
      if (idx >= 0) {
        const next = state.notionPages.map((p, i) => (i === idx ? action.page : p));
        return { ...state, notionPages: next };
      }
      return { ...state, notionPages: [action.page, ...state.notionPages] };
    }

    case "UPSERT_NOTION_PAGES": {
      if (!action.pages.length) return state;
      const byId = new Map<string, NotionPageItem>();
      for (const existing of state.notionPages) {
        byId.set(existing.id, existing);
      }
      for (const incoming of action.pages) {
        const prev = byId.get(incoming.id);
        if (prev && incoming.blocks.length === 0 && prev.blocks.length > 0 && !incoming.fetchedAt) {
          byId.set(incoming.id, { ...prev, ...incoming, blocks: prev.blocks, fetchedAt: prev.fetchedAt });
        } else {
          byId.set(incoming.id, incoming);
        }
      }
      // Preserve incoming order for newly added pages while keeping existing ones
      const ordered: NotionPageItem[] = [];
      const seen = new Set<string>();
      for (const incoming of action.pages) {
        const item = byId.get(incoming.id);
        if (item && !seen.has(item.id)) {
          ordered.push(item);
          seen.add(item.id);
        }
      }
      for (const existing of state.notionPages) {
        const item = byId.get(existing.id);
        if (item && !seen.has(item.id)) {
          ordered.push(item);
          seen.add(item.id);
        }
      }
      return { ...state, notionPages: ordered };
    }

    case "REMOVE_NOTION_PAGE": {
      return {
        ...state,
        notionPages: state.notionPages.filter((p) => p.id !== action.id),
      };
    }

    case "ADD_FOCUS_SESSION": {
      const sessions = [
        ...state.focusSessions,
        { duration: action.duration, completedAt: Date.now(), size: action.size, health: action.health },
      ].slice(-100);
      return syncCurrentCity({ ...state, focusSessions: sessions });
    }

    default:
      return state;
  }
}

const StoreStateContext = createContext<AppState | null>(null);
const StoreDispatchContext = createContext<React.Dispatch<Action> | null>(null);
const StoreHydratedContext = createContext<boolean | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, null, () => defaultState());
  const [isHydrated, setIsHydrated] = useState(false);
  const remoteUpdateRef = useRef(false);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    readPersistedState().then((savedState) => {
      if (cancelled) return;
      if (savedState) {
        remoteUpdateRef.current = true;
        dispatch({ type: "LOAD", state: savedState });
      }
      setIsHydrated(true);
    }).catch((error: unknown) => {
      console.error("Taskopia could not restore the saved workspace.", error);
      if (!cancelled) setIsHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channelRef.current = new BroadcastChannel("taskopia-application-state");
      } catch (error) {
        console.warn("Taskopia could not start cross-tab state synchronization.", error);
      }
    }

    const receiveState = (incoming: unknown) => {
      if (isPersistedAppState(incoming)) {
        remoteUpdateRef.current = true;
        dispatch({ type: "LOAD", state: incoming });
      }
    };
    if (channelRef.current) {
      channelRef.current.onmessage = (event: MessageEvent<unknown>) => receiveState(event.data);
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STATE_SYNC_KEY) return;
      readPersistedState().then(receiveState).catch((error: unknown) => {
        console.error("Taskopia could not reload a save from another tab.", error);
      });
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    if (remoteUpdateRef.current) {
      remoteUpdateRef.current = false;
      return;
    }

    const persistedState = { ...state, lastActiveAt: Date.now() };
    const persist = () => {
      writeQueueRef.current = writeQueueRef.current
        .then(() => writePersistedState(persistedState))
        .then(() => {
          if (channelRef.current) {
            channelRef.current.postMessage(persistedState);
          } else {
            localStorage.setItem(STATE_SYNC_KEY, String(Date.now()));
          }
        })
        .catch((error: unknown) => {
          console.error("Taskopia could not save the current workspace.", error);
        });
    };

    const timer = window.setTimeout(persist, 250);
    const handlePageHide = () => {
      window.clearTimeout(timer);
      persist();
    };
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [isHydrated, state]);

  return (
    <StoreStateContext.Provider value={state}>
      <StoreDispatchContext.Provider value={dispatch}>
        <StoreHydratedContext.Provider value={isHydrated}>
          {children}
        </StoreHydratedContext.Provider>
      </StoreDispatchContext.Provider>
    </StoreStateContext.Provider>
  );
}

export function useStore() {
  const state = useContext(StoreStateContext);
  const dispatch = useContext(StoreDispatchContext);
  const isHydrated = useContext(StoreHydratedContext);
  if (!state || !dispatch || isHydrated === null) {
    throw new Error("useStore must be inside StoreProvider");
  }
  return { state, dispatch, isHydrated };
}

export function useStoreDispatch() {
  const dispatch = useContext(StoreDispatchContext);
  if (!dispatch) throw new Error("useStoreDispatch must be inside StoreProvider");
  return dispatch;
}

export function useBuildTask() {
  const dispatch = useStoreDispatch();
  return useCallback(
    (
      text: string,
      size: Size,
      opts?: {
        category?: BuildCategory;
        custom?: BuildingCustom;
        seed?: number;
        notionId?: string;
        source?: "manual" | "notion" | "focus";
        completedAt?: number;
        x?: number;
        z?: number;
      },
    ) => {
      dispatch({ type: "BUILD_TASK", text, size, ...opts });
    },
    [dispatch],
  );
}
