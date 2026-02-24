import { Hono } from "hono";
import type { Env } from "../index";

// Phase 2 stub — Google OAuth callback
const app = new Hono<{ Bindings: Env }>();

app.get("/oauth/google/callback", async (c) => {
  return c.html(
    `<html><body style="font-family:sans-serif;text-align:center;padding:40px">
      <h2>Google Calendar integration coming soon!</h2>
      <p>You can close this window.</p>
    </body></html>`
  );
});

export default app;
