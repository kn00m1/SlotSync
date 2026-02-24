import type { Context } from "grammy";
import type { Env } from "../../index";
import { SessionManager } from "../session";
import {
  getUserByTelegramId,
  getEventTypesByUserId,
  createEventType,
  updateEventType,
  getEventTypeById,
} from "../../db/queries";
import {
  eventTypeListKeyboard,
  durationKeyboard,
  skipKeyboard,
  confirmKeyboard,
} from "../keyboards";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
}

export async function handleEventType(ctx: Context, env: Env): Promise<void> {
  const user = await getUserByTelegramId(env.DB, ctx.from!.id);
  if (!user) {
    await ctx.reply("Please run /start first to set up your account.");
    return;
  }

  const eventTypes = await getEventTypesByUserId(env.DB, user.id, false);

  if (eventTypes.length === 0) {
    await ctx.reply("You don't have any event types yet.\n\nLet's create your first one!", {
      reply_markup: eventTypeListKeyboard([]),
    });
  } else {
    await ctx.reply("Your event types:", {
      reply_markup: eventTypeListKeyboard(eventTypes),
    });
  }
}

export async function handleEventTypeCallback(
  ctx: Context,
  env: Env,
  data: string
): Promise<void> {
  const user = await getUserByTelegramId(env.DB, ctx.from!.id);
  if (!user) return;

  const parts = data.split(":");
  const session = new SessionManager(env.DB);

  if (parts[1] === "create") {
    await session.save(ctx.from!.id, {
      command: "eventtype",
      step: "awaiting_name",
      data: {},
    });
    await ctx.editMessageText("Let's create a new event type.\n\nWhat's the name? (e.g. \"30-min Consultation\")");
    return;
  }

  if (parts[1] === "view") {
    const et = await getEventTypeById(env.DB, parseInt(parts[2]));
    if (!et) return;

    const status = et.active ? "Active" : "Disabled";
    const meetStatus = et.google_meet ? "ON" : "OFF";
    const text =
      `*${et.name}*\n\n` +
      `Duration: ${et.duration_minutes} min\n` +
      `Buffer: ${et.buffer_minutes} min\n` +
      (et.description ? `Description: ${et.description}\n` : "") +
      (et.price ? `Price: ${et.price}\n` : "") +
      `Google Meet: ${meetStatus}\n` +
      `Status: ${status}\n` +
      `Slug: ${et.slug}`;

    const kb = new (await import("grammy")).InlineKeyboard();
    if (et.active) {
      kb.text("Disable", `et:toggle:${et.id}:0`).row();
    } else {
      kb.text("Enable", `et:toggle:${et.id}:1`).row();
    }
    kb.text("« Back to list", "et:list");

    await ctx.editMessageText(text, { reply_markup: kb });
    return;
  }

  if (parts[1] === "toggle") {
    const id = parseInt(parts[2]);
    const active = parseInt(parts[3]);
    await updateEventType(env.DB, id, { active });
    const et = await getEventTypeById(env.DB, id);
    if (!et) return;
    await ctx.answerCallbackQuery(`${et.name} ${active ? "enabled" : "disabled"}`);

    // Refresh list
    const eventTypes = await getEventTypesByUserId(env.DB, user.id, false);
    await ctx.editMessageText("Your event types:", {
      reply_markup: eventTypeListKeyboard(eventTypes),
    });
    return;
  }

  if (parts[1] === "list") {
    const eventTypes = await getEventTypesByUserId(env.DB, user.id, false);
    await ctx.editMessageText("Your event types:", {
      reply_markup: eventTypeListKeyboard(eventTypes),
    });
    return;
  }

  if (parts[1] === "dur") {
    const duration = parseInt(parts[2]);
    const sessionData = await session.load(ctx.from!.id);
    sessionData.data = { ...(sessionData.data || {}), duration };
    sessionData.step = "awaiting_description";
    await session.save(ctx.from!.id, sessionData);

    await ctx.editMessageText(
      `Duration: ${duration} minutes ✅\n\nAdd a description? (or tap Skip)`,
      { reply_markup: skipKeyboard("et:desc") }
    );
    return;
  }

  if (parts[1] === "desc" && parts[2] === "skip") {
    const sessionData = await session.load(ctx.from!.id);
    sessionData.step = "awaiting_price";
    sessionData.data = { ...(sessionData.data || {}), description: "" };
    await session.save(ctx.from!.id, sessionData);

    await ctx.editMessageText("Add a price? (e.g. \"$50\") Or tap Skip:", {
      reply_markup: skipKeyboard("et:price"),
    });
    return;
  }

  if (parts[1] === "price" && parts[2] === "skip") {
    const sessionData = await session.load(ctx.from!.id);
    sessionData.data = { ...(sessionData.data || {}), price: null };

    // Show confirmation
    const d = sessionData.data as Record<string, unknown>;
    const summary =
      `Create this event type?\n\n` +
      `Name: ${d.name}\n` +
      `Duration: ${d.duration} min\n` +
      (d.description ? `Description: ${d.description}\n` : "") +
      (d.price ? `Price: ${d.price}\n` : "");

    sessionData.step = "confirming";
    await session.save(ctx.from!.id, sessionData);

    await ctx.editMessageText(summary, { reply_markup: confirmKeyboard("et:final") });
    return;
  }

  if (parts[1] === "final") {
    if (parts[2] === "confirm") {
      const sessionData = await session.load(ctx.from!.id);
      const d = sessionData.data as Record<string, unknown>;

      const et = await createEventType(env.DB, {
        user_id: user.id,
        name: d.name as string,
        slug: slugify(d.name as string),
        duration_minutes: d.duration as number,
        description: (d.description as string) || "",
        price: (d.price as string) || undefined,
      });

      await session.clear(ctx.from!.id);
      await ctx.editMessageText(
        `Event type created! ✅\n\n` +
          `${et.name} (${et.duration_minutes} min)\n` +
          `Booking URL: ${env.APP_URL}/${user.username}/${et.slug}`
      );
    } else {
      await session.clear(ctx.from!.id);
      await ctx.editMessageText("Event type creation cancelled.");
    }
    return;
  }
}

