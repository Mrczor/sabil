import { z } from "zod";

// Mirrors the Postgres enums in supabase/migrations (SPEC 4 and 5).
export const PLACE_CATEGORIES = [
  "mosque",
  "musalla",
  "restaurant_cafe",
  "shop_mall",
  "university_school",
  "workplace",
  "rest_area",
  "transport_hub",
  "hospital",
  "multifaith_room",
  "other",
] as const;
export const WUDU_TYPES = ["full", "sink_only", "none", "unknown"] as const;
export const WOMEN_TYPES = ["separate", "shared", "none", "unknown"] as const;
export const CAPACITY_TYPES = ["xs", "s", "m", "l", "xl", "unknown"] as const;
export const HOURS_TYPES = ["always", "custom", "unknown"] as const;
export const PLACE_STATUSES = [
  "unverified",
  "verified",
  "maybe_closed",
  "closed",
  "hidden",
] as const;

export type PlaceCategory = (typeof PLACE_CATEGORIES)[number];
export type WuduType = (typeof WUDU_TYPES)[number];
export type WomenType = (typeof WOMEN_TYPES)[number];
export type CapacityType = (typeof CAPACITY_TYPES)[number];
export type HoursType = (typeof HOURS_TYPES)[number];
export type PlaceStatus = (typeof PLACE_STATUSES)[number];

/** Light row returned by places_in_bbox (and nearby_places without distance). */
export const placePinSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  category: z.enum(PLACE_CATEGORIES),
  lng: z.number(),
  lat: z.number(),
  status: z.enum(PLACE_STATUSES),
  wudu: z.enum(WUDU_TYPES),
  women_section: z.enum(WOMEN_TYPES),
  capacity: z.enum(CAPACITY_TYPES),
  is_open: z.boolean().nullable(),
  is_stale: z.boolean(),
});
export type PlacePin = z.infer<typeof placePinSchema>;

const timeString = z.string().regex(/^\d{2}:\d{2}$/);

export const openingRangeSchema = z.object({
  weekday: z.number().int().min(0).max(6),
  opens: timeString,
  closes: timeString,
});
export type OpeningRange = z.infer<typeof openingRangeSchema>;

const localizedText = z
  .object({
    fr: z.string().optional(),
    tr: z.string().optional(),
    en: z.string().optional(),
  })
  .nullable();
export type LocalizedText = z.infer<typeof localizedText>;

// Postgres numeric comes back as number via JSON.
const rating = z.number().nullable();

export const placeDetailSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  category: z.enum(PLACE_CATEGORIES),
  lng: z.number(),
  lat: z.number(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  country_code: z.string().nullable(),
  timezone: z.string(),
  wudu: z.enum(WUDU_TYPES),
  women_section: z.enum(WOMEN_TYPES),
  capacity: z.enum(CAPACITY_TYPES),
  hours_type: z.enum(HOURS_TYPES),
  directions: localizedText,
  notes: z.string().nullable(),
  status: z.enum(PLACE_STATUSES),
  confirm_count: z.number().int(),
  last_confirmed_at: z.string().nullable(),
  avg_cleanliness: rating,
  avg_accessibility: rating,
  avg_safety: rating,
  rating_count: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
  created_by_name: z.string().nullable(),
  // Optional: cards saved offline before Phase 8 do not have them.
  source: z.enum(["community", "osm", "csv"]).optional(),
  osm_ref: z.string().nullable().optional(),
  is_open: z.boolean().nullable(),
  is_stale: z.boolean(),
  hours: z.array(openingRangeSchema),
  photos: z.array(
    z.object({
      id: z.uuid(),
      storage_path: z.string(),
      thumb_path: z.string().nullable().optional(),
      is_cover: z.boolean().optional(),
      width: z.number().nullable(),
      height: z.number().nullable(),
    }),
  ),
});
export type PlaceDetail = z.infer<typeof placeDetailSchema>;

export const staticPathSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  updated_at: z.string(),
});
