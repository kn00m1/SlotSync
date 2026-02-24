import { Hono } from "hono";
import { telegramWebhook } from "./bot/index";
import bookingRoutes from "./routes/booking";
import apiRoutes from "./routes/api";
import oauthRoutes from "./routes/oauth";

export interface Env {
  DB: D1Database;
  KV: KVNamespace;
  BOT_TOKEN: string;
  BOT_WEBHOOK_SECRET: string;
  ENCRYPTION_KEY: string;
  APP_URL: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
}

const app = new Hono<{ Bindings: Env }>();

// Telegram webhook
app.post("/webhook/telegram", telegramWebhook);

// OAuth routes (Phase 2)
app.route("/", oauthRoutes);

// API routes
app.route("/", apiRoutes);

// Booking pages (SSR) — must be last (catches /:username)
app.route("/", bookingRoutes);

// Cron handler (Phase 2: sync Google Calendar free/busy → KV)
async function scheduled(
  _event: ScheduledEvent,
  env: Env,
  _ctx: ExecutionContext
): Promise<void> {
  // Phase 2: iterate users with google_tokens, sync free/busy to KV
}

export default {
  fetch: app.fetch,
  scheduled,
};
