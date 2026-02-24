import { InlineKeyboard } from "grammy";
import { DAY_SHORT } from "../lib/time";

export function daysOfWeekKeyboard(): InlineKeyboard {
  const kb = new InlineKeyboard();
  // Row 1: Mon-Thu
  kb.text("Mon", "avail:day:1")
    .text("Tue", "avail:day:2")
    .text("Wed", "avail:day:3")
    .text("Thu", "avail:day:4")
    .row();
  // Row 2: Fri-Sun
  kb.text("Fri", "avail:day:5")
    .text("Sat", "avail:day:6")
    .text("Sun", "avail:day:0")
    .row();
  kb.text("Done", "avail:done");
  return kb;
}

export function timePresetsKeyboard(day: number): InlineKeyboard {
  const dayName = DAY_SHORT[day];
  return new InlineKeyboard()
    .text("9:00 - 17:00", `avail:set:${day}:09:00:17:00`)
    .row()
    .text("8:00 - 12:00", `avail:set:${day}:08:00:12:00`)
    .row()
    .text("10:00 - 18:00", `avail:set:${day}:10:00:18:00`)
    .row()
    .text("Custom hours", `avail:custom:${day}`)
    .row()
    .text(`Day off (${dayName})`, `avail:off:${day}`)
    .row()
    .text("« Back to days", "avail:back");
}

export function durationKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text("15 min", "et:dur:15")
    .text("30 min", "et:dur:30")
    .row()
    .text("45 min", "et:dur:45")
    .text("60 min", "et:dur:60")
    .row()
    .text("90 min", "et:dur:90")
    .text("120 min", "et:dur:120");
}

export function confirmKeyboard(action: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("Confirm", `${action}:confirm`)
    .text("Cancel", `${action}:cancel`);
}

export function skipKeyboard(action: string): InlineKeyboard {
  return new InlineKeyboard().text("Skip", `${action}:skip`);
}

export function yesNoKeyboard(prefix: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("Yes", `${prefix}:yes`)
    .text("No", `${prefix}:no`);
}

export function settingsMenuKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text("Display Name", "settings:display_name")
    .row()
    .text("Business Name", "settings:business_name")
    .row()
    .text("Timezone", "settings:timezone")
    .row()
    .text("Change Username", "settings:username");
}

export function timezoneKeyboard(): InlineKeyboard {
  const zones = [
    ["US/Eastern", "US Eastern"],
    ["US/Central", "US Central"],
    ["US/Mountain", "US Mountain"],
    ["US/Pacific", "US Pacific"],
    ["Europe/London", "London"],
    ["Europe/Paris", "Paris/Berlin"],
    ["Europe/Moscow", "Moscow"],
    ["Asia/Dubai", "Dubai"],
    ["Asia/Kolkata", "India"],
    ["Asia/Shanghai", "China"],
    ["Asia/Tokyo", "Tokyo"],
    ["Australia/Sydney", "Sydney"],
    ["Pacific/Auckland", "Auckland"],
    ["America/Sao_Paulo", "São Paulo"],
    ["Africa/Lagos", "Lagos"],
    ["UTC", "UTC"],
  ];

  const kb = new InlineKeyboard();
  for (let i = 0; i < zones.length; i += 2) {
    if (i + 1 < zones.length) {
      kb.text(zones[i][1], `settings:tz:${zones[i][0]}`)
        .text(zones[i + 1][1], `settings:tz:${zones[i + 1][0]}`)
        .row();
    } else {
      kb.text(zones[i][1], `settings:tz:${zones[i][0]}`).row();
    }
  }
  return kb;
}

export function bookingActionsKeyboard(bookingId: number): InlineKeyboard {
  return new InlineKeyboard().text("Cancel Booking", `bookings:cancel:${bookingId}`);
}

export function eventTypeListKeyboard(
  eventTypes: { id: number; name: string; active: number }[]
): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const et of eventTypes) {
    const status = et.active ? "" : " (disabled)";
    kb.text(`${et.name}${status}`, `et:view:${et.id}`).row();
  }
  kb.text("+ Create New", "et:create").row();
  return kb;
}
