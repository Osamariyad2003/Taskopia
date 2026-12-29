import assert from "node:assert/strict";
import { test } from "node:test";
import handler from "./notion-sync.js";

const databaseIds = ["db-1", "db-2", "db-3", "db-4"];

function response(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

function makeHandlerResponse() {
  return {
    statusCode: 200,
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function taskPage(databaseId) {
  return {
    id: `task-${databaseId}`,
    created_time: "2026-01-01T00:00:00.000Z",
    last_edited_time: "2026-01-02T00:00:00.000Z",
    properties: {
      Name: { type: "title", title: [{ plain_text: `Task ${databaseId}` }] },
      Size: { type: "select", select: { name: "small" } },
    },
  };
}

async function runSync(fetchMock) {
  const previousFetch = globalThis.fetch;
  const previousDatabaseId = process.env.NOTION_DATABASE_ID;
  delete process.env.NOTION_DATABASE_ID;
  globalThis.fetch = fetchMock;

  try {
    const res = makeHandlerResponse();
    await handler({ method: "GET", headers: { "x-notion-token": "test-token" } }, res);
    return res;
  } finally {
    globalThis.fetch = previousFetch;
    if (previousDatabaseId === undefined) delete process.env.NOTION_DATABASE_ID;
    else process.env.NOTION_DATABASE_ID = previousDatabaseId;
  }
}

test("sync limits concurrent database requests and keeps results ordered", async () => {
  let activeRequests = 0;
  let maxConcurrentRequests = 0;

  const res = await runSync(async (url) => {
    activeRequests++;
    maxConcurrentRequests = Math.max(maxConcurrentRequests, activeRequests);
    await new Promise((resolve) => setTimeout(resolve, 5));
    activeRequests--;

    if (String(url).endsWith("/search")) {
      return response({ results: databaseIds.map((id) => ({ id })), has_more: false });
    }

    const databaseId = String(url).match(/databases\/([^/]+)/)?.[1];
    if (!String(url).includes("/query")) {
      return response({ properties: { Status: { type: "status" } } });
    }
    return response({ results: [taskPage(databaseId)], has_more: false });
  });

  assert.equal(maxConcurrentRequests, 2);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(
    res.body.tasks.map((task) => task.id),
    databaseIds.map((id) => `task-${id}`),
    JSON.stringify(res.body),
  );
});

test("sync reports a failed database while retaining successful database results", async () => {
  const res = await runSync(async (url) => {
    if (String(url).endsWith("/search")) {
      return response({ results: databaseIds.map((id) => ({ id })), has_more: false });
    }

    const databaseId = String(url).match(/databases\/([^/]+)/)?.[1];
    if (!String(url).includes("/query")) {
      return response({ properties: { Status: { type: "status" } } });
    }
    if (databaseId === "db-2") return response({ message: "rate limited" }, 429);
    return response({ results: [taskPage(databaseId)], has_more: false });
  });

  assert.equal(res.statusCode, 207);
  assert.equal(res.body.partial, true);
  assert.deepEqual(
    res.body.tasks.map((task) => task.id),
    ["task-db-1", "task-db-3", "task-db-4"],
    JSON.stringify(res.body),
  );
  assert.equal(res.body.warnings.length, 1);
  assert.equal(res.body.warnings[0].databaseId, "db-2");
});
