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
  notionId?: string;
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
  onboarded: boolean;
  carColor: string;
  carCamera: "chase" | "hood";
  carSize: "compact" | "standard" | "large";
  carSpeed: "cruise" | "sport" | "turbo";
  carAccent: string;
  carStyle: "sleek" | "classic" | "sport";
  carSound: boolean;
  humanOutfit: "green" | "blue" | "amber" | "violet";
  humanSkin: "fair" | "tan" | "brown" | "deep";
  humanHeight: "short" | "standard" | "tall";
  humanSpeed: "walk" | "brisk" | "run";
  humanCamera: "hood" | "follow" | "chase";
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

export interface NotionRichText {
  plain_text: string;
  href?: string | null;
  annotations?: {
    bold?: boolean;
    italic?: boolean;
    strikethrough?: boolean;
    underline?: boolean;
    code?: boolean;
    color?: string;
  };
}

export interface NotionPageProperty {
  name: string;
  type: string;
  value: string;
  color?: string;
}

export interface NotionDatabaseTable {
  id: string;
  title: string;
  columns: string[];
  rows: Array<{
    id: string;
    url?: string;
    cells: Record<string, string>;
  }>;
}

export interface NotionBlock {
  id: string;
  type: string;
  isLocal?: boolean;
  hasChildren?: boolean;
  richText?: NotionRichText[];
  caption?: NotionRichText[];
  checked?: boolean;
  color?: string;
  icon?: string | null;
  iconType?: "emoji" | "image" | null;
  language?: string;
  url?: string;
  title?: string;
  expression?: string;
  tableWidth?: number;
  hasColumnHeader?: boolean;
  hasRowHeader?: boolean;
  cells?: NotionRichText[][];
  database?: NotionDatabaseTable;
  children?: NotionBlock[];
}

export interface NotionPageItem {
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
  blocks: NotionBlock[];
  fetchedAt: number;
  dirty?: boolean;
  isLocalOnly?: boolean;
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
  notionPages: NotionPageItem[];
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
