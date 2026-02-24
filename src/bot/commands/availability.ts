import type { Context } from "grammy";
import type { Env } from "../../index";
import { SessionManager } from "../session";
import {
  getUserByTelegramId,
  getAvailabilityRules,
  upsertAvailabilityRule,
  deleteAvailabilityRule,
} from "../../db/queries";
import { daysOfWeekKeyboard, timePresetsKeyboard } from "../keyboards";
import { DAY_NAMES } from "../../lib/time";

export async function handleAvailability(ctx: Context, env: Env): Promise<void> {
  const user = await getUserByTelegramId(env.DB, ctx.from!.id);
  if (!user) {
    await ctx.reply("Please run /start first to set up your account.");
    return;
  }

  const rules = await getAvailabilityRules(env.DB, user.id);
  const scheduleText = formatSchedule(rules, user.timezone);

  await ctx.reply(
    `Your weekly schedule (${user.timezone}):\n\n${scheduleText}\n\nTap a day to set hours:`,
    { reply_markup: daysOfWeekKeyboard() }
  );
}

export async function handleAvailabilityCallback(
  ctx: Context,
  env: Env,
  data: string
): Promise<void> {
  const user = await getUserByTelegramId(env.DB, ctx.from!.id);
  if (!user) return;

  const parts = data.split(":");

  if (parts[1] === "day") {
    // Show time presets for this day
    const day = parseInt(parts[2]);
    await ctx.editMessageText(`Set hours for ${DAY_NAMES[day]}:`, {
      reply_markup: timePresetsKeyboard(day),
    });
    return;
  }

  if (parts[1] === "set") {
    // Set a preset: avail:set:DAY:START:END
    const day = parseInt(parts[2]);
    const startTime = `${parts[3]}:${parts[4]}`;
    const endTime = `${parts[5]}:${parts[6]}`;
    await upsertAvailabilityRule(env.DB, user.id, day, startTime, endTime);

    const rules = await getAvailabilityRules(env.DB, user.id);
    const scheduleText = formatSchedule(rules, user.timezone);
    await ctx.editMessageText(
      `✅ ${DAY_NAMES[day]} set to ${startTime} - ${endTime}\n\nYour schedule:\n${scheduleText}\n\nTap a day to change:`,
      { reply_markup: daysOfWeekKeyboard() }
    );
    return;
  }

  if (parts[1] === "off") {
    // Day off
    const day = parseInt(parts[2]);
    await deleteAvailabilityRule(env.DB, user.id, day);

    const rules = await getAvailabilityRules(env.DB, user.id);
    const scheduleText = formatSchedule(rules, user.timezone);
    await ctx.editMessageText(
      `✅ ${DAY_NAMES[day]} set as day off\n\nYour schedule:\n${scheduleText}\n\nTap a day to change:`,
      { reply_markup: daysOfWeekKeyboard() }
    );
    return;
  }

  if (parts[1] === "custom") {
    // Ask for custom hours via text input
    const day = parseInt(parts[2]);
    const session = new SessionManager(env.DB);
    await session.save(ctx.from!.id, {
      command: "availability",
      step: "awaiting_custom_time",
      data: { day },
    });
    await ctx.editMessageText(
      `Enter custom hours for ${DAY_NAMES[day]}.\n\nFormat: START-END (e.g. 08:30-16:00)`
    );
    return;
  }

  if (parts[1] === "back") {
    const rules = await getAvailabilityRules(env.DB, user.id);
    const scheduleText = formatSchedule(rules, user.timezone);
    await ctx.editMessageText(
      `Your schedule (${user.timezone}):\n\n${scheduleText}\n\nTap a day to set hours:`,
      { reply_markup: daysOfWeekKeyboard() }
    );
    return;
  }

  if (parts[1] === "done") {
    const rules = await getAvailabilityRules(env.DB, user.id);
    const scheduleText = formatSchedule(rules, user.timezone);
    await ctx.editMessageText(`Your availability is set! ✅\n\n${scheduleText}`);
    return;
  }
}

export async function handleAvailabilityText(
  ctx: Context,
  env: Env,
  session: SessionManager,
  sessionData: { step?: string; data?: Record<string, unknown> }
): Promise<boolean> {
  if (sessionData.step !== "awaiting_custom_time") return false;

  const user = await getUserByTelegramId(env.DB, ctx.from!.id);
  if (!user) return true;

  const text = ctx.message?.text?.trim();
  if (!text) return true;

  const match = text.match(/^(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$/);
  if (!match) {
    await ctx.reply("Invalid format. Please use HH:MM-HH:MM (e.g. 08:30-16:00):");
    return true;
  }

  const [, startTime, endTime] = match;
  if (startTime >= endTime) {
    await ctx.reply("Start time must be before end time. Try again:");
    return true;
  }

  const day = sessionData.data?.day as number;
  await upsertAvailabilityRule(env.DB, user.id, day, startTime, endTime);
  await session.clear(ctx.from!.id);

  const rules = await getAvailabilityRules(env.DB, user.id);
  const scheduleText = formatSchedule(rules, user.timezone);

  await ctx.reply(
    `✅ ${DAY_NAMES[day]} set to ${startTime} - ${endTime}\n\n${scheduleText}\n\nUse /availability to make more changes.`
  );
  return true;
}

function formatSchedule(rules: { day_of_week: number; start_time: string; end_time: string }[], timezone: string): string {
  const lines: string[] = [];
  for (let d = 1; d <= 6; d++) {
    // Mon=1 through Sat=6
    appendDay(lines, rules, d);
  }
  appendDay(lines, rules, 0); // Sunday

  return lines.join("\n");
}

function appendDay(
  lines: string[],
  rules: { day_of_week: number; start_time: string; end_time: string }[],
  day: number
): void {
  const dayRules = rules.filter((r) => r.day_of_week === day);
  if (dayRules.length === 0) {
    lines.push(`${DAY_NAMES[day]}: Day off`);
  } else {
    const times = dayRules.map((r) => `${r.start_time} - ${r.end_time}`).join(", ");
    lines.push(`${DAY_NAMES[day]}: ${times}`);
  }
}
