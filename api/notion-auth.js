// api/notion-auth.js
// Redirects the user to Notion's OAuth authorization page,
// or reports Notion configuration status when called with ?mode=status.
// Required env vars for OAuth:
//   NOTION_OAUTH_CLIENT_ID — from your public Notion integration
//   NOTION_OAUTH_REDIRECT_URI — e.g. https://taskopia-olive.vercel.app/api/notion-callback

const NOTION_API = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";
import { createHmac, randomBytes } from "node:crypto";

function createSignedState(payload, secret) {
  if (!secret) return "";
  const body = Buffer.from(JSON.stringify({
    ...payload,
    nonce: randomBytes(18).toString("base64url"),
    issuedAt: Date.now(),
  })).toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

function isLocalOrigin(raw) {
  if (!raw || typeof raw !== "string") return false;
  try {
    const u = new URL(raw);
    return (
      (u.protocol === "http:" || u.protocol === "https:") &&
      (u.hostname === "localhost" || u.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  const clientId = process.env.NOTION_OAUTH_CLIENT_ID;
  const redirectUri = process.env.NOTION_OAUTH_REDIRECT_URI;
  const serverToken = process.env.NOTION_TOKEN;

  if (req.query?.mode === "status") {
    let workspaceName = "";
    let serverTokenValid = false;
    const headerToken = req.headers["x-notion-token"];
    const token = headerToken || serverToken;

    if (token) {
      try {
        const meResp = await fetch(`${NOTION_API}/users/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Notion-Version": NOTION_VERSION,
          },
        });
        if (meResp.ok) {
          const me = await meResp.json();
          serverTokenValid = true;
          workspaceName = me?.bot?.workspace_name || me?.name || "Notion Workspace";
        }
      } catch {
        // Ignore lookup error and report configured status below
      }
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      ok: true,
      oauthConfigured: Boolean(clientId && redirectUri),
      hasServerToken: Boolean(serverToken),
      serverTokenValid,
      workspaceName,
    });
  }

  if (!clientId || !redirectUri) {
    return res.redirect(
      `/settings?notion_error=${encodeURIComponent(
        "Notion OAuth is not configured on the server (missing NOTION_OAUTH_CLIENT_ID or NOTION_OAUTH_REDIRECT_URI).",
      )}#notion`,
    );
  }

  const returnTo = req.query?.return_to || "";
  const stateSecret = process.env.NOTION_OAUTH_STATE_SECRET || process.env.NOTION_OAUTH_CLIENT_SECRET;
  const state = req.query?.state || createSignedState(
    isLocalOrigin(returnTo) ? { returnTo: new URL(returnTo).origin } : {},
    stateSecret,
  );

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    owner: "user",
    redirect_uri: redirectUri,
  });
  if (state) params.set("state", state);

  res.redirect(`https://api.notion.com/v1/oauth/authorize?${params.toString()}`);
}