export async function handleEventTypeText(
  ctx: Context,
  env: Env,
  session: SessionManager,
  sessionData: { step?: string; data?: Record<string, unknown> }
): Promise<boolean> {
  const text = ctx.message?.text?.trim();
  if (!text) return true;

  if (sessionData.step === "awaiting_name") {
    if (text.length > 100) {
      await ctx.reply("Name is too long (max 100 characters). Try again:");
      return true;
    }
    sessionData.data = { ...(sessionData.data || {}), name: text };
    sessionData.step = "awaiting_duration";
    await session.save(ctx.from!.id, sessionData);

    await ctx.reply(`Name: ${text} ✅\n\nChoose a duration:`, {
      reply_markup: durationKeyboard(),
    });
    return true;
  }

  if (sessionData.step === "awaiting_description") {
    sessionData.data = { ...(sessionData.data || {}), description: text };
    sessionData.step = "awaiting_price";
    await session.save(ctx.from!.id, sessionData);

    await ctx.reply("Add a price? (e.g. \"$50\") Or tap Skip:", {
      reply_markup: skipKeyboard("et:price"),
    });
    return true;
  }

  if (sessionData.step === "awaiting_price") {
    sessionData.data = { ...(sessionData.data || {}), price: text };

    const d = sessionData.data as Record<string, unknown>;
    const summary =
      `Create this event type?\n\n` +
      `Name: ${d.name}\n` +
      `Duration: ${d.duration} min\n` +
      (d.description ? `Description: ${d.description}\n` : "") +
      (d.price ? `Price: ${d.price}\n` : "");

    sessionData.step = "confirming";
    await session.save(ctx.from!.id, sessionData);

    await ctx.reply(summary, { reply_markup: confirmKeyboard("et:final") });
    return true;
  }

  return false;
}
