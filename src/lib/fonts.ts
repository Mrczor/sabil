import { Amiri, Inter } from "next/font/google";

// Self-hosted at build time by next/font: no request to Google at runtime.
// latin-ext covers Turkish (ş ğ ı İ) and French (é è ç œ) characters.
export const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

// Wordmark only ("Sabil" next to the logo): a Naskh-inspired serif with
// calligraphic contrast, so the name has character while the UI stays in Inter.
export const amiri = Amiri({
  variable: "--font-amiri",
  weight: "700",
  subsets: ["latin"],
  display: "swap",
});

// Arabic text of the hadith on the About page only. Not preloaded, so other
// pages never download it.
export const amiriArabic = Amiri({
  weight: "400",
  subsets: ["arabic"],
  display: "swap",
  preload: false,
});
