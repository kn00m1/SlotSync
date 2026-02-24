-- Users (business owners)
CREATE TABLE users (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    telegram_id     INTEGER NOT NULL UNIQUE,
    username        TEXT NOT NULL UNIQUE,
    display_name    TEXT NOT NULL DEFAULT '',
    business_name   TEXT NOT NULL DEFAULT '',
    timezone        TEXT NOT NULL DEFAULT 'UTC',
    google_tokens   TEXT,
    google_email    TEXT,
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Event types
CREATE TABLE event_types (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name             TEXT NOT NULL,
    slug             TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 30,
    description      TEXT NOT NULL DEFAULT '',
    price            TEXT,
    color            TEXT NOT NULL DEFAULT '#3b82f6',
    buffer_minutes   INTEGER NOT NULL DEFAULT 0,
    google_meet      INTEGER NOT NULL DEFAULT 1,
    active           INTEGER NOT NULL DEFAULT 1,
    created_at       TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, slug)
);

-- Weekly availability rules
CREATE TABLE availability_rules (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 0 AND 6),
    start_time  TEXT NOT NULL,
    end_time    TEXT NOT NULL,
    CHECK(start_time < end_time)
);
CREATE INDEX idx_avail_user ON availability_rules(user_id);

-- Date-specific overrides (Phase 4)
CREATE TABLE date_overrides (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date       TEXT NOT NULL,
    available  INTEGER NOT NULL DEFAULT 0,
    start_time TEXT,
    end_time   TEXT,
    UNIQUE(user_id, date)
);

-- Bookings
CREATE TABLE bookings (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type_id   INTEGER NOT NULL REFERENCES event_types(id),
    user_id         INTEGER NOT NULL REFERENCES users(id),
    customer_name   TEXT NOT NULL,
    customer_email  TEXT NOT NULL,
    start_time      TEXT NOT NULL,
    end_time        TEXT NOT NULL,
    status          TEXT NOT NULL DEFAULT 'confirmed'
                    CHECK(status IN ('confirmed','cancelled')),
    google_event_id TEXT,
    google_meet_url TEXT,
    notes           TEXT NOT NULL DEFAULT '',
    created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_book_user_time ON bookings(user_id, start_time);
CREATE INDEX idx_book_status ON bookings(user_id, status);

-- Bot session state (multi-step Telegram flows)
CREATE TABLE bot_sessions (
    telegram_user_id INTEGER PRIMARY KEY,
    state            TEXT NOT NULL DEFAULT '{}',
    updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);
