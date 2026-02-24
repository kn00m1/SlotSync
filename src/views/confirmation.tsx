import type { FC } from "hono/jsx";
import type { User, Booking } from "../db/queries";
import { Layout } from "./layout";
import { formatDateTimeInTimezone } from "../lib/time";

interface ConfirmationPageProps {
  user: User;
  booking: Booking & { event_name: string };
}

export const ConfirmationPage: FC<ConfirmationPageProps> = ({ user, booking }) => {
  const businessName = user.business_name || user.display_name || user.username;
  const timeStr = formatDateTimeInTimezone(booking.start_time, user.timezone);

  return (
    <Layout title="Booking Confirmed">
      <div class="text-center">
        <div class="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg class="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 class="text-2xl font-bold mb-2">Booking Confirmed!</h1>
        <p class="text-gray-500">You're all set.</p>
      </div>

      <div class="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mt-8 space-y-4">
        <div>
          <div class="text-sm text-gray-500">Event</div>
          <div class="font-medium">{booking.event_name}</div>
        </div>
        <div>
          <div class="text-sm text-gray-500">When</div>
          <div class="font-medium">{timeStr}</div>
        </div>
        <div>
          <div class="text-sm text-gray-500">With</div>
          <div class="font-medium">{businessName}</div>
        </div>
        {booking.google_meet_url && (
          <div>
            <div class="text-sm text-gray-500 mb-1">Meeting Link</div>
            <a
              href={booking.google_meet_url}
              class="inline-flex items-center gap-2 bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-4 rounded-lg transition-colors text-sm"
              target="_blank"
              rel="noopener"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              Join Google Meet
            </a>
          </div>
        )}
        {booking.notes && (
          <div>
            <div class="text-sm text-gray-500">Notes</div>
            <div class="text-sm text-gray-700">{booking.notes}</div>
          </div>
        )}
      </div>

      <div class="text-center mt-8">
        <a
          href={`/${user.username}`}
          class="text-sm text-blue-500 hover:text-blue-600 underline"
        >
          Book another time with {businessName}
        </a>
      </div>
    </Layout>
  );
};
