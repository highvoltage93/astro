import type { Metadata } from "next";
import { ZoriaShell } from "@/components/zoria-shell";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "ZORIA ASTROPROCESSOR",
  description: "Web astrology workspace for natal charts, interpretations, and forecasting."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uk" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("zoria.theme")==="light"){document.documentElement.classList.remove("dark");document.documentElement.classList.add("light");}}catch(e){}` }} />
      </head>
      <body><ThemeProvider><ZoriaShell>{children}</ZoriaShell></ThemeProvider></body>
    </html>
  );
}
