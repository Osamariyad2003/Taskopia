// api/notion-auth.js
// Redirects the user to Notion's OAuth authorization page.
// Required env vars:
//   NOTION_OAUTH_CLIENT_ID — from your public Notion integration
//   NOTION_OAUTH_REDIRECT_URI — e.g. https://taskopia-olive.vercel.app/api/notion-callback

export default function handler(req, res) {
  const clientId = process.env.NOTION_OAUTH_CLIENT_ID;
  const redirectUri = process.env.NOTION_OAUTH_REDIRECT_URI;

  if (!clientId || !redirectUri) {
    return res.status(500).json({ error: "OAuth not configured. Missing NOTION_OAUTH_CLIENT_ID or NOTION_OAUTH_REDIRECT_URI." });
  }

  const state = req.query.state || "";

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    owner: "user",
    redirect_uri: redirectUri,
  });
  if (state) params.set("state", state);

  res.redirect(`https://api.notion.com/v1/oauth/authorize?${params.toString()}`);
}
