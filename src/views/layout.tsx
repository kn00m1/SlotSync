import type { FC } from "hono/jsx";

interface LayoutProps {
  title: string;
  children: unknown;
}

export const Layout: FC<LayoutProps> = ({ title, children }) => (
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>{title} — SlotSync</title>
      <link rel="stylesheet" href="/styles.css" />
      <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    </head>
    <body class="bg-gray-50 min-h-screen font-sans text-gray-900 antialiased">
      <main class="max-w-2xl mx-auto px-4 py-8 sm:py-12">{children}</main>
      <footer class="text-center text-sm text-gray-400 py-8">
        Powered by{" "}
        <a
          href="https://github.com/slotsync/slotsync"
          class="text-gray-500 hover:text-gray-700 underline"
          target="_blank"
          rel="noopener"
        >
          SlotSync
        </a>{" "}
        (open source)
      </footer>
    </body>
  </html>
);
