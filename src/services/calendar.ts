import { encrypt, decrypt } from "../lib/crypto";
import type { BusyPeriod } from "./availability";
import type { User } from "../db/queries";
import { updateUser } from "../db/queries";

interface GoogleTokens {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

export class GoogleCalendarService {
  private tokens: GoogleTokens;
  private user: User;
  private db: D1Database;
  private encryptionKey: string;
  private clientId: string;
  private clientSecret: string;

  private constructor(
    tokens: GoogleTokens,
    user: User,
    env: {
      DB: D1Database;
      ENCRYPTION_KEY: string;
      GOOGLE_CLIENT_ID: string;
      GOOGLE_CLIENT_SECRET: string;
    }
  ) {
    this.tokens = tokens;
    this.user = user;
    this.db = env.DB;
    this.encryptionKey = env.ENCRYPTION_KEY;
    this.clientId = env.GOOGLE_CLIENT_ID;
    this.clientSecret = env.GOOGLE_CLIENT_SECRET;
  }

  static async fromUser(
    user: User,
    env: {
      DB: D1Database;
      ENCRYPTION_KEY: string;
      GOOGLE_CLIENT_ID: string;
      GOOGLE_CLIENT_SECRET: string;
    }
  ): Promise<GoogleCalendarService> {
    if (!user.google_tokens) throw new Error("User has no Google tokens");
    const decrypted = await decrypt(user.google_tokens, env.ENCRYPTION_KEY);
    const tokens: GoogleTokens = JSON.parse(decrypted);
    return new GoogleCalendarService(tokens, user, env);
  }

  private async ensureValidToken(): Promise<string> {
    if (Date.now() < this.tokens.expires_at - 60_000) {
      return this.tokens.access_token;
    }
    await this.refreshTokens();
    return this.tokens.access_token;
  }

  async refreshTokens(): Promise<void> {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: this.tokens.refresh_token,
        grant_type: "refresh_token",
      }),
    });

    if (!res.ok) throw new Error(`Token refresh failed: ${res.status}`);

    const data = (await res.json()) as {
      access_token: string;
      expires_in: number;
    };
    this.tokens.access_token = data.access_token;
    this.tokens.expires_at = Date.now() + data.expires_in * 1000;

    const encrypted = await encrypt(
      JSON.stringify(this.tokens),
      this.encryptionKey
    );
    await updateUser(this.db, this.user.id, { google_tokens: encrypted });
  }

  async getFreeBusy(timeMin: string, timeMax: string): Promise<BusyPeriod[]> {
    const accessToken = await this.ensureValidToken();
    const res = await fetch(
      "https://www.googleapis.com/calendar/v3/freeBusy",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          timeMin,
          timeMax,
          items: [{ id: "primary" }],
        }),
      }
    );

    if (!res.ok) throw new Error(`FreeBusy API failed: ${res.status}`);

    const data = (await res.json()) as {
      calendars: {
        primary: { busy: { start: string; end: string }[] };
      };
    };
    return (data.calendars?.primary?.busy ?? []).map((b) => ({
      start: b.start,
      end: b.end,
    }));
  }

  async createEvent(details: {
    summary: string;
    description?: string;
    startTime: string;
    endTime: string;
    attendeeEmail?: string;
    googleMeet?: boolean;
  }): Promise<{ eventId: string; meetUrl?: string }> {
    const accessToken = await this.ensureValidToken();

    const event: Record<string, unknown> = {
      summary: details.summary,
      description: details.description,
      start: { dateTime: details.startTime },
      end: { dateTime: details.endTime },
    };

    if (details.attendeeEmail) {
      event.attendees = [{ email: details.attendeeEmail }];
    }

    if (details.googleMeet) {
      event.conferenceData = {
        createRequest: { requestId: crypto.randomUUID() },
      };
    }

    const params = details.googleMeet ? "?conferenceDataVersion=1" : "";
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events${params}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(event),
      }
    );

    if (!res.ok) throw new Error(`Calendar events.insert failed: ${res.status}`);

    const created = (await res.json()) as {
      id: string;
      hangoutLink?: string;
    };
    return {
      eventId: created.id,
      meetUrl: created.hangoutLink,
    };
  }

  async getUserEmail(): Promise<string> {
    const accessToken = await this.ensureValidToken();
    const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) throw new Error(`UserInfo API failed: ${res.status}`);
    const data = (await res.json()) as { email: string };
    return data.email;
  }
}
