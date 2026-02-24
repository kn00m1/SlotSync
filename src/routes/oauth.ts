import { Hono } from "hono";
import type { Env } from "../index";
import { encrypt, hmacVerify } from "../lib/crypto";
import { getUserByTelegramId, updateUser } from "../db/queries";
import { GoogleCalendarService } from "../services/calendar";

const app = new Hono<{ Bindings: Env }>();

app.get("/oauth/google/callback", async (c) => {
  const code = c.req.query("code");
  const state = c.req.query("state");

  if (!code || !state) {
    return c.html(errorPage("Missing authorization code or state parameter."));
  }

  // Verify HMAC-signed state: "telegramId.hmacHex"
  const dotIdx = state.indexOf(".");
  if (dotIdx === -1) {
    return c.html(errorPage("Invalid state parameter."));
  }
  const telegramIdStr = state.slice(0, dotIdx);
  const signature = state.slice(dotIdx + 1);

  const valid = await hmacVerify(telegramIdStr, signature, c.env.ENCRYPTION_KEY);
  if (!valid) {
    return c.html(errorPage("State verification failed."));
  }

  const telegramId = parseInt(telegramIdStr, 10);
  if (isNaN(telegramId)) {
    return c.html(errorPage("Invalid state parameter."));
  }

  const user = await getUserByTelegramId(c.env.DB, telegramId);
  if (!user) {
    return c.html(errorPage("User not found. Please run /start in the bot first."));
  }

  // Exchange code for tokens
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: c.env.GOOGLE_CLIENT_ID,
      client_secret: c.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${c.env.APP_URL}/oauth/google/callback`,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return c.html(errorPage("Failed to exchange authorization code. Please try again."));
  }

  const tokenData = (await tokenRes.json()) as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
  };

  if (!tokenData.refresh_token) {
    return c.html(
      errorPage("No refresh token received. Please revoke access at myaccount.google.com/permissions and try again.")
    );
  }

  const tokens = {
    access_token: tokenData.access_token,
    refresh_token: tokenData.refresh_token,
    expires_at: Date.now() + tokenData.expires_in * 1000,
  };

  // Encrypt and store tokens
  const encrypted = await encrypt(JSON.stringify(tokens), c.env.ENCRYPTION_KEY);
  await updateUser(c.env.DB, user.id, { google_tokens: encrypted });

  // Fetch Google email
  const calService = await GoogleCalendarService.fromUser(
    { ...user, google_tokens: encrypted },
    c.env
  );
  const email = await calService.getUserEmail();
  await updateUser(c.env.DB, user.id, { google_email: email });

  // Notify user via Telegram
  try {
    await fetch(
      `https://api.telegram.org/bot${c.env.BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: user.telegram_id,
          text: `Google Calendar connected\\! \n\nAccount: ${escapeMarkdown(email)}\nYour calendar events will now block booking slots automatically\\.`,
          parse_mode: "MarkdownV2",
        }),
      }
    );
  } catch {
    // Notification failure shouldn't block the flow
  }

  return c.html(
    `<html>
    <head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
    <body style="font-family:system-ui,sans-serif;text-align:center;padding:40px;background:#f9fafb">
      <div style="max-width:400px;margin:0 auto;background:white;padding:32px;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,0.1)">
        <div style="font-size:48px;margin-bottom:16px">&#10003;</div>
        <h2 style="margin:0 0 8px;color:#111827">Calendar Connected</h2>
        <p style="color:#6b7280;margin:0 0 4px">${escapeHtml(email)}</p>
        <p style="color:#6b7280;margin:0">You can close this window and return to Telegram.</p>
      </div>
    </body>
    </html>`
  );
});

function errorPage(message: string): string {
  return `<html>
  <head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="font-family:system-ui,sans-serif;text-align:center;padding:40px;background:#f9fafb">
    <div style="max-width:400px;margin:0 auto;background:white;padding:32px;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,0.1)">
      <div style="font-size:48px;margin-bottom:16px">&#10007;</div>
      <h2 style="margin:0 0 8px;color:#111827">Connection Failed</h2>
      <p style="color:#6b7280;margin:0">${escapeHtml(message)}</p>
    </div>
  </body>
  </html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function escapeMarkdown(text: string): string {
  return text.replace(/[_*[\]()~`>#+\-=|{}.!\\]/g, "\\$&");
}

export default app;
