import { Hono } from "hono";
import { telegramWebhook } from "./bot/index";
import bookingRoutes from "./routes/booking";
import apiRoutes from "./routes/api";
import oauthRoutes from "./routes/oauth";
import { getUsersWithGoogleTokens } from "./db/queries";
import { GoogleCalendarService } from "./services/calendar";

export interface Env {
  DB: D1Database;
  KV: KVNamespace;
  BOT_TOKEN: string;
  BOT_WEBHOOK_SECRET: string;
  ENCRYPTION_KEY: string;
  APP_URL: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
}

const app = new Hono<{ Bindings: Env }>();

// Telegram webhook
app.post("/webhook/telegram", telegramWebhook);

// OAuth routes
app.route("/", oauthRoutes);

// API routes
app.route("/", apiRoutes);

// Booking pages (SSR) — must be last (catches /:username)
app.route("/", bookingRoutes);

// Cron handler: sync Google Calendar free/busy → KV
async function scheduled(
  _event: ScheduledEvent,
  env: Env,
  _ctx: ExecutionContext
): Promise<void> {
  const users = await getUsersWithGoogleTokens(env.DB);

  for (const user of users) {
    try {
      const service = await GoogleCalendarService.fromUser(user, env);
      const now = new Date();
      const timeMin = now.toISOString();
      const timeMax = new Date(
        now.getTime() + 14 * 24 * 60 * 60 * 1000
      ).toISOString();
      const busyPeriods = await service.getFreeBusy(timeMin, timeMax);
      await env.KV.put(
        `calendar:busy:${user.id}`,
        JSON.stringify(busyPeriods),
        { expirationTtl: 1200 }
      );
    } catch {
      // One user failing shouldn't block others
    }
  }
}

export default {
  fetch: app.fetch,
  scheduled,
};
