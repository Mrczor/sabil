import { routing, type Locale } from "@/i18n/routing";

/** Locales written right-to-left. Empty for now; Arabic will be added later (SPEC 11). */
const RTL_LOCALES: readonly string[] = ["ar"];

export function isLocale(value: string | null | undefined): value is Locale {
  return (
    typeof value === "string" &&
    (routing.locales as readonly string[]).includes(value)
  );
}

/**
 * Picks the best supported locale from a browser language list
 * (e.g. navigator.languages = ["tr-TR", "en-US"]). Falls back to the default.
 */
export function detectLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const primary = language.toLowerCase().split("-")[0];
    if (isLocale(primary)) return primary;
  }
  return routing.defaultLocale;
}

export function getDirection(locale: string): "ltr" | "rtl" {
  return RTL_LOCALES.includes(locale) ? "rtl" : "ltr";
}
