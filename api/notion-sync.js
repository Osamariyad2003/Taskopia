// api/notion-sync.js
// Serverless proxy for Workspace World ↔ Notion sync.
// Works on Vercel out of the box. For Netlify, see notes at bottom.
//
// Required env vars (set in your hosting dashboard):
//   NOTION_TOKEN          — Internal integration secret (starts with "secret_")
//   NOTION_DATABASE_ID    — The Notion database ID (the 32-char hex from the URL)
//
// Optional overrides for non-default property names:
//   NOTION_PROP_TITLE      (default: "Name")
//   NOTION_PROP_STATUS     (default: "Status")
//   NOTION_PROP_SIZE       (default: "Size")
//   NOTION_PROP_THEME      (default: "Theme")
//   NOTION_PROP_COMPLETED  (default: "Completed")
//   NOTION_STATUS_DONE     (default: "Done")
//   ALLOWED_ORIGIN         (default: "*", set to your site origin in production)

const NOTION_API = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";

export default async function handler(req, res) {
  const ORIGIN = process.env.ALLOWED_ORIGIN || "*";

  // CORS
  res.setHeader("Access-Control-Allow-Origin", ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Vary", "Origin");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const token = process.env.NOTION_TOKEN;
  const databaseId = process.env.NOTION_DATABASE_ID;
  if (!token || !databaseId) {
    return res.status(500).json({ error: "Server not configured. Missing NOTION_TOKEN or NOTION_DATABASE_ID." });
  }

  const PROP = {
    title:     process.env.NOTION_PROP_TITLE     || "Name",
    status:    process.env.NOTION_PROP_STATUS    || "Status",
    size:      process.env.NOTION_PROP_SIZE      || "Size",
    theme:     process.env.NOTION_PROP_THEME     || "Theme",
    completed: process.env.NOTION_PROP_COMPLETED || "Completed",
  };
  const STATUS_DONE = process.env.NOTION_STATUS_DONE || "Done";

  try {
    const pages = await queryAllPages({
      databaseId, token, statusProp: PROP.status, statusValue: STATUS_DONE,
    });

    const tasks = pages
      .map((page) => normalizeTask(page, PROP))
      .filter((t) => t && t.title);

    // Light edge cache. Tweak as you like.
    res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=60");
    return res.status(200).json({ ok: true, count: tasks.length, tasks });
  } catch (err) {
    return res.status(502).json({ error: "Sync failed", message: String(err && err.message || err) });
  }
}

// ---- Notion query with pagination ----
async function queryAllPages({ databaseId, token, statusProp, statusValue }) {
  let cursor = undefined;
  const all = [];

  do {
    const body = {
      page_size: 100,
      filter: {
        // Try `status` property type first; if your column is `select`, switch in Notion to a Status type
        // or change `status` to `select` below.
        property: statusProp,
        status: { equals: statusValue },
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
      // Fall back to `select` filter if `status` type isn't used
      if (resp.status === 400) {
        const retryBody = { ...body, filter: { property: statusProp, select: { equals: statusValue } } };
        const retry = await fetch(`${NOTION_API}/databases/${databaseId}/query`, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Notion-Version": NOTION_VERSION,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(retryBody),
        });
        if (!retry.ok) throw new Error(`Notion ${retry.status}: ${await retry.text()}`);
        const data = await retry.json();
        all.push(...data.results);
        cursor = data.has_more ? data.next_cursor : null;
        continue;
      }
      throw new Error(`Notion ${resp.status}: ${await resp.text()}`);
    }

    const data = await resp.json();
    all.push(...data.results);
    cursor = data.has_more ? data.next_cursor : null;
  } while (cursor);

  return all;
}

// ---- Mapping a Notion page → { id, title, size, theme, completedAt } ----
function normalizeTask(page, PROP) {
  const props = page.properties || {};
  const title = extractTitle(props[PROP.title]);
  const sizeRaw = extractSelect(props[PROP.size]);
  const themeRaw = extractSelect(props[PROP.theme]);
  const completedAt = extractDate(props[PROP.completed]) || page.last_edited_time || page.created_time;

  return {
    id: page.id,
    title,
    size: normalizeSize(sizeRaw),
    theme: normalizeTheme(themeRaw),
    completedAt,
  };
}

function extractTitle(prop) {
  if (!prop) return "";
  if (prop.type === "title")     return (prop.title     || []).map((t) => t.plain_text).join("").trim();
  if (prop.type === "rich_text") return (prop.rich_text || []).map((t) => t.plain_text).join("").trim();
  return "";
}

function extractSelect(prop) {
  if (!prop) return null;
  if (prop.type === "select")        return prop.select?.name?.trim() || null;
  if (prop.type === "status")        return prop.status?.name?.trim() || null;
  if (prop.type === "multi_select")  return prop.multi_select?.[0]?.name?.trim() || null;
  return null;
}

function extractDate(prop) {
  if (!prop) return null;
  if (prop.type === "date")              return prop.date?.start || null;
  if (prop.type === "last_edited_time")  return prop.last_edited_time;
  if (prop.type === "created_time")      return prop.created_time;
  return null;
}

// Map free-form Notion values into the four sizes the app uses.
function normalizeSize(raw) {
  if (!raw) return "medium";
  const v = String(raw).toLowerCase();
  if (v.startsWith("s") || v.includes("xs")) return "small";
  if (v.startsWith("m")) return "medium";
  if (v.startsWith("l") || v.includes("xl")) return "large";
  if (v.startsWith("e") || v.includes("epic") || v.includes("xxl")) return "epic";
  return "medium";
}

// Map Notion theme names → Workspace World workspace IDs.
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

/* ---------------------------------------------------------------
 * Netlify Functions adapter:
 *   1. Move this file to:  netlify/functions/notion-sync.js
 *   2. Replace the export above with this block:
 *
 *      exports.handler = async (event) => {
 *        // Build a minimal req/res shim, or rewrite to return
 *        //   { statusCode, headers, body } directly using the same logic.
 *      };
 *
 * Cloudflare Workers adapter (preferred for sub-50ms cold start):
 *   See README block in the same repo. The fetch() calls work identically;
 *   replace `res.setHeader` / `res.status().json()` with `new Response(...)`.
 * --------------------------------------------------------------- */
