"use client";

import { useCallback, useSyncExternalStore } from "react";
import { z } from "zod";
import { STRASBOURG, type LngLat } from "@/lib/geo";
import {
  ASR_SCHOOLS,
  DEFAULT_PRAYER_SETTINGS,
  HIGH_LATITUDE_RULES,
  PRAYER_METHODS,
  type PrayerSettings,
} from "./times";

/**
 * Prayer settings and the chosen place live ONLY in this browser (localStorage).
 * They are never sent to the server (SPEC 1.3, 9.1).
 */

/** Cities to choose from without sharing the device position. Proper nouns, not UI text. */
export const PRAYER_CITIES = [
  { id: "strasbourg", name: "Strasbourg", point: STRASBOURG },
  { id: "kehl", name: "Kehl", point: { lat: 48.5728, lng: 7.8155 } },
  { id: "colmar", name: "Colmar", point: { lat: 48.0794, lng: 7.3585 } },
  { id: "mulhouse", name: "Mulhouse", point: { lat: 47.7508, lng: 7.3359 } },
  {
    id: "freiburg",
    name: "Freiburg im Breisgau",
    point: { lat: 47.999, lng: 7.8421 },
  },
  { id: "metz", name: "Metz", point: { lat: 49.1193, lng: 6.1757 } },
  { id: "nancy", name: "Nancy", point: { lat: 48.6921, lng: 6.1844 } },
  { id: "paris", name: "Paris", point: { lat: 48.8566, lng: 2.3522 } },
  { id: "lyon", name: "Lyon", point: { lat: 45.764, lng: 4.8357 } },
] as const;

const storedSchema = z.object({
  settings: z.object({
    method: z.enum(PRAYER_METHODS),
    asr: z.enum(ASR_SCHOOLS),
    highLatitude: z.enum(HIGH_LATITUDE_RULES),
    customFajr: z.number(),
    customIsha: z.number(),
  }),
  place: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("city"), id: z.string() }),
    // Rounded to ~100 m; stays on the device.
    z.object({ kind: z.literal("device"), lat: z.number(), lng: z.number() }),
  ]),
});
export type PrayerPlace = z.infer<typeof storedSchema>["place"];

interface PrayerPreferences {
  settings: PrayerSettings;
  place: PrayerPlace;
}

const KEY = "sabil.prayer";
const DEFAULTS: PrayerPreferences = {
  settings: DEFAULT_PRAYER_SETTINGS,
  place: { kind: "city", id: "strasbourg" },
};

let cache: PrayerPreferences | null = null;
const listeners = new Set<() => void>();

function read(): PrayerPreferences {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? storedSchema.safeParse(JSON.parse(raw)) : null;
    cache = parsed?.success ? parsed.data : DEFAULTS;
  } catch {
    cache = DEFAULTS;
  }
  return cache;
}

function write(next: PrayerPreferences) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: settings last for this visit only.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function placePoint(place: PrayerPlace): LngLat {
  if (place.kind === "device") return { lat: place.lat, lng: place.lng };
  return PRAYER_CITIES.find((c) => c.id === place.id)?.point ?? STRASBOURG;
}

export function usePrayerPreferences() {
  const preferences = useSyncExternalStore(subscribe, read, () => DEFAULTS);
  const setSettings = useCallback(
    (patch: Partial<PrayerSettings>) =>
      write({ ...read(), settings: { ...read().settings, ...patch } }),
    [],
  );
  const setPlace = useCallback((place: PrayerPlace) => {
    const rounded =
      place.kind === "device"
        ? {
            kind: "device" as const,
            lat: Math.round(place.lat * 1000) / 1000,
            lng: Math.round(place.lng * 1000) / 1000,
          }
        : place;
    write({ ...read(), place: rounded });
  }, []);
  const resetSettings = useCallback(
    () => write({ ...read(), settings: DEFAULT_PRAYER_SETTINGS }),
    [],
  );
  return {
    ...preferences,
    point: placePoint(preferences.place),
    setSettings,
    setPlace,
    resetSettings,
  };
}
