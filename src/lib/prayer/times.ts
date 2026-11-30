import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PrayerTimes,
  Qibla,
} from "adhan";
import { distanceMeters, type LngLat } from "@/lib/geo";

/**
 * Prayer times, computed entirely on the device (SPEC 9.1). Nothing is sent anywhere.
 */
export const PRAYER_METHODS = [
  "uoif",
  "grande_mosquee_paris",
  "diyanet",
  "mwl",
  "custom",
] as const;
export type PrayerMethod = (typeof PRAYER_METHODS)[number];

export const ASR_SCHOOLS = ["standard", "hanafi"] as const;
export type AsrSchool = (typeof ASR_SCHOOLS)[number];

export const HIGH_LATITUDE_RULES = [
  "recommended",
  "middleofthenight",
  "seventhofthenight",
  "twilightangle",
] as const;
export type HighLatitudeChoice = (typeof HIGH_LATITUDE_RULES)[number];

export interface PrayerSettings {
  method: PrayerMethod;
  asr: AsrSchool;
  highLatitude: HighLatitudeChoice;
  /** Only used when method = "custom" (degrees below the horizon). */
  customFajr: number;
  customIsha: number;
}

/**
 * SPEC 16.4 decision (30 Nov 2026): UOIF 12° is the default for France.
 * High-latitude rule: twilight angle by default. adhan's "recommended" rule picks
 * "seventh of the night" for Strasbourg, which in June moves isha ~27 min EARLIER
 * (22:42 instead of 23:09) and fajr later than the real 12° times (see tests).
 */
export const DEFAULT_PRAYER_SETTINGS: PrayerSettings = {
  method: "uoif",
  asr: "standard",
  highLatitude: "twilightangle",
  customFajr: 15,
  customIsha: 15,
};

export const PRAYERS = [
  "fajr",
  "sunrise",
  "dhuhr",
  "asr",
  "maghrib",
  "isha",
] as const;
export type PrayerName = (typeof PRAYERS)[number];
/** The five prayers (sunrise is shown, but is not a prayer). */
export const SALAWAT = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
export type Salah = (typeof SALAWAT)[number];

export type DayTimes = Record<PrayerName, Date>;

function parameters(
  settings: PrayerSettings,
  coordinates: Coordinates,
): CalculationParameters {
  let params: CalculationParameters;
  switch (settings.method) {
    case "uoif":
      params = new CalculationParameters("Other", 12, 12);
      break;
    case "grande_mosquee_paris":
      params = new CalculationParameters("Other", 18, 17);
      break;
    case "diyanet":
      params = CalculationMethod.Turkey();
      break;
    case "mwl":
      params = CalculationMethod.MuslimWorldLeague();
      break;
    case "custom":
      params = new CalculationParameters(
        "Other",
        clampAngle(settings.customFajr),
        clampAngle(settings.customIsha),
      );
      break;
  }
  params.madhab = settings.asr === "hanafi" ? Madhab.Hanafi : Madhab.Shafi;
  // Strasbourg (48.6° N) has very short nights in summer (SPEC 9.1).
  params.highLatitudeRule =
    settings.highLatitude === "recommended"
      ? HighLatitudeRule.recommended(coordinates)
      : settings.highLatitude;
  return params;
}

const clampAngle = (value: number) =>
  Math.min(20, Math.max(10, Number.isFinite(value) ? value : 15));

/**
 * The calendar day of `instant` in `timeZone`, as a Date at 12:00 UTC.
 * adhan reads year/month/day from the Date; noon UTC is the same day everywhere
 * in Europe, whatever the device or server time zone is.
 */
export function calendarDay(
  instant: Date,
  timeZone: string,
  offsetDays = 0,
): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  return new Date(
    Date.UTC(get("year"), get("month") - 1, get("day") + offsetDays, 12),
  );
}

export function computeDayTimes(
  day: Date,
  point: LngLat,
  settings: PrayerSettings,
): DayTimes {
  const coordinates = new Coordinates(point.lat, point.lng);
  // adhan uses local date parts; pass them explicitly from the UTC noon day.
  const localDay = new Date(
    day.getUTCFullYear(),
    day.getUTCMonth(),
    day.getUTCDate(),
  );
  const times = new PrayerTimes(
    coordinates,
    localDay,
    parameters(settings, coordinates),
  );
  return {
    fajr: times.fajr,
    sunrise: times.sunrise,
    dhuhr: times.dhuhr,
    asr: times.asr,
    maghrib: times.maghrib,
    isha: times.isha,
  };
}

