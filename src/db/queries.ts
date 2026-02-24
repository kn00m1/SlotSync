// TypeScript interfaces matching D1 schema

export interface User {
  id: number;
  telegram_id: number;
  username: string;
  display_name: string;
  business_name: string;
  timezone: string;
  google_tokens: string | null;
  google_email: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventType {
  id: number;
  user_id: number;
  name: string;
  slug: string;
  duration_minutes: number;
  description: string;
  price: string | null;
  color: string;
  buffer_minutes: number;
  google_meet: number;
  active: number;
  created_at: string;
}

export interface AvailabilityRule {
  id: number;
  user_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
}

export interface Booking {
  id: number;
  event_type_id: number;
  user_id: number;
  customer_name: string;
  customer_email: string;
  start_time: string;
  end_time: string;
  status: "confirmed" | "cancelled";
  google_event_id: string | null;
  google_meet_url: string | null;
  notes: string;
  created_at: string;
}

export interface BotSession {
  telegram_user_id: number;
  state: string;
  updated_at: string;
}

// Query helpers

export async function getUserByTelegramId(
  db: D1Database,
  telegramId: number
): Promise<User | null> {
  return db
    .prepare("SELECT * FROM users WHERE telegram_id = ?")
    .bind(telegramId)
    .first<User>();
}

export async function getUserByUsername(
  db: D1Database,
  username: string
): Promise<User | null> {
  return db
    .prepare("SELECT * FROM users WHERE username = ?")
    .bind(username)
    .first<User>();
}

export async function createUser(
  db: D1Database,
  telegramId: number,
  username: string,
  displayName: string
): Promise<User> {
  const result = await db
    .prepare(
      "INSERT INTO users (telegram_id, username, display_name) VALUES (?, ?, ?) RETURNING *"
    )
    .bind(telegramId, username, displayName)
    .first<User>();
  return result!;
}

export async function updateUser(
  db: D1Database,
  userId: number,
  fields: Partial<Pick<User, "username" | "display_name" | "business_name" | "timezone" | "google_tokens" | "google_email">>
): Promise<void> {
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(fields)) {
    sets.push(`${key} = ?`);
    values.push(value);
  }
  if (sets.length === 0) return;
  sets.push("updated_at = datetime('now')");
  values.push(userId);
  await db
    .prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`)
    .bind(...values)
    .run();
}

export async function getEventTypesByUserId(
  db: D1Database,
  userId: number,
  activeOnly = true
): Promise<EventType[]> {
  const sql = activeOnly
    ? "SELECT * FROM event_types WHERE user_id = ? AND active = 1 ORDER BY created_at"
    : "SELECT * FROM event_types WHERE user_id = ? ORDER BY created_at";
  const result = await db.prepare(sql).bind(userId).all<EventType>();
  return result.results;
}

export async function getEventTypeBySlug(
  db: D1Database,
  userId: number,
  slug: string
): Promise<EventType | null> {
  return db
    .prepare("SELECT * FROM event_types WHERE user_id = ? AND slug = ? AND active = 1")
    .bind(userId, slug)
    .first<EventType>();
}

export async function getEventTypeById(
  db: D1Database,
  id: number
): Promise<EventType | null> {
  return db
    .prepare("SELECT * FROM event_types WHERE id = ?")
    .bind(id)
    .first<EventType>();
}

export async function createEventType(
  db: D1Database,
  data: {
    user_id: number;
    name: string;
    slug: string;
    duration_minutes: number;
    description?: string;
    price?: string;
    color?: string;
    buffer_minutes?: number;
  }
): Promise<EventType> {
  const result = await db
    .prepare(
      `INSERT INTO event_types (user_id, name, slug, duration_minutes, description, price, color, buffer_minutes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`
    )
    .bind(
      data.user_id,
      data.name,
      data.slug,
      data.duration_minutes,
      data.description ?? "",
      data.price ?? null,
      data.color ?? "#3b82f6",
      data.buffer_minutes ?? 0
    )
    .first<EventType>();
  return result!;
}

export async function updateEventType(
  db: D1Database,
  id: number,
  fields: Partial<Pick<EventType, "name" | "slug" | "duration_minutes" | "description" | "price" | "color" | "buffer_minutes" | "google_meet" | "active">>
): Promise<void> {
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(fields)) {
    sets.push(`${key} = ?`);
    values.push(value);
  }
  if (sets.length === 0) return;
  values.push(id);
  await db
    .prepare(`UPDATE event_types SET ${sets.join(", ")} WHERE id = ?`)
    .bind(...values)
    .run();
}

export async function getAvailabilityRules(
  db: D1Database,
  userId: number
): Promise<AvailabilityRule[]> {
  const result = await db
    .prepare(
      "SELECT * FROM availability_rules WHERE user_id = ? ORDER BY day_of_week, start_time"
    )
    .bind(userId)
    .all<AvailabilityRule>();
  return result.results;
}

export async function upsertAvailabilityRule(
  db: D1Database,
  userId: number,
  dayOfWeek: number,
  startTime: string,
  endTime: string
): Promise<void> {
  // Delete existing rules for this day, then insert new one
  await db
    .prepare("DELETE FROM availability_rules WHERE user_id = ? AND day_of_week = ?")
    .bind(userId, dayOfWeek)
    .run();
  await db
    .prepare(
      "INSERT INTO availability_rules (user_id, day_of_week, start_time, end_time) VALUES (?, ?, ?, ?)"
    )
    .bind(userId, dayOfWeek, startTime, endTime)
    .run();
}

export async function deleteAvailabilityRule(
  db: D1Database,
  userId: number,
  dayOfWeek: number
): Promise<void> {
  await db
    .prepare("DELETE FROM availability_rules WHERE user_id = ? AND day_of_week = ?")
    .bind(userId, dayOfWeek)
    .run();
}

export async function getBookingsByUserId(
  db: D1Database,
  userId: number,
  upcoming = true
): Promise<(Booking & { event_name: string })[]> {
  const sql = upcoming
    ? `SELECT b.*, et.name as event_name FROM bookings b
       JOIN event_types et ON b.event_type_id = et.id
       WHERE b.user_id = ? AND b.status = 'confirmed' AND b.start_time > datetime('now')
       ORDER BY b.start_time`
    : `SELECT b.*, et.name as event_name FROM bookings b
       JOIN event_types et ON b.event_type_id = et.id
       WHERE b.user_id = ? ORDER BY b.start_time DESC`;
  const result = await db
    .prepare(sql)
    .bind(userId)
    .all<Booking & { event_name: string }>();
  return result.results;
}

export async function getBookingById(
  db: D1Database,
  id: number
): Promise<(Booking & { event_name: string; owner_username: string }) | null> {
  return db
    .prepare(
      `SELECT b.*, et.name as event_name, u.username as owner_username
       FROM bookings b
       JOIN event_types et ON b.event_type_id = et.id
       JOIN users u ON b.user_id = u.id
       WHERE b.id = ?`
    )
    .bind(id)
    .first<Booking & { event_name: string; owner_username: string }>();
}

export async function getConfirmedBookingsInRange(
  db: D1Database,
  userId: number,
  startUtc: string,
  endUtc: string
): Promise<Booking[]> {
  const result = await db
    .prepare(
      `SELECT * FROM bookings
       WHERE user_id = ? AND status = 'confirmed'
       AND start_time < ? AND end_time > ?
       ORDER BY start_time`
    )
    .bind(userId, endUtc, startUtc)
    .all<Booking>();
  return result.results;
}

export async function atomicCreateBooking(
  db: D1Database,
  data: {
    event_type_id: number;
    user_id: number;
    customer_name: string;
    customer_email: string;
    start_time: string;
    end_time: string;
    notes: string;
  }
): Promise<Booking | null> {
  // Atomic insert with overlap check
  const result = await db
    .prepare(
      `INSERT INTO bookings (event_type_id, user_id, customer_name, customer_email, start_time, end_time, notes)
       SELECT ?, ?, ?, ?, ?, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM bookings
         WHERE user_id = ? AND status = 'confirmed'
         AND start_time < ? AND end_time > ?
       )
       RETURNING *`
    )
    .bind(
      data.event_type_id,
      data.user_id,
      data.customer_name,
      data.customer_email,
      data.start_time,
      data.end_time,
      data.notes,
      data.user_id,
      data.end_time,
      data.start_time
    )
    .first<Booking>();
  return result ?? null;
}

export async function cancelBooking(
  db: D1Database,
  bookingId: number
): Promise<void> {
  await db
    .prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?")
    .bind(bookingId)
    .run();
}

export async function getUsersWithGoogleTokens(
  db: D1Database
): Promise<User[]> {
  const result = await db
    .prepare("SELECT * FROM users WHERE google_tokens IS NOT NULL")
    .all<User>();
  return result.results;
}

export async function updateBookingGoogleEvent(
  db: D1Database,
  bookingId: number,
  googleEventId: string,
  googleMeetUrl?: string
): Promise<void> {
  await db
    .prepare(
      "UPDATE bookings SET google_event_id = ?, google_meet_url = ? WHERE id = ?"
    )
    .bind(googleEventId, googleMeetUrl ?? null, bookingId)
    .run();
}
