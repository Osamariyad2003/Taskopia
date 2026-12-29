// api/notion-sync.js
// Serverless proxy for Taskopia ↔ Notion sync.
// Searches the ENTIRE Notion workspace for completed tasks across all databases.
//
// Required env vars (set in your hosting dashboard):
//   NOTION_TOKEN — Internal integration secret (starts with "ntn_" or "secret_")
//
// Optional:
//   NOTION_DATABASE_ID    — If set, only syncs from this database (legacy mode)
//   NOTION_STATUS_DONE    (default: "Done")
//   ALLOWED_ORIGIN        (default: "*")

const NOTION_API = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";

export default async function handler(req, res) {
  const ORIGIN = process.env.ALLOWED_ORIGIN || "*";

  res.setHeader("Access-Control-Allow-Origin", ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Notion-Token");
  res.setHeader("Vary", "Origin");
  res.setHeader("Cache-Control", "private, no-store");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Accept user's OAuth token from header, fall back to server env var
  const authHeader = req.headers["x-notion-token"];
  const token = authHeader || process.env.NOTION_TOKEN;
  if (!token) {
    return res.status(401).json({ error: "Not connected to Notion. Please connect your account in Settings." });
  }

  const STATUS_DONE = process.env.NOTION_STATUS_DONE || "Done";
  const singleDbId = process.env.NOTION_DATABASE_ID;

  try {
    let tasks;
    const warnings = [];

    if (singleDbId) {
      // Legacy: single database mode
      const pages = await queryDatabase(singleDbId, token, STATUS_DONE, (message) => {
        warnings.push({ databaseId: singleDbId, message });
      });
      tasks = pages.map((p) => normalizeTask(p)).filter((t) => t && t.title);
    } else {
      // Full workspace: discover all databases, query each for done tasks
      const databases = await discoverDatabases(token);
      const allPages = [];
      const results = await mapWithConcurrency(databases, 2, async (db) => {
        const databaseWarnings = [];
        try {
          const pages = await queryDatabase(db.id, token, STATUS_DONE, (message) => {
            databaseWarnings.push({ databaseId: db.id, message });
          });
          return { pages, warnings: databaseWarnings };
        } catch (err) {
          return {
            pages: [],
            warnings: [...databaseWarnings, {
              databaseId: db.id,
              message: err instanceof Error ? err.message : String(err),
            }],
          };
        }
      });
      for (const result of results) {
        allPages.push(...result.pages);
        warnings.push(...result.warnings);
      }
      tasks = allPages.map((p) => normalizeTask(p)).filter((t) => t && t.title);
    }

    // Deduplicate by page id
    const seen = new Set();
    tasks = tasks.filter((t) => {
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });

    res.setHeader("Cache-Control", "private, no-store");
    if (warnings.length > 0) {
      return res.status(207).json({
        ok: true,
        count: tasks.length,
        tasks,
        partial: true,
        warnings,
      });
    }
    return res.status(200).json({ ok: true, count: tasks.length, tasks });
  } catch (err) {
    return res.status(502).json({ error: "Sync failed", message: String(err && err.message || err) });
  }
}

async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await mapper(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

// ---- Discover all databases the integration has access to ----
async function discoverDatabases(token) {
  const databases = [];
  let cursor = undefined;

  do {
    const body = { filter: { value: "database", property: "object" }, page_size: 100 };
    if (cursor) body.start_cursor = cursor;

    const resp = await fetch(`${NOTION_API}/search`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Notion-Version": NOTION_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!resp.ok) throw new Error(`Notion search ${resp.status}: ${await resp.text()}`);
    const data = await resp.json();
    databases.push(...data.results);
    cursor = data.has_more ? data.next_cursor : null;
  } while (cursor);

  return databases;
}

// ---- Query a single database for completed tasks ----
async function queryDatabase(databaseId, token, statusValue, onWarning) {
  let cursor = undefined;
  const all = [];

  // Find the status/select property name
  const statusProp = await findStatusProperty(databaseId, token, onWarning);
  if (!statusProp) return [];

  do {
    const body = {
      page_size: 100,
      filter: {
        property: statusProp.name,
        [statusProp.type]: { equals: statusValue },
      },
      sorts: [{ timestamp: "last_edited_time", direction: "ascending" }],
    };
    if (cursor) body.start_cursor = cursor;

    const resp = await fetch(`${NOTION_API}/databases/${databaseId}/query`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Notion-Version": NOTION_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      if (resp.status === 400 && statusProp.type === "status") {
        // Retry with select filter
        const retryBody = { ...body, filter: { property: statusProp.name, select: { equals: statusValue } } };
        const retry = await fetch(`${NOTION_API}/databases/${databaseId}/query`, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Notion-Version": NOTION_VERSION,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(retryBody),
        });
        if (!retry.ok) {
          onWarning(`Notion database query ${retry.status}: ${await retry.text()}`);
          return all;
        }
        const data = await retry.json();
        all.push(...data.results);
        cursor = data.has_more ? data.next_cursor : null;
        continue;
      }
      onWarning(`Notion database query ${resp.status}: ${await resp.text()}`);
      return all;
    }

    const data = await resp.json();
    all.push(...data.results);
    cursor = data.has_more ? data.next_cursor : null;
  } while (cursor);

  return all;
}

// ---- Find the status/select property in a database ----
async function findStatusProperty(databaseId, token, onWarning) {
  const resp = await fetch(`${NOTION_API}/databases/${databaseId}`, {
    headers: {
      "Authorization": `Bearer ${token}`,
      "Notion-Version": NOTION_VERSION,
    },
  });

  if (!resp.ok) {
    onWarning(`Notion database lookup ${resp.status}: ${await resp.text()}`);
    return null;
  }
  const db = await resp.json();
  const props = db.properties || {};

  // Look for a "status" or "select" property that likely tracks task state
  const statusNames = ["status", "state", "stage", "progress", "task status"];
  for (const [name, prop] of Object.entries(props)) {
    if (prop.type === "status" || prop.type === "select") {
      if (statusNames.includes(name.toLowerCase())) {
        return { name, type: prop.type };
      }
    }
  }

  // Fallback: any status-type property
  for (const [name, prop] of Object.entries(props)) {
    if (prop.type === "status") return { name, type: "status" };
  }

  // Fallback: any select-type property with "Done" as an option
  for (const [name, prop] of Object.entries(props)) {
    if (prop.type === "select") {
      const options = prop.select?.options || [];
      if (options.some((o) => o.name === "Done" || o.name === "done" || o.name === "Complete")) {
        return { name, type: "select" };
      }
    }
  }

  return null;
}

// ---- Mapping a Notion page → { id, title, size, theme, completedAt } ----
function normalizeTask(page) {
  const props = page.properties || {};
  const title = extractTitle(props);
  const sizeRaw = extractPropByName(props, ["size", "effort", "priority", "estimate"]);
  const themeRaw = extractPropByName(props, ["theme", "category", "type", "area", "project"]);
  const completedAt = extractAnyDate(props) || page.last_edited_time || page.created_time;
  const createdAt = page.created_time;

  const size = sizeRaw
    ? normalizeSize(sizeRaw)
    : inferSize(title, createdAt, completedAt);

  const theme = themeRaw
    ? normalizeTheme(themeRaw)
    : inferTheme(title);

  return { id: page.id, title, size, theme, completedAt };
}

function extractTitle(props) {
  for (const prop of Object.values(props)) {
    if (prop.type === "title") {
      return (prop.title || []).map((t) => t.plain_text).join("").trim();
    }
  }
  return "";
}

function extractPropByName(props, names) {
  for (const [key, prop] of Object.entries(props)) {
    if (names.includes(key.toLowerCase())) {
      return extractSelect(prop);
    }
  }
  return null;
}

function extractSelect(prop) {
  if (!prop) return null;
  if (prop.type === "select")       return prop.select?.name?.trim() || null;
  if (prop.type === "status")       return prop.status?.name?.trim() || null;
  if (prop.type === "multi_select") return prop.multi_select?.[0]?.name?.trim() || null;
  if (prop.type === "rich_text")    return (prop.rich_text || []).map((t) => t.plain_text).join("").trim() || null;
  return null;
}

function extractAnyDate(props) {
  const dateNames = ["completed", "completed at", "done at", "finished", "date", "due", "due date"];
  for (const [key, prop] of Object.entries(props)) {
    if (dateNames.includes(key.toLowerCase()) && prop.type === "date") {
      return prop.date?.start || null;
    }
  }
  return null;
}

function normalizeSize(raw) {
  if (!raw) return "medium";
  const v = String(raw).toLowerCase();
  if (v.startsWith("s") || v.includes("xs")) return "small";
  if (v.startsWith("m")) return "medium";
  if (v.startsWith("l") || v.includes("xl")) return "large";
  if (v.startsWith("e") || v.includes("epic") || v.includes("xxl")) return "epic";
  return "medium";
}

function normalizeTheme(raw) {
  if (!raw) return null;
  const v = String(raw).toLowerCase();
  if (v.includes("dev") || v.includes("code") || v.includes("tech"))      return "developer";
  if (v.includes("writ") || v.includes("book") || v.includes("library"))  return "writer";
  if (v.includes("design") || v.includes("art"))                          return "designer";
  if (v.includes("stud") || v.includes("learn") || v.includes("campus"))  return "student";
  if (v.includes("found") || v.includes("startup") || v.includes("biz"))  return "founder";
  if (v.includes("athl") || v.includes("sport") || v.includes("fit"))     return "athlete";
  return null;
}

// ---- Smart inference when properties are missing ----

function inferSize(title, createdAt, completedAt) {
  // 1. Time-based: how long between created and completed
  if (createdAt && completedAt) {
    const days = (new Date(completedAt) - new Date(createdAt)) / (1000 * 60 * 60 * 24);
    if (days <= 0.5) return "small";
    if (days <= 3) return "medium";
    if (days <= 7) return "large";
    return "epic";
  }

  // 2. Keyword-based fallback from task title
  if (title) {
    const t = title.toLowerCase();
    const epicWords = ["launch", "migrate", "rewrite", "redesign", "overhaul", "rebuild", "ship", "release", "mvp", "v1", "v2"];
    const largeWords = ["build", "implement", "create", "develop", "integrate", "setup", "set up", "architecture", "system", "platform", "api", "auth"];
    const smallWords = ["fix", "typo", "rename", "update", "tweak", "bump", "patch", "clean", "lint", "format", "minor", "quick", "small"];

    if (epicWords.some((w) => t.includes(w))) return "epic";
    if (largeWords.some((w) => t.includes(w))) return "large";
    if (smallWords.some((w) => t.includes(w))) return "small";
  }

  return "medium";
}

function inferTheme(title) {
  if (!title) return null;
  const t = title.toLowerCase();

  // Dev / tech tasks → office district
  if (/\b(api|bug|code|deploy|test|ci|cd|git|server|database|db|backend|frontend|css|html|js|ts|react|node|docker|devops|debug|refactor|lint|build|compile|merge|branch|commit|push|pull|endpoint)\b/.test(t))
    return "developer";

  // Design tasks → designer district
  if (/\b(design|ui|ux|figma|sketch|mockup|prototype|logo|icon|layout|wireframe|brand|color|font|style|illustration|animation)\b/.test(t))
    return "designer";

  // Writing tasks → writer district
  if (/\b(write|doc|blog|article|readme|copy|content|draft|edit|proofread|documentation|report|essay|newsletter|post)\b/.test(t))
    return "writer";

  // Learning tasks → student district
  if (/\b(learn|study|course|tutorial|read|research|practice|homework|exam|certificate|lesson|workshop|bootcamp|training)\b/.test(t))
    return "student";

  // Business tasks → founder district
  if (/\b(launch|pitch|funding|investor|revenue|marketing|sales|customer|analytics|strategy|roadmap|okr|kpi|meeting|presentation|stakeholder)\b/.test(t))
    return "founder";

  // Fitness tasks → athlete district
  if (/\b(run|workout|gym|exercise|training|swim|bike|yoga|stretch|walk|hike|sport|game|match|race)\b/.test(t))
    return "athlete";

  return null;
}
