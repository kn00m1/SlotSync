import type { Context } from "grammy";
import { InlineKeyboard } from "grammy";
import type { Env } from "../../index";
import { getUserByTelegramId, updateUser } from "../../db/queries";
import { hmacSign } from "../../lib/crypto";

const SCOPES = [
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

export async function handleCalendar(ctx: Context, env: Env): Promise<void> {
  const user = await getUserByTelegramId(env.DB, ctx.from!.id);
  if (!user) {
    await ctx.reply("Please run /start first to set up your account.");
    return;
  }

  if (user.google_email) {
    const kb = new InlineKeyboard().text("Disconnect", "calendar:disconnect");
    await ctx.reply(
      `Google Calendar connected: ${user.google_email}\n\nYour calendar events will block booking slots automatically.`,
      { reply_markup: kb }
    );
  } else {
    // Build OAuth URL with HMAC-signed state
    const telegramId = String(ctx.from!.id);
    const signature = await hmacSign(telegramId, env.ENCRYPTION_KEY);
    const state = `${telegramId}.${signature}`;

    const params = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: `${env.APP_URL}/oauth/google/callback`,
      response_type: "code",
      scope: SCOPES,
      access_type: "offline",
      prompt: "consent",
      state,
    });

    const oauthUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params}`;

    const kb = new InlineKeyboard().url("Connect Google Calendar", oauthUrl);
    await ctx.reply(
      "Connect your Google Calendar to:\n" +
        "- Block booking slots when you have events\n" +
        "- Add bookings to your Google Calendar\n" +
        "- Create Google Meet links automatically",
      { reply_markup: kb }
    );
  }
}

export async function handleCalendarCallback(
  ctx: Context,
  env: Env,
  data: string
): Promise<void> {
  if (data === "calendar:disconnect") {
    const user = await getUserByTelegramId(env.DB, ctx.from!.id);
    if (!user) {
      await ctx.answerCallbackQuery("User not found");
      return;
    }

    await updateUser(env.DB, user.id, {
      google_tokens: null,
      google_email: null,
    });

    // Delete KV cache
    try {
      await env.KV.delete(`calendar:busy:${user.id}`);
    } catch {
      // KV delete failure is non-critical
    }

    await ctx.answerCallbackQuery("Google Calendar disconnected");
    await ctx.editMessageText(
      "Google Calendar disconnected.\n\nUse /calendar to reconnect anytime."
    );
  } else {
    await ctx.answerCallbackQuery("Unknown action");
  }
}
