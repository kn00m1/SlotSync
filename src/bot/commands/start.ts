import type { Context } from "grammy";
import type { Env } from "../../index";
import { SessionManager } from "../session";
import { getUserByTelegramId, createUser, getUserByUsername } from "../../db/queries";

const HELP_TEXT =
  "Here's what I can do:\n\n" +
  "/availability — Set your weekly hours\n" +
  "/eventtype — Create & manage event types\n" +
  "/bookings — View upcoming bookings\n" +
  "/link — Get your booking page URL\n" +
  "/settings — Timezone, display name, etc.\n\n" +
  "Set up your availability first, then create an event type to start accepting bookings!";

export async function handleStart(ctx: Context, env: Env): Promise<void> {
  const telegramId = ctx.from!.id;
  const db = env.DB;

  const existing = await getUserByTelegramId(db, telegramId);
  if (existing) {
    await ctx.reply(`Welcome back, ${existing.display_name || existing.username}! 👋\n\n${HELP_TEXT}`);
    return;
  }

  // Start onboarding — ask for username
  const session = new SessionManager(db);
  await session.save(telegramId, {
    command: "start",
    step: "awaiting_username",
  });

  await ctx.reply(
    "Welcome to SlotSync! 🗓️\n\n" +
      "Let's set up your booking page. First, choose a username.\n" +
      "This will be your booking URL: yourdomain.com/username\n\n" +
      "Send me your desired username (letters, numbers, hyphens only):"
  );
}

export async function handleStartText(
  ctx: Context,
  env: Env,
  session: SessionManager,
  sessionData: { step?: string; data?: Record<string, unknown> }
): Promise<boolean> {
  if (sessionData.step !== "awaiting_username") return false;

  const telegramId = ctx.from!.id;
  const text = ctx.message?.text?.trim();
  if (!text) return true;

  // Validate username
  const username = text.toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(username)) {
    await ctx.reply(
      "Username must be 3-30 characters, start and end with a letter or number, and contain only letters, numbers, and hyphens.\n\nTry again:"
    );
    return true;
  }

  // Check uniqueness
  const existing = await getUserByUsername(env.DB, username);
  if (existing) {
    await ctx.reply("That username is already taken. Try another one:");
    return true;
  }

  // Create user
  const displayName = ctx.from!.first_name || username;
  await createUser(env.DB, telegramId, username, displayName);
  await session.clear(telegramId);

  await ctx.reply(
    `Your account is set up! ✅\n\n` +
      `Username: ${username}\n` +
      `Booking URL: ${env.APP_URL}/${username}\n\n` +
      HELP_TEXT
  );

  return true;
}
