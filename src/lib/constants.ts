/** Brand name. Not translated, so it lives in code rather than in messages/*.json. */
export const APP_NAME = "Sabil";

/** localStorage key that remembers the language the user picked by hand. */
export const LOCALE_STORAGE_KEY = "sabil.locale";

/**
 * Public address of the site, without trailing slash. Kept in one env variable so
 * moving to another domain (sabil.app, SPEC 16.1) is a one-line change.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://sabil.miraczor.dev"
).replace(/\/+$/, "");

/** Contact address shown on the About and Privacy pages. */
export const CONTACT_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL || "contact@miraczor.dev";

/** Data controller named in the privacy policy (SPEC 16.5: the project owner for now). */
export const DATA_CONTROLLER = "Miraç Zor";

/** AGPL-3.0: users of the hosted app must be able to get the source code. */
export const SOURCE_URL = "https://github.com/Mrczor/sabil";
