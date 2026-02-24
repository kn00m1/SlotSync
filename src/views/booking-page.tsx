import type { FC } from "hono/jsx";
import type { User, EventType } from "../db/queries";
import { Layout } from "./layout";

interface BookingPageProps {
  user: User;
  eventTypes: EventType[];
}

export const BookingPage: FC<BookingPageProps> = ({ user, eventTypes }) => {
  const businessName = user.business_name || user.display_name || user.username;

  return (
    <Layout title={businessName}>
      <div class="text-center mb-8">
        <div class="w-16 h-16 bg-blue-500 rounded-full flex items-center justify-center text-white text-2xl font-bold mx-auto mb-4">
          {businessName.charAt(0).toUpperCase()}
        </div>
        <h1 class="text-2xl font-bold">{businessName}</h1>
        {user.display_name && user.business_name && (
          <p class="text-gray-500 mt-1">{user.display_name}</p>
        )}
      </div>

      {eventTypes.length === 0 ? (
        <p class="text-center text-gray-500">No booking options available yet.</p>
      ) : (
        <div class="space-y-4">
          {eventTypes.map((et) => (
            <a
              href={`/${user.username}/${et.slug}`}
              class="block bg-white rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition-shadow p-5"
            >
              <div class="flex items-start gap-4">
                <div
                  class="w-1.5 self-stretch rounded-full flex-shrink-0"
                  style={`background-color: ${et.color}`}
                />
                <div class="flex-1 min-w-0">
                  <h2 class="text-lg font-semibold">{et.name}</h2>
                  <div class="flex items-center gap-3 mt-1 text-sm text-gray-500">
                    <span>{et.duration_minutes} min</span>
                    {et.price && (
                      <>
                        <span class="text-gray-300">·</span>
                        <span>{et.price}</span>
                      </>
                    )}
                  </div>
                  {et.description && (
                    <p class="text-sm text-gray-600 mt-2 line-clamp-2">
                      {et.description}
                    </p>
                  )}
                </div>
                <svg
                  class="w-5 h-5 text-gray-400 flex-shrink-0 mt-1"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </div>
            </a>
          ))}
        </div>
      )}
    </Layout>
  );
};
