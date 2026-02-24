import type { Context } from "grammy";
import type { Env } from "../../index";
import { SessionManager } from "../session";
import { getUserByTelegramId, updateUser, getUserByUsername } from "../../db/queries";
import { settingsMenuKeyboard, timezoneKeyboard } from "../keyboards";

export async function handleSettings(ctx: Context, env: Env): Promise<void> {
  const user = await getUserByTelegramId(env.DB, ctx.from!.id);
  if (!user) {
    await ctx.reply("Please run /start first to set up your account.");
    return;
  }

  const text =
    `Settings\n\n` +
    `Display Name: ${user.display_name || "(not set)"}\n` +
    `Business Name: ${user.business_name || "(not set)"}\n` +
    `Timezone: ${user.timezone}\n` +
    `Username: ${user.username}`;

  await ctx.reply(text, { reply_markup: settingsMenuKeyboard() });
}

export async function handleSettingsCallback(
  ctx: Context,
  env: Env,
  data: string
): Promise<void> {
  const user = await getUserByTelegramId(env.DB, ctx.from!.id);
  if (!user) return;

  const parts = data.split(":");
  const session = new SessionManager(env.DB);

  if (parts[1] === "display_name") {
    await session.save(ctx.from!.id, {
      command: "settings",
      step: "awaiting_display_name",
    });
    await ctx.editMessageText(
      `Current display name: ${user.display_name || "(not set)"}\n\nSend your new display name:`
    );
    return;
  }

  if (parts[1] === "business_name") {
    await session.save(ctx.from!.id, {
      command: "settings",
      step: "awaiting_business_name",
    });
    await ctx.editMessageText(
      `Current business name: ${user.business_name || "(not set)"}\n\nSend your new business name:`
    );
    return;
  }

  if (parts[1] === "timezone") {
    await ctx.editMessageText("Select your timezone:", {
      reply_markup: timezoneKeyboard(),
    });
    return;
  }

  if (parts[1] === "tz") {
    const tz = parts.slice(2).join(":");
    await updateUser(env.DB, user.id, { timezone: tz });
    await ctx.editMessageText(`Timezone updated to ${tz} ✅`);
    return;
  }

  if (parts[1] === "username") {
    await session.save(ctx.from!.id, {
      command: "settings",
      step: "awaiting_username",
    });
    await ctx.editMessageText(
      `Current username: ${user.username}\n\nSend your new username (letters, numbers, hyphens only):`
    );
    return;
  }
}

export async function handleSettingsText(
  ctx: Context,
  env: Env,
  session: SessionManager,
  sessionData: { step?: string; data?: Record<string, unknown> }
): Promise<boolean> {
  const text = ctx.message?.text?.trim();
  if (!text) return true;

  const user = await getUserByTelegramId(env.DB, ctx.from!.id);
  if (!user) return true;

  if (sessionData.step === "awaiting_display_name") {
    if (text.length > 100) {
      await ctx.reply("Name is too long (max 100 characters). Try again:");
      return true;
    }
    await updateUser(env.DB, user.id, { display_name: text });
    await session.clear(ctx.from!.id);
    await ctx.reply(`Display name updated to "${text}" ✅`);
    return true;
  }

  if (sessionData.step === "awaiting_business_name") {
    if (text.length > 100) {
      await ctx.reply("Name is too long (max 100 characters). Try again:");
      return true;
    }
    await updateUser(env.DB, user.id, { business_name: text });
    await session.clear(ctx.from!.id);
    await ctx.reply(`Business name updated to "${text}" ✅`);
    return true;
  }

  if (sessionData.step === "awaiting_username") {
    const username = text.toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(username)) {
      await ctx.reply(
        "Username must be 3-30 characters, start and end with a letter or number, and contain only letters, numbers, and hyphens.\n\nTry again:"
      );
      return true;
    }
    const existing = await getUserByUsername(env.DB, username);
    if (existing && existing.id !== user.id) {
      await ctx.reply("That username is already taken. Try another one:");
      return true;
    }
    await updateUser(env.DB, user.id, { username });
    await session.clear(ctx.from!.id);
    await ctx.reply(
      `Username updated to "${username}" ✅\n\nNew booking URL: ${env.APP_URL}/${username}`
    );
    return true;
  }

  return false;
}
