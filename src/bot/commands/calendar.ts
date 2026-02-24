import type { Context } from "grammy";
import { InlineKeyboard } from "grammy";
import type { Env } from "../../index";
import { getUserByTelegramId } from "../../db/queries";

// Phase 2 stub — Google Calendar connection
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
    await ctx.reply(
      "Google Calendar integration is coming soon! 🗓️\n\n" +
        "When available, this will:\n" +
        "• Block booking slots when you have events\n" +
        "• Add bookings to your Google Calendar\n" +
        "• Create Google Meet links automatically"
    );
  }
}
