// api/notion-callback.js
// Exchanges the OAuth authorization code for an access token,
// then redirects the user back to the app with the token stored.
// Required env vars:
//   NOTION_OAUTH_CLIENT_ID
//   NOTION_OAUTH_CLIENT_SECRET
//   NOTION_OAUTH_REDIRECT_URI

function extractLocalReturnOrigin(state) {
  if (!state || typeof state !== "string") return null;
  if (!state.startsWith("return_to:")) return null;
  const raw = state.slice("return_to:".length);
  try {
    const u = new URL(raw);
    if (
      (u.protocol === "http:" || u.protocol === "https:") &&
      (u.hostname === "localhost" || u.hostname === "127.0.0.1")
    ) {
      return u.origin;
    }
  } catch {
    return null;
  }
  return null;
}

export default async function handler(req, res) {
  const clientId = process.env.NOTION_OAUTH_CLIENT_ID;
  const clientSecret = process.env.NOTION_OAUTH_CLIENT_SECRET;
  const redirectUri = process.env.NOTION_OAUTH_REDIRECT_URI;

  const { code, error, state } = req.query || {};
  const localOrigin = extractLocalReturnOrigin(state);
  const settingsBase = localOrigin ? `${localOrigin}/settings` : "/settings";

  if (!clientId || !clientSecret || !redirectUri) {
    return res.redirect(
      `${settingsBase}?notion_error=${encodeURIComponent("Notion OAuth is not configured on the server.")}#notion`,
    );
  }

  if (error) {
    return res.redirect(`${settingsBase}?notion_error=${encodeURIComponent(String(error))}#notion`);
  }

  if (!code) {
    return res.redirect(
      `${settingsBase}?notion_error=${encodeURIComponent("Missing authorization code from Notion.")}#notion`,
    );
  }

  try {
    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

    const tokenRes = await fetch("https://api.notion.com/v1/oauth/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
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
      return res.redirect(
        `${settingsBase}?notion_error=${encodeURIComponent("Failed to exchange Notion authorization code.")}#notion`,
      );
    }

    const data = await tokenRes.json();
    const tokenData = {
      access_token: data.access_token || "",
      workspace_name: data.workspace_name || "",
      workspace_icon: data.workspace_icon || "",
      bot_id: data.bot_id || "",
      connected_at: Date.now(),
    };

    if (localOrigin) {
      // Pass token in URL hash fragment back to localhost dev origin so it stays client-side
      const hash = `notion_oauth=${encodeURIComponent(JSON.stringify(tokenData))}`;
      return res.redirect(`${localOrigin}/settings?notion_connected=1#${hash}`);
    }

    // Same-origin production flow: write directly into localStorage and redirect
    res.setHeader("Content-Type", "text/html");
    res.send(`<!DOCTYPE html>
<html>
<head><title>Connecting Notion...</title></head>
<body>
<script>
try {
  var tokenData = ${JSON.stringify(tokenData)};
  localStorage.setItem("taskopia_notion_oauth", JSON.stringify(tokenData));
  window.location.href = "/settings?notion_connected=1#notion";
} catch (e) {
  window.location.href = "/settings?notion_error=" + encodeURIComponent(e.message) + "#notion";
}
</script>
<noscript><p>JavaScript is required. Please enable it and try again.</p></noscript>
</body>
</html>`);
  } catch (err) {
    console.error("Notion OAuth callback error:", err);
    return res.redirect(
      `${settingsBase}?notion_error=${encodeURIComponent("OAuth callback failed.")}#notion`,
    );
  }
}
