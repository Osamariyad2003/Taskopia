// api/notion-callback.js
// Exchanges the OAuth authorization code for an access token,
// then redirects the user back to the app with the token in a fragment.
// Required env vars:
//   NOTION_OAUTH_CLIENT_ID
//   NOTION_OAUTH_CLIENT_SECRET
//   NOTION_OAUTH_REDIRECT_URI

export default async function handler(req, res) {
  const clientId = process.env.NOTION_OAUTH_CLIENT_ID;
  const clientSecret = process.env.NOTION_OAUTH_CLIENT_SECRET;
  const redirectUri = process.env.NOTION_OAUTH_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    return res.status(500).json({ error: "OAuth not configured." });
  }

  const { code, error } = req.query;

  if (error) {
    return res.redirect(`/settings?notion_error=${encodeURIComponent(error)}`);
  }

  if (!code) {
    return res.status(400).json({ error: "Missing authorization code." });
  }

  try {
    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

    const tokenRes = await fetch("https://api.notion.com/v1/oauth/token", {
      method: "POST",
      headers: {
        "Authorization": `Basic ${credentials}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      const err = await tokenRes.text();
      console.error("Notion OAuth token error:", err);
      return res.redirect(`/settings?notion_error=${encodeURIComponent("Failed to get access token")}`);
    }

    const data = await tokenRes.json();
    const accessToken = data.access_token;
    const workspaceName = data.workspace_name || "";
    const workspaceIcon = data.workspace_icon || "";
    const botId = data.bot_id || "";

    // Return an HTML page that stores the token in localStorage and redirects
    res.setHeader("Content-Type", "text/html");
    res.send(`<!DOCTYPE html>
<html>
<head><title>Connecting Notion...</title></head>
<body>
<script>
try {
  var tokenData = {
    access_token: ${JSON.stringify(accessToken)},
    workspace_name: ${JSON.stringify(workspaceName)},
    workspace_icon: ${JSON.stringify(workspaceIcon)},
    bot_id: ${JSON.stringify(botId)},
    connected_at: Date.now()
  };
  localStorage.setItem("taskopia_notion_oauth", JSON.stringify(tokenData));
  window.location.href = "/settings?notion_connected=1";
} catch (e) {
  window.location.href = "/settings?notion_error=" + encodeURIComponent(e.message);
}
</script>
<noscript><p>JavaScript is required. Please enable it and try again.</p></noscript>
</body>
</html>`);
  } catch (err) {
    console.error("Notion OAuth callback error:", err);
    return res.redirect(`/settings?notion_error=${encodeURIComponent("OAuth callback failed")}`);
  }
}
