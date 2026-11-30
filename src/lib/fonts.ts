import { Inter } from "next/font/google";

// Self-hosted at build time by next/font: no request to Google at runtime.
// latin-ext covers Turkish (ş ğ ı İ) and French (é è ç œ) characters.
export const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});
