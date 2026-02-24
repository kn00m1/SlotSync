import type { Context } from "grammy";
import type { Env } from "../../index";
import { getUserByTelegramId } from "../../db/queries";

export async function handleLink(ctx: Context, env: Env): Promise<void> {
  const user = await getUserByTelegramId(env.DB, ctx.from!.id);
  if (!user) {
    await ctx.reply("Please run /start first to set up your account.");
    return;
  }

  const url = `${env.APP_URL}/${user.username}`;
  const businessName = user.business_name || user.display_name || user.username;

  await ctx.reply(
    `Your booking page:\n${url}\n\n` +
      `Share this message:\n\n` +
      `Book a time with ${businessName}: ${url}`
  );
}
