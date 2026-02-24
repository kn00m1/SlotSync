import type { User, EventType, Booking } from "../db/queries";
import { formatDateTimeInTimezone } from "../lib/time";

/**
 * Send a Telegram notification to the business owner about a new booking.
 * Uses raw fetch to Telegram Bot API (lightweight, no grammY dependency).
 */
export async function notifyNewBooking(
  botToken: string,
  user: User,
  eventType: EventType,
  booking: Booking
): Promise<void> {
  const timeStr = formatDateTimeInTimezone(booking.start_time, user.timezone);

  const text =
    `📅 *New Booking!*\n\n` +
    `*${escapeMarkdown(eventType.name)}*\n` +
    `🕐 ${escapeMarkdown(timeStr)}\n` +
    `👤 ${escapeMarkdown(booking.customer_name)}\n` +
    `📧 ${escapeMarkdown(booking.customer_email)}` +
    (booking.notes ? `\n📝 ${escapeMarkdown(booking.notes)}` : "");

  await sendTelegramMessage(botToken, user.telegram_id, text);
}

export async function notifyCancellation(
  botToken: string,
  user: User,
  eventType: EventType,
  booking: Booking
): Promise<void> {
  const timeStr = formatDateTimeInTimezone(booking.start_time, user.timezone);

  const text =
    `❌ *Booking Cancelled*\n\n` +
    `*${escapeMarkdown(eventType.name)}*\n` +
    `🕐 ${escapeMarkdown(timeStr)}\n` +
    `👤 ${escapeMarkdown(booking.customer_name)}`;

  await sendTelegramMessage(botToken, user.telegram_id, text);
}

async function sendTelegramMessage(
  botToken: string,
  chatId: number,
  text: string
): Promise<void> {
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "MarkdownV2",
    }),
  });
}

function escapeMarkdown(text: string): string {
  return text.replace(/[_*[\]()~`>#+\-=|{}.!\\]/g, "\\$&");
}
