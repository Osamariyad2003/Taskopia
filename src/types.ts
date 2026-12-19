export type Size = "small" | "medium" | "large" | "epic";
export type BuildCategory = "office" | "house" | "cafe" | "restaurant" | "park" | "tree" | "car" | "library" | "studio" | "school" | "gym" | "tower";
export type RoofStyle = "auto" | "flat" | "gable" | "dome" | "spire";
export type RooftopFeature = "none" | "antenna" | "garden" | "helipad" | "chimney" | "sign";
export type TodoStatus = "todo" | "in_progress" | "done";
export type TodoPriority = "low" | "medium" | "high";

export interface BuildingCustom {
  primaryColor?: string;
  accentColor?: string;
  windowColor?: string;
  roofStyle?: RoofStyle;
  rooftop?: RooftopFeature;
  heightScale?: number;
  widthScale?: number;
  rotation?: number;
  glowing?: boolean;
}

export interface BuildingBlueprint {
  id: string;
  name: string;
  category: BuildCategory;
  size: Size;
  custom: BuildingCustom;
  createdAt: number;
}

export interface SubtaskItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TodoItem {
  id: string;
  text: string;
  notes?: string;
  dueDate?: string;
  tags?: string[];
  subtasks?: SubtaskItem[];
  status: TodoStatus;
  priority: TodoPriority;
  size: Size;
  category: BuildCategory;
  custom?: BuildingCustom;
  createdAt: number;
  builtId?: string;
}

export interface BuiltTask {
  id: string;
  text: string;
  notes?: string;
  dueDate?: string;
  tags?: string[];
  subtasks?: SubtaskItem[];
  priority?: TodoPriority;
  size: Size;
  category: BuildCategory;
  custom?: BuildingCustom;
  ws: string;
  t: number;
  seed: number;
  x: number;
  z: number;
  source: "manual" | "notion" | "focus";
  notionId?: string;
}

export interface FocusSession {
  duration: number;
  completedAt: number;
  size: Size;
  health: number;
}

export interface AppSettings {
  reducedMotion: boolean;
  night: boolean;
}

export interface CityProfile {
  id: string;
  name: string;
  workspace: string;
  taskCount: number;
  level: number;
  season: string;
  score: number;
  co2: number;
  dailyGoal: number;
  built: BuiltTask[];
  log: BuiltTask[];
  todos: TodoItem[];
  focusSessions: FocusSession[];
  createdAt: number;
}

export interface AppState {
  schema_version: number;
  workspace: string | null;
  activeCityId: string | null;
  cities: CityProfile[];
  taskCount: number;
  level: number;
  season: string;
  score: number;
  co2: number;
  dailyGoal: number;
  built: BuiltTask[];
  log: BuiltTask[];
  todos: TodoItem[];
  blueprints: BuildingBlueprint[];
  syncedNotionIds: string[];
  lastSyncAt: number | null;
  createdAt: number;
  lastActiveAt: number;
  settings: AppSettings;
  focusSessions: FocusSession[];
}

export interface Workspace {
  id: string;
  section: "work" | "creative" | "lifestyle" | "nature";
  role: string;
  city: string;
  desc: string;
  palette: string[];
  ground: number;
  objects: Record<Size, string>;
}

export interface Season {
  id: string;
  min: number;
  max: number;
  name: string;
  sky: number;
  fog: number;
  ground: number;
  light: number;
  ambient: number;
  particle: { kind: string; color: number; count: number };
}

export interface Level {
  lvl: number;
  min: number;
  name: string;
}
