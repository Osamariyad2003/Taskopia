// api/notion-pages.js
// Serverless proxy for listing Notion pages and fetching their full block contents.
//
// GET /api/notion-pages            -> lists accessible Notion pages
// GET /api/notion-pages?id=<id|url> -> fetches a page's metadata, properties, and all nested blocks

const NOTION_API = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";
const MAX_DEPTH = 6;
const MAX_REQUESTS = 70;

export default async function handler(req, res) {
  const ORIGIN = process.env.ALLOWED_ORIGIN || "*";

  res.setHeader("Access-Control-Allow-Origin", ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "GET, PATCH, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Notion-Token");
  res.setHeader("Vary", "Origin");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET" && req.method !== "PATCH") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const authHeader = req.headers["x-notion-token"];
  const token = authHeader || process.env.NOTION_TOKEN;
  if (!token) {
    return res.status(401).json({
      error: "Not connected to Notion. Please connect your account in Settings.",
    });
  }

  const rawId = req.query?.id;

  try {
    if (req.method === "PATCH") {
      const pageId = extractPageId(String(rawId || ""));
      if (!pageId) {
        return res.status(400).json({ error: "Invalid Notion page ID." });
      }
      const payload = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      await applyPageEdits(pageId, payload, token);

      const pageMeta = await fetchNotionJson(`${NOTION_API}/pages/${pageId}`, token);
      const budget = { remaining: MAX_REQUESTS };
      const blocks = await fetchBlockTree(pageId, token, 0, budget);
      const page = {
        ...normalizePageMeta(pageMeta),
        blocks,
        fetchedAt: Date.now(),
      };
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok: true, page });
    }

    if (rawId) {
      const pageId = extractPageId(String(rawId));
      if (!pageId) {
        return res.status(400).json({ error: "Invalid Notion page ID or URL." });
      }

      const pageMeta = await fetchNotionJson(`${NOTION_API}/pages/${pageId}`, token);
      const budget = { remaining: MAX_REQUESTS };
      const blocks = await fetchBlockTree(pageId, token, 0, budget);
      const page = {
        ...normalizePageMeta(pageMeta),
        blocks,
        fetchedAt: Date.now(),
      };

      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok: true, page });
    }

    const pages = await listAccessiblePages(token);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ ok: true, count: pages.length, pages });
  } catch (err) {
    const status = err?.status && err.status >= 400 && err.status < 500 ? err.status : 502;
    return res.status(status).json({
      error: err?.message || "Failed to fetch from Notion",
    });
  }
}

