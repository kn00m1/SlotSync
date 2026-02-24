import type { Context } from "grammy";
import type { Env } from "../index";
import { handleAvailabilityCallback } from "./commands/availability";
import { handleEventTypeCallback } from "./commands/eventtype";
import { handleSettingsCallback } from "./commands/settings";
import { handleBookingsCallback } from "./commands/bookings";
import { handleCalendarCallback } from "./commands/calendar";

export async function routeCallback(
  ctx: Context,
  env: Env,
  data: string
): Promise<void> {
  const prefix = data.split(":")[0];

  switch (prefix) {
    case "avail":
      await handleAvailabilityCallback(ctx, env, data);
      break;
    case "et":
      await handleEventTypeCallback(ctx, env, data);
      break;
    case "settings":
      await handleSettingsCallback(ctx, env, data);
      break;
    case "bookings":
      await handleBookingsCallback(ctx, env, data);
      break;
    case "calendar":
      await handleCalendarCallback(ctx, env, data);
      break;
    default:
      await ctx.answerCallbackQuery("Unknown action");
  }
}
