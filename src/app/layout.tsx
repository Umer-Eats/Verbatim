import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Verbatim — A daily game of famous words",
  description:
    "One quote. Five chances. Find the words that made history. A new daily word game.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{document.documentElement.dataset.theme=localStorage.getItem('verbatim-theme')||'light'}catch{}`,
          }}
        />
      </head>
      {/* Grammarly can inject body attributes before hydration. This only
          suppresses differences on this element; children remain checked. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
