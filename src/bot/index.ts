import { Bot, webhookCallback } from "grammy";
import type { Context as HonoContext } from "hono";
import type { Env } from "../index";
import { SessionManager } from "./session";
import { routeCallback } from "./callbacks";
import { handleStart, handleStartText } from "./commands/start";
import { handleAvailability, handleAvailabilityText } from "./commands/availability";
import { handleEventType, handleEventTypeText } from "./commands/eventtype";
import { handleBookings } from "./commands/bookings";
import { handleLink } from "./commands/link";
import { handleSettings, handleSettingsText } from "./commands/settings";
import { handleCalendar } from "./commands/calendar";

function createBot(env: Env): Bot {
  const bot = new Bot(env.BOT_TOKEN);

  // Commands
  bot.command("start", (ctx) => handleStart(ctx, env));
  bot.command("availability", (ctx) => handleAvailability(ctx, env));
  bot.command("eventtype", (ctx) => handleEventType(ctx, env));
  bot.command("bookings", (ctx) => handleBookings(ctx, env));
  bot.command("link", (ctx) => handleLink(ctx, env));
  bot.command("settings", (ctx) => handleSettings(ctx, env));
  bot.command("calendar", (ctx) => handleCalendar(ctx, env));

  // Callback queries
  bot.on("callback_query:data", async (ctx) => {
    const data = ctx.callbackQuery.data;
    await routeCallback(ctx, env, data);
    // Acknowledge callback to remove loading state
    try {
      await ctx.answerCallbackQuery();
    } catch {
      // Already answered in handler
    }
  });

  // Text messages — route through session-based wizards
  bot.on("message:text", async (ctx) => {
    const session = new SessionManager(env.DB);
    const sessionData = await session.load(ctx.from.id);

    if (!sessionData.command) return; // No active wizard

    let handled = false;

    switch (sessionData.command) {
      case "start":
        handled = await handleStartText(ctx, env, session, sessionData);
        break;
      case "availability":
        handled = await handleAvailabilityText(ctx, env, session, sessionData);
        break;
      case "eventtype":
        handled = await handleEventTypeText(ctx, env, session, sessionData);
        break;
      case "settings":
        handled = await handleSettingsText(ctx, env, session, sessionData);
        break;
    }

    if (!handled) {
      // Clear stale session
      await session.clear(ctx.from.id);
    }
  });

  return bot;
}

export async function telegramWebhook(c: HonoContext<{ Bindings: Env }>): Promise<Response> {
  const env = c.env;

  // Verify secret token
  const secretToken = c.req.header("X-Telegram-Bot-Api-Secret-Token");
  if (secretToken !== env.BOT_WEBHOOK_SECRET) {
    return c.text("Unauthorized", 401);
  }

  const bot = createBot(env);
  const handler = webhookCallback(bot, "cloudflare-mod");
  return handler(c.req.raw);
}