async function fetchNotionJson(url, token, options = {}) {
  const resp = await fetch(url, {
    method: options.method || "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Notion-Version": NOTION_VERSION,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (!resp.ok) {
    const text = await resp.text();
    let msg = `Notion API ${resp.status}`;
    try {
      const parsed = JSON.parse(text);
      if (parsed?.message) msg = parsed.message;
    } catch {
      if (text) msg = `${msg}: ${text.slice(0, 200)}`;
    }
    const err = new Error(msg);
    err.status = resp.status;
    throw err;
  }

  return resp.json();
}

function extractPageId(input) {
  const cleaned = input.trim();
  if (!cleaned) return null;

  // Match UUID with hyphens anywhere in input
  const uuidMatch = cleaned.match(
    /[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/,
  );
  if (uuidMatch) return uuidMatch[0].toLowerCase();

  // Match 32-char hex ID (e.g. at end of Notion URL before query params/hash)
  const withoutQuery = cleaned.split("?")[0].split("#")[0];
  const hexMatches = withoutQuery.match(/[0-9a-fA-F]{32}/g);
  if (hexMatches && hexMatches.length > 0) {
    const hex = hexMatches[hexMatches.length - 1].toLowerCase();
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  return null;
}

async function listAccessiblePages(token) {
  const results = [];
  let cursor = undefined;
  let pagesFetched = 0;

  do {
    const body = {
      filter: { value: "page", property: "object" },
      sort: { direction: "descending", timestamp: "last_edited_time" },
      page_size: 100,
    };
    if (cursor) body.start_cursor = cursor;

    const data = await fetchNotionJson(`${NOTION_API}/search`, token, {
      method: "POST",
      body,
    });

    for (const item of data.results || []) {
      if (!item.archived && !item.in_trash) {
        results.push(normalizePageMeta(item));
      }
    }

    cursor = data.has_more ? data.next_cursor : null;
    pagesFetched += 1;
  } while (cursor && pagesFetched < 3);

  return results;
}

async function fetchBlockTree(blockId, token, depth, budget) {
  if (depth > MAX_DEPTH || budget.remaining <= 0) return [];

  const rawBlocks = [];
  let cursor = undefined;

  do {
    if (budget.remaining <= 0) break;
    budget.remaining -= 1;

    const qs = new URLSearchParams({ page_size: "100" });
    if (cursor) qs.set("start_cursor", cursor);

    const data = await fetchNotionJson(
      `${NOTION_API}/blocks/${blockId}/children?${qs.toString()}`,
      token,
    );
    rawBlocks.push(...(data.results || []));
    cursor = data.has_more ? data.next_cursor : null;
  } while (cursor);

  const normalized = rawBlocks.map((b) => normalizeBlock(b));

  // Fetch nested children / child databases in bounded parallel batches
  const withWork = rawBlocks
    .map((raw, idx) => ({ raw, target: normalized[idx] }))
    .filter(({ raw }) => {
      if (raw.type === "child_page") return false; // opened on demand
      if (raw.type === "child_database") return true;
      if (raw.type === "synced_block") {
        return Boolean(raw.synced_block?.synced_from?.block_id || raw.has_children);
      }
      return Boolean(raw.has_children);
    });

  const BATCH_SIZE = 5;
  for (let i = 0; i < withWork.length; i += BATCH_SIZE) {
    if (budget.remaining <= 0) break;
    const batch = withWork.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async ({ raw, target }) => {
        try {
          if (raw.type === "child_database") {
            const db = await fetchChildDatabase(raw.id, target.title, token, budget);
            if (db) target.database = db;
            return;
          }
          const sourceId =
            raw.type === "synced_block" && raw.synced_block?.synced_from?.block_id
              ? raw.synced_block.synced_from.block_id
              : raw.id;
          target.children = await fetchBlockTree(sourceId, token, depth + 1, budget);
        } catch {
          // Skip inaccessible child blocks gracefully
        }
      }),
    );
  }

  return normalized;
}

async function fetchChildDatabase(databaseId, fallbackTitle, token, budget) {
  if (budget.remaining <= 1) return null;
  budget.remaining -= 2;

  const [dbMeta, queryData] = await Promise.all([
    fetchNotionJson(`${NOTION_API}/databases/${databaseId}`, token),
    fetchNotionJson(`${NOTION_API}/databases/${databaseId}/query`, token, {
      method: "POST",
      body: { page_size: 50 },
    }),
  ]);

  const title =
    (dbMeta.title || []).map((t) => t.plain_text).join("").trim() ||
    fallbackTitle ||
    "Untitled Database";

  const propEntries = Object.entries(dbMeta.properties || {});
  // Put the title column first
  propEntries.sort(([, a], [, b]) => {
    if (a.type === "title") return -1;
    if (b.type === "title") return 1;
    return 0;
  });

  const columns = propEntries.map(([name]) => name);
  const rows = (queryData.results || []).map((rowPage) => {
    const cells = {};
    const props = rowPage.properties || {};
    for (const col of columns) {
      cells[col] = formatPropertyValue(props[col]);
    }
    return {
      id: rowPage.id,
      url: rowPage.url,
      cells,
    };
  });

  return { id: databaseId, title, columns, rows };
}

function normalizePageMeta(page) {
  const props = page.properties || {};
  const title = extractPageTitle(props) || "Untitled";
  const { icon, iconType } = extractIcon(page.icon);
  const cover = extractFileUrl(page.cover);

  const parent = page.parent || {};
  const parentType = parent.type || "workspace";
  const parentId =
    parent.page_id || parent.database_id || parent.block_id || null;

  const properties = [];
  for (const [name, prop] of Object.entries(props)) {
    if (!prop || prop.type === "title") continue;
    const value = formatPropertyValue(prop);
    if (!value) continue;
    const color =
      prop.select?.color ||
      prop.status?.color ||
      prop.multi_select?.[0]?.color ||
      undefined;
    properties.push({ name, type: prop.type, value, color });
  }

  return {
    id: page.id,
    title,
    icon,
    iconType,
    cover,
    url: page.url || "",
    parentType,
    parentId,
    createdTime: page.created_time || "",
    lastEditedTime: page.last_edited_time || "",
    properties,
  };
}

function extractPageTitle(props) {
  for (const prop of Object.values(props || {})) {
    if (prop && prop.type === "title") {
      return (prop.title || []).map((t) => t.plain_text).join("").trim();
    }
  }
  return "";
}

function extractIcon(iconObj) {
  if (!iconObj) return { icon: null, iconType: null };
  if (iconObj.type === "emoji") {
    return { icon: iconObj.emoji || null, iconType: "emoji" };
  }
  if (iconObj.type === "external") {
    return { icon: iconObj.external?.url || null, iconType: "image" };
  }
  if (iconObj.type === "file") {
    return { icon: iconObj.file?.url || null, iconType: "image" };
  }
  return { icon: null, iconType: null };
}

function extractFileUrl(fileObj) {
  if (!fileObj) return null;
  if (fileObj.type === "external") return fileObj.external?.url || null;
  if (fileObj.type === "file") return fileObj.file?.url || null;
  return null;
}

function normalizeRichText(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.map((item) => ({
    plain_text: item.plain_text || "",
    href: item.href || item.text?.link?.url || null,
    annotations: item.annotations
      ? {
          bold: Boolean(item.annotations.bold),
          italic: Boolean(item.annotations.italic),
          strikethrough: Boolean(item.annotations.strikethrough),
          underline: Boolean(item.annotations.underline),
          code: Boolean(item.annotations.code),
          color:
            item.annotations.color && item.annotations.color !== "default"
              ? item.annotations.color
              : undefined,
        }
      : undefined,
  }));
}

function normalizeBlock(block) {
  const type = block.type || "unsupported";
  const data = block[type] || {};
  const out = {
    id: block.id,
    type,
    hasChildren: Boolean(block.has_children),
  };

  if (data.color && data.color !== "default") {
    out.color = data.color;
  }

  switch (type) {
    case "paragraph":
    case "heading_1":
    case "heading_2":
    case "heading_3":
    case "bulleted_list_item":
    case "numbered_list_item":
    case "toggle":
    case "quote":
      out.richText = normalizeRichText(data.rich_text);
      break;

    case "to_do":
      out.richText = normalizeRichText(data.rich_text);
      out.checked = Boolean(data.checked);
      break;

    case "callout": {
      out.richText = normalizeRichText(data.rich_text);
      const ic = extractIcon(data.icon);
      out.icon = ic.icon;
      out.iconType = ic.iconType;
      break;
    }

    case "code":
      out.richText = normalizeRichText(data.rich_text);
      out.caption = normalizeRichText(data.caption);
      out.language = data.language || "plain text";
      break;

    case "image":
    case "video":
    case "audio":
    case "file":
    case "pdf":
      out.url = extractFileUrl(data) || "";
      out.caption = normalizeRichText(data.caption);
      if (data.name) out.title = data.name;
      break;

    case "bookmark":
    case "embed":
    case "link_preview":
      out.url = data.url || "";
      out.caption = normalizeRichText(data.caption);
      break;

    case "equation":
      out.expression = data.expression || "";
      break;

    case "child_page":
      out.title = data.title || "Untitled";
      break;

    case "child_database":
      out.title = data.title || "Untitled Database";
      break;

    case "link_to_page":
      out.url = data.page_id || data.database_id || "";
      out.title = data.type === "database_id" ? "Linked database" : "Linked page";
      break;

    case "table":
      out.tableWidth = data.table_width || 0;
      out.hasColumnHeader = Boolean(data.has_column_header);
      out.hasRowHeader = Boolean(data.has_row_header);
      break;

    case "table_row":
      out.cells = Array.isArray(data.cells)
        ? data.cells.map((cell) => normalizeRichText(cell))
        : [];
      break;

    case "divider":
    case "column_list":
    case "column":
    case "synced_block":
    case "table_of_contents":
    case "breadcrumb":
      break;

    default:
      if (Array.isArray(data.rich_text)) {
        out.richText = normalizeRichText(data.rich_text);
      }
      break;
  }

  return out;
}

function findTitlePropertyKey(props) {
  for (const [key, prop] of Object.entries(props || {})) {
    if (prop && prop.type === "title") return key;
  }
  return "title";
}

function toNotionRichText(richText) {
  if (!Array.isArray(richText) || richText.length === 0) return [];
  return richText
    .filter((r) => r && typeof r.plain_text === "string" && r.plain_text.length > 0)
    .map((r) => ({
      type: "text",
      text: {
        content: r.plain_text.slice(0, 2000),
        ...(r.href ? { link: { url: r.href } } : {}),
      },
      ...(r.annotations
        ? {
            annotations: {
              bold: Boolean(r.annotations.bold),
              italic: Boolean(r.annotations.italic),
              strikethrough: Boolean(r.annotations.strikethrough),
              underline: Boolean(r.annotations.underline),
              code: Boolean(r.annotations.code),
              color: r.annotations.color || "default",
            },
          }
        : {}),
    }));
}

const EDITABLE_BLOCK_TYPES = new Set([
  "paragraph",
  "heading_1",
  "heading_2",
  "heading_3",
  "to_do",
  "bulleted_list_item",
  "numbered_list_item",
  "quote",
  "callout",
  "toggle",
  "code",
  "divider",
]);

function buildNotionBlockPayload(block, forAppend = false) {
  if (!block || !EDITABLE_BLOCK_TYPES.has(block.type)) return null;
  const rich_text = toNotionRichText(block.richText);
  let inner;

  switch (block.type) {
    case "divider":
      inner = {};
      break;
    case "to_do":
      inner = { rich_text, checked: Boolean(block.checked) };
      break;
    case "code":
      inner = { rich_text, language: block.language || "plain text" };
      break;
    case "callout":
      inner = {
        rich_text,
        ...(block.icon && block.iconType !== "image"
          ? { icon: { type: "emoji", emoji: block.icon } }
          : {}),
      };
      break;
    default:
      inner = { rich_text };
      break;
  }

  return forAppend
    ? { object: "block", type: block.type, [block.type]: inner }
    : { [block.type]: inner };
}

async function syncBlocksRecursive(parentId, blocks, token) {
  if (!Array.isArray(blocks) || blocks.length === 0) return;

  const newBlocksBuffer = [];
  const flushNew = async () => {
    if (newBlocksBuffer.length === 0) return;
    const batch = newBlocksBuffer.splice(0, newBlocksBuffer.length);
    await fetchNotionJson(`${NOTION_API}/blocks/${parentId}/children`, token, {
      method: "PATCH",
      body: { children: batch },
    });
  };

  for (const block of blocks) {
    const isNew = Boolean(block.isLocal || String(block.id || "").startsWith("local_"));
    if (isNew) {
      const payload = buildNotionBlockPayload(block, true);
      if (payload) newBlocksBuffer.push(payload);
      continue;
    }

    await flushNew();

    if (EDITABLE_BLOCK_TYPES.has(block.type) && block.type !== "divider") {
      const patchPayload = buildNotionBlockPayload(block, false);
      if (patchPayload) {
        try {
          await fetchNotionJson(`${NOTION_API}/blocks/${block.id}`, token, {
            method: "PATCH",
            body: patchPayload,
          });
        } catch {
          // Skip read-only or incompatible block updates gracefully
        }
      }
    }

    if (Array.isArray(block.children) && block.children.length > 0 && block.type !== "child_page" && block.type !== "child_database") {
      await syncBlocksRecursive(block.id, block.children, token);
    }
  }

  await flushNew();
}

async function applyPageEdits(pageId, payload, token) {
  const existing = await fetchNotionJson(`${NOTION_API}/pages/${pageId}`, token);
  const titleKey = findTitlePropertyKey(existing.properties);

  const pagePatch = {};
  if (typeof payload.title === "string") {
    pagePatch.properties = {
      [titleKey]: {
        title: [{ type: "text", text: { content: payload.title.slice(0, 200) } }],
      },
    };
  }
  if (typeof payload.icon === "string" && payload.icon.trim()) {
    pagePatch.icon = { type: "emoji", emoji: payload.icon.trim() };
  }

  if (Object.keys(pagePatch).length > 0) {
    await fetchNotionJson(`${NOTION_API}/pages/${pageId}`, token, {
      method: "PATCH",
      body: pagePatch,
    });
  }

  if (Array.isArray(payload.deletedBlockIds)) {
    for (const delId of payload.deletedBlockIds) {
      if (!delId || String(delId).startsWith("local_")) continue;
      try {
        await fetchNotionJson(`${NOTION_API}/blocks/${delId}`, token, {
          method: "DELETE",
        });
      } catch {
        // Ignore already-deleted or inaccessible blocks
      }
    }
  }

  if (Array.isArray(payload.blocks)) {
    await syncBlocksRecursive(pageId, payload.blocks, token);
  }
}

function formatPropertyValue(prop) {
  if (!prop) return "";
  switch (prop.type) {
    case "title":
      return (prop.title || []).map((t) => t.plain_text).join("").trim();
    case "rich_text":
      return (prop.rich_text || []).map((t) => t.plain_text).join("").trim();
    case "number":
      return prop.number !== null && prop.number !== undefined ? String(prop.number) : "";
    case "select":
      return prop.select?.name || "";
    case "status":
      return prop.status?.name || "";
    case "multi_select":
      return (prop.multi_select || []).map((o) => o.name).join(", ");
    case "date":
      if (!prop.date?.start) return "";
      return prop.date.end ? `${prop.date.start} → ${prop.date.end}` : prop.date.start;
    case "checkbox":
      return prop.checkbox ? "Yes" : "No";
    case "url":
      return prop.url || "";
    case "email":
      return prop.email || "";
    case "phone_number":
      return prop.phone_number || "";
    case "people":
      return (prop.people || [])
        .map((p) => p.name || p.person?.email || "")
        .filter(Boolean)
        .join(", ");
    case "files":
      return (prop.files || []).map((f) => f.name || "").filter(Boolean).join(", ");
    case "formula": {
      const f = prop.formula;
      if (!f) return "";
      if (f.type === "string") return f.string || "";
      if (f.type === "number") return f.number !== null && f.number !== undefined ? String(f.number) : "";
      if (f.type === "boolean") return f.boolean ? "Yes" : "No";
      if (f.type === "date") return f.date?.start || "";
      return "";
    }
    case "created_time":
      return prop.created_time || "";
    case "last_edited_time":
      return prop.last_edited_time || "";
    case "created_by":
      return prop.created_by?.name || "";
    case "last_edited_by":
      return prop.last_edited_by?.name || "";
    case "unique_id":
      if (!prop.unique_id) return "";
      return prop.unique_id.prefix
        ? `${prop.unique_id.prefix}-${prop.unique_id.number}`
        : String(prop.unique_id.number ?? "");
    case "relation":
      return prop.relation?.length ? `${prop.relation.length} linked` : "";
    default:
      return "";
  }
}
