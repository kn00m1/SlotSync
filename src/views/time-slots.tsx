import type { FC } from "hono/jsx";
import type { User, EventType } from "../db/queries";
import type { TimeSlot } from "../services/availability";
import { Layout } from "./layout";

interface TimeSlotsPageProps {
  user: User;
  eventType: EventType;
  dates: string[];
  selectedDate: string | null;
  slots: TimeSlot[];
  selectedTime: string | null;
  timezone: string;
}

export const TimeSlotsPage: FC<TimeSlotsPageProps> = ({
  user,
  eventType,
  dates,
  selectedDate,
  slots,
  selectedTime,
  timezone,
}) => {
  const businessName = user.business_name || user.display_name || user.username;

  return (
    <Layout title={`${eventType.name} — ${businessName}`}>
      {/* Back link */}
      <a
        href={`/${user.username}`}
        class="inline-flex items-center text-sm text-gray-500 hover:text-gray-700 mb-6"
      >
        <svg class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
        {businessName}
      </a>

      {/* Event type header */}
      <div class="mb-6">
        <div class="flex items-center gap-3 mb-2">
          <div class="w-3 h-3 rounded-full" style={`background-color: ${eventType.color}`} />
          <h1 class="text-xl font-bold">{eventType.name}</h1>
        </div>
        <div class="text-sm text-gray-500 flex items-center gap-3">
          <span>{eventType.duration_minutes} min</span>
          {eventType.price && (
            <>
              <span class="text-gray-300">·</span>
              <span>{eventType.price}</span>
            </>
          )}
        </div>
        {eventType.description && (
          <p class="text-sm text-gray-600 mt-2">{eventType.description}</p>
        )}
      </div>

      {/* Date grid */}
      <div class="mb-6">
        <h2 class="text-sm font-medium text-gray-700 mb-3">Select a date</h2>
        <div class="grid grid-cols-7 gap-1.5">
          {dates.map((date) => {
            const d = new Date(date + "T12:00:00Z");
            const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
            const dayNum = d.getUTCDate();
            const isSelected = date === selectedDate;
            const isToday = date === dates[0]; // First date is today

            return (
              <a
                href={`/${user.username}/${eventType.slug}?date=${date}`}
                class={`flex flex-col items-center py-2 px-1 rounded-lg text-sm transition-colors ${
                  isSelected
                    ? "bg-blue-500 text-white"
                    : "bg-white border border-gray-200 hover:border-blue-300 hover:bg-blue-50"
                }`}
              >
                <span class={`text-xs ${isSelected ? "text-blue-100" : "text-gray-400"}`}>
                  {dayName}
                </span>
                <span class={`font-semibold ${isToday && !isSelected ? "text-blue-500" : ""}`}>
                  {dayNum}
                </span>
              </a>
            );
          })}
        </div>
      </div>

      {/* Time slots */}
      {selectedDate && (
        <div class="mb-6">
          <h2 class="text-sm font-medium text-gray-700 mb-3">
            Available times ({timezone})
          </h2>
          {slots.length === 0 ? (
            <p class="text-sm text-gray-500 bg-white rounded-lg border border-gray-200 p-4">
              No available times on this date.
            </p>
          ) : (
            <div class="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {slots.map((slot) => {
                const isSelected = slot.startLocal === selectedTime;
                return (
                  <a
                    href={`/${user.username}/${eventType.slug}?date=${selectedDate}&time=${slot.startLocal}`}
                    class={`text-center py-2.5 px-2 rounded-lg text-sm font-medium transition-colors ${
                      isSelected
                        ? "bg-blue-500 text-white"
                        : "bg-white border border-gray-200 hover:border-blue-300 hover:bg-blue-50"
                    }`}
                  >
                    {formatSlotTime(slot.startLocal)}
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Booking form */}
      {selectedDate && selectedTime && (
        <div class="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 class="text-lg font-semibold mb-4">Book this time</h2>
          <p class="text-sm text-gray-500 mb-4">
            {formatDisplayDate(selectedDate)} at {formatSlotTime(selectedTime)} · {eventType.duration_minutes} min
          </p>
          <form action="/api/book" method="post" class="space-y-4">
            <input type="hidden" name="event_type_id" value={String(eventType.id)} />
            <input type="hidden" name="date" value={selectedDate} />
            <input type="hidden" name="time" value={selectedTime} />
            <input type="hidden" name="timezone" value={timezone} />
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1" for="name">
                Your name
              </label>
              <input
                type="text"
                id="name"
                name="name"
                required
                class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Jane Smith"
              />
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1" for="email">
                Email address
              </label>
              <input
                type="email"
                id="email"
                name="email"
                required
                class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="jane@example.com"
              />
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1" for="notes">
                Notes (optional)
              </label>
              <textarea
                id="notes"
                name="notes"
                rows={3}
                class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                placeholder="Anything you'd like to share ahead of time..."
              />
            </div>
            <button
              type="submit"
              class="w-full bg-blue-500 hover:bg-blue-600 text-white font-medium py-2.5 px-4 rounded-lg transition-colors text-sm"
            >
              Confirm Booking
            </button>
          </form>
        </div>
      )}
    </Layout>
  );
};

function formatSlotTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

function formatDisplayDate(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00Z");
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}
