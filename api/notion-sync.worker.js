// notion-sync.worker.js — Cloudflare Worker variant of the proxy.
// Deploy with: wrangler deploy   (after setting secrets via `wrangler secret put`)
//
// Required secrets:  NOTION_TOKEN, NOTION_DATABASE_ID
// Optional bindings: ALLOWED_ORIGIN, plus the same NOTION_PROP_* overrides as the Node version.

const NOTION_API = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";

export default {
  async fetch(request, env, ctx) {
    const origin = env.ALLOWED_ORIGIN || "*";
    const cors = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
    };

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "GET")     return json({ error: "Method not allowed" }, 405, cors);

    const token = env.NOTION_TOKEN, databaseId = env.NOTION_DATABASE_ID;
    if (!token || !databaseId) return json({ error: "Server not configured" }, 500, cors);

    const PROP = {
      title:     env.NOTION_PROP_TITLE     || "Name",
      status:    env.NOTION_PROP_STATUS    || "Status",
      size:      env.NOTION_PROP_SIZE      || "Size",
      theme:     env.NOTION_PROP_THEME     || "Theme",
      completed: env.NOTION_PROP_COMPLETED || "Completed",
    };
    const STATUS_DONE = env.NOTION_STATUS_DONE || "Done";

    try {
      const pages = await queryAll(databaseId, token, PROP.status, STATUS_DONE);
      const tasks = pages.map((p) => normalize(p, PROP)).filter((t) => t && t.title);
      return json({ ok: true, count: tasks.length, tasks }, 200, {
        ...cors,
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
      });
    } catch (err) {
      return json({ error: "Sync failed", message: String(err?.message || err) }, 502, cors);
    }
  },
};

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function queryAll(databaseId, token, statusProp, statusValue) {
  let cursor, all = [];
  do {
    const body = {
      page_size: 100,
      filter: { property: statusProp, status: { equals: statusValue } },
      sorts: [{ timestamp: "last_edited_time", direction: "ascending" }],
    };
    if (cursor) body.start_cursor = cursor;

    let resp = await fetch(`${NOTION_API}/databases/${databaseId}/query`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Notion-Version": NOTION_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!resp.ok && resp.status === 400) {
      // Retry as a `select` property
      body.filter = { property: statusProp, select: { equals: statusValue } };
      resp = await fetch(`${NOTION_API}/databases/${databaseId}/query`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Notion-Version": NOTION_VERSION,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
    }
    if (!resp.ok) throw new Error(`Notion ${resp.status}: ${await resp.text()}`);

    const data = await resp.json();
    all.push(...data.results);
    cursor = data.has_more ? data.next_cursor : null;
  } while (cursor);

  return all;
}

function normalize(page, PROP) {
  const props = page.properties || {};
  return {
    id: page.id,
    title: title(props[PROP.title]),
    size:  size(select(props[PROP.size])),
    theme: theme(select(props[PROP.theme])),
    completedAt: date(props[PROP.completed]) || page.last_edited_time || page.created_time,
  };
}
function title(p) {
  if (!p) return "";
  if (p.type === "title")     return (p.title     || []).map((t) => t.plain_text).join("").trim();
  if (p.type === "rich_text") return (p.rich_text || []).map((t) => t.plain_text).join("").trim();
  return "";
}
function select(p) {
  if (!p) return null;
  if (p.type === "select")       return p.select?.name?.trim() || null;
  if (p.type === "status")       return p.status?.name?.trim() || null;
  if (p.type === "multi_select") return p.multi_select?.[0]?.name?.trim() || null;
  return null;
}
function date(p) {
  if (!p) return null;
  if (p.type === "date")             return p.date?.start || null;
  if (p.type === "last_edited_time") return p.last_edited_time;
  if (p.type === "created_time")     return p.created_time;
  return null;
}
function size(v) {
  if (!v) return "medium";
  v = String(v).toLowerCase();
  if (v.startsWith("s")) return "small";
  if (v.startsWith("m")) return "medium";
  if (v.startsWith("l")) return "large";
  if (v.startsWith("e") || v.includes("epic")) return "epic";
  return "medium";
}
function theme(v) {
  if (!v) return null;
  v = String(v).toLowerCase();
  if (v.includes("dev") || v.includes("code"))      return "developer";
  if (v.includes("writ") || v.includes("book"))     return "writer";
  if (v.includes("design") || v.includes("art"))    return "designer";
  if (v.includes("stud") || v.includes("campus"))   return "student";
  if (v.includes("found") || v.includes("startup")) return "founder";
  if (v.includes("athl") || v.includes("sport"))    return "athlete";
  return null;
}
