import type { routing } from "@/i18n/routing";
import type messages from "../messages/fr.json";

// Gives next-intl typed message keys and locales (typos become type errors).
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
  }
}
