import { PLACE_CATEGORIES, type PlaceCategory } from "./schema";

/** Map/list filters (SPEC 8.3). */
export interface PlaceFilters {
  categories: PlaceCategory[];
  openNow: boolean;
  /** "full" = proper wudu room, "any" = full or sink only */
  wudu: "full" | "any" | null;
  women: boolean;
  verifiedOnly: boolean;
  includeClosed: boolean;
  /** Reachable on foot before the current prayer time ends (applied in the browser). */
  reachable: boolean;
}

export const DEFAULT_FILTERS: PlaceFilters = {
  categories: [],
  openNow: false,
  wudu: null,
  women: false,
  verifiedOnly: false,
  includeClosed: false,
  reachable: false,
};

// Short URL keys keep shared links readable: ?cat=mosque,musalla&open=1&wudu=full
const KEYS = {
  categories: "cat",
  openNow: "open",
  wudu: "wudu",
  women: "women",
  verifiedOnly: "verified",
  includeClosed: "closed",
  reachable: "reach",
} as const;

const isCategory = (value: string): value is PlaceCategory =>
  (PLACE_CATEGORIES as readonly string[]).includes(value);

export function parseFilters(params: URLSearchParams): PlaceFilters {
  const categories = (params.get(KEYS.categories) ?? "")
    .split(",")
    .filter(isCategory);
  const wudu = params.get(KEYS.wudu);
  return {
    categories: [...new Set(categories)],
    openNow: params.get(KEYS.openNow) === "1",
    wudu: wudu === "full" || wudu === "any" ? wudu : null,
    women: params.get(KEYS.women) === "1",
    verifiedOnly: params.get(KEYS.verifiedOnly) === "1",
    includeClosed: params.get(KEYS.includeClosed) === "1",
    reachable: params.get(KEYS.reachable) === "1",
  };
}

/** Writes filters into params, leaving unrelated params (e.g. a selected place) untouched. */
export function writeFilters(
  filters: PlaceFilters,
  params: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const key of Object.values(KEYS)) next.delete(key);
  if (filters.categories.length > 0)
    next.set(KEYS.categories, filters.categories.join(","));
  if (filters.openNow) next.set(KEYS.openNow, "1");
  if (filters.wudu) next.set(KEYS.wudu, filters.wudu);
  if (filters.women) next.set(KEYS.women, "1");
  if (filters.verifiedOnly) next.set(KEYS.verifiedOnly, "1");
  if (filters.includeClosed) next.set(KEYS.includeClosed, "1");
  if (filters.reachable) next.set(KEYS.reachable, "1");
  return next;
}

export function hasFilterParams(params: URLSearchParams): boolean {
  return Object.values(KEYS).some((key) => params.has(key));
}

export function countActiveFilters(filters: PlaceFilters): number {
  return (
    filters.categories.length +
    Number(filters.openNow) +
    Number(filters.wudu !== null) +
    Number(filters.women) +
    Number(filters.verifiedOnly) +
    Number(filters.includeClosed) +
    Number(filters.reachable)
  );
}

/**
 * Shape expected by the places_in_bbox / nearby_places RPCs.
 * "reachable" is not sent: it needs the user's position and is applied on the device.
 */
export function toRpcFilters(filters: PlaceFilters) {
  return {
    categories: filters.categories.length > 0 ? filters.categories : null,
    filters: {
      ...(filters.openNow && { open_now: true }),
      ...(filters.wudu && { wudu: filters.wudu }),
      ...(filters.women && { women: true }),
      ...(filters.verifiedOnly && { verified_only: true }),
      ...(filters.includeClosed && { include_closed: true }),
    },
  };
}
