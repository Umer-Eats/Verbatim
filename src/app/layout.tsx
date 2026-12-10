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
      <body>{children}</body>
    </html>
  );
}
