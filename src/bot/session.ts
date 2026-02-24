// D1-backed session manager for multi-step Telegram bot flows

export interface SessionData {
  step?: string;
  command?: string;
  data?: Record<string, unknown>;
}

export class SessionManager {
  constructor(private db: D1Database) {}

  async load(telegramUserId: number): Promise<SessionData> {
    const row = await this.db
      .prepare("SELECT state FROM bot_sessions WHERE telegram_user_id = ?")
      .bind(telegramUserId)
      .first<{ state: string }>();
    if (!row) return {};
    try {
      return JSON.parse(row.state);
    } catch {
      return {};
    }
  }

  async save(telegramUserId: number, state: SessionData): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO bot_sessions (telegram_user_id, state, updated_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(telegram_user_id)
         DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at`
      )
      .bind(telegramUserId, JSON.stringify(state))
      .run();
  }

  async clear(telegramUserId: number): Promise<void> {
    await this.save(telegramUserId, {});
  }
}