export interface PrayerWindow {
  today: DayTimes;
  /** The prayer whose time is running now (null between sunrise and dhuhr). */
  current: Salah | null;
  /** When the current prayer's time ends. */
  currentEndsAt: Date | null;
  next: Salah;
  nextAt: Date;
}

/** Current and next prayer at `now` (SPEC 8.2 strip, 8.3 filter). */
export function prayerWindow(
  now: Date,
  point: LngLat,
  settings: PrayerSettings,
  timeZone = "Europe/Paris",
): PrayerWindow {
  const today = computeDayTimes(calendarDay(now, timeZone), point, settings);
  const tomorrow = computeDayTimes(
    calendarDay(now, timeZone, 1),
    point,
    settings,
  );
  const t = now.getTime();

  let current: Salah | null = null;
  let currentEndsAt: Date | null = null;
  if (t < today.fajr.getTime()) {
    current = "isha"; // yesterday's isha lasts until today's fajr
    currentEndsAt = today.fajr;
  } else if (t < today.sunrise.getTime()) {
    current = "fajr";
    currentEndsAt = today.sunrise;
  } else if (t < today.dhuhr.getTime()) {
    current = null;
  } else if (t < today.asr.getTime()) {
    current = "dhuhr";
    currentEndsAt = today.asr;
  } else if (t < today.maghrib.getTime()) {
    current = "asr";
    currentEndsAt = today.maghrib;
  } else if (t < today.isha.getTime()) {
    current = "maghrib";
    currentEndsAt = today.isha;
  } else {
    current = "isha";
    currentEndsAt = tomorrow.fajr;
  }

  const upcoming = SALAWAT.map((p) => ({ p, at: today[p] })).find(
    (x) => x.at.getTime() > t,
  );
  const next = upcoming ?? { p: "fajr" as const, at: tomorrow.fajr };
  return { today, current, currentEndsAt, next: next.p, nextAt: next.at };
}

export const minutesBetween = (from: Date, to: Date) =>
  Math.floor((to.getTime() - from.getTime()) / 60_000);

// ---------------------------------------------------------------------------
// Qibla and "reachable before the prayer time ends" (SPEC 8.3, 9.2)
// ---------------------------------------------------------------------------

export const KAABA: LngLat = { lat: 21.422487, lng: 39.826206 };

/** Direction of the Kaaba in degrees clockwise from true north. */
export function qiblaBearing(point: LngLat): number {
  return Qibla(new Coordinates(point.lat, point.lng));
}

/** Points along the great circle towards the Kaaba (for the map line). */
export function qiblaPath(point: LngLat, steps = 64): [number, number][] {
  const rad = (d: number) => (d * Math.PI) / 180;
  const deg = (r: number) => (r * 180) / Math.PI;
  const [lat1, lng1, lat2, lng2] = [
    rad(point.lat),
    rad(point.lng),
    rad(KAABA.lat),
    rad(KAABA.lng),
  ];
  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((lat2 - lat1) / 2) ** 2 +
          Math.cos(lat1) * Math.cos(lat2) * Math.sin((lng2 - lng1) / 2) ** 2,
      ),
    );
  if (d === 0) return [[point.lng, point.lat]];
  return Array.from({ length: steps + 1 }, (_, i) => {
    const f = i / steps;
    const a = Math.sin((1 - f) * d) / Math.sin(d);
    const b = Math.sin(f * d) / Math.sin(d);
    const x =
      a * Math.cos(lat1) * Math.cos(lng1) + b * Math.cos(lat2) * Math.cos(lng2);
    const y =
      a * Math.cos(lat1) * Math.sin(lng1) + b * Math.cos(lat2) * Math.sin(lng2);
    const z = a * Math.sin(lat1) + b * Math.sin(lat2);
    return [
      deg(Math.atan2(y, x)),
      deg(Math.atan2(z, Math.sqrt(x * x + y * y))),
    ];
  });
}

/** SPEC 8.3: walking time = straight-line distance × 1.3 ÷ 4.8 km/h. */
export function walkingMinutes(distanceM: number): number {
  return (distanceM * 1.3) / (4800 / 60);
}

export function reachableInTime(
  from: LngLat,
  to: LngLat,
  minutesLeft: number,
): boolean {
  return walkingMinutes(distanceMeters(from, to)) < minutesLeft;
}
