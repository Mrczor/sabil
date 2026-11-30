import { z } from "zod";
import { roundBbox, type Bbox } from "@/lib/geo";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { toRpcFilters, type PlaceFilters } from "./filters";
import {
  placeDetailSchema,
  placePinSchema,
  staticPathSchema,
  type PlaceDetail,
  type PlacePin,
} from "./schema";

export async function fetchPlacesInBbox(
  bbox: Bbox,
  filters: PlaceFilters,
): Promise<PlacePin[]> {
  const rounded = roundBbox(bbox);
  const { categories, filters: rpcFilters } = toRpcFilters(filters);
  const { data, error } = await getSupabase().rpc("places_in_bbox", {
    min_lng: rounded.minLng,
    min_lat: rounded.minLat,
    max_lng: rounded.maxLng,
    max_lat: rounded.maxLat,
    categories,
    filters: rpcFilters,
  });
  if (error) throw error;
  return z.array(placePinSchema).parse(data);
}

export async function fetchPlaceDetail(
  id: string,
): Promise<PlaceDetail | null> {
  const { data, error } = await getSupabase().rpc("place_detail", {
    place_id: id,
  });
  if (error) throw error;
  return data === null ? null : placeDetailSchema.parse(data);
}

/**
 * Places to pre-render at build time. Returns [] when Supabase is not configured
 * or unreachable (e.g. CI lint jobs), so the build never fails because of data.
 */
export async function fetchStaticPlacePaths() {
  if (!isSupabaseConfigured()) return [];
  try {
    const { data, error } = await getSupabase().rpc("place_static_paths");
    if (error) throw error;
    return z.array(staticPathSchema).parse(data);
  } catch (error) {
    console.warn("[build] could not load places for static pages:", error);
    return [];
  }
}

/** "{uuid}-{slug}" → uuid (SPEC 8.1). */
export function parsePlaceParam(param: string): string | null {
  const match =
    /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:-|$)/i.exec(
      param,
    );
  return match ? match[1].toLowerCase() : null;
}

export function placePath(place: { id: string; slug: string }): string {
  return `/place/${place.id}-${place.slug}`;
}

/**
 * Matches "/{locale}/place/{id}-{slug}" and "/{locale}/place/{id}/edit" for the
 * 404 fallback (SPEC 2.1): pages of places added after the last build.
 */
export function matchPlacePathname(
  pathname: string,
  locales: readonly string[],
): { locale: string; id: string; view: "detail" | "edit" } | null {
  const match = /^\/([a-z]{2})\/place\/([^/]+?)(\/edit)?\/?$/.exec(pathname);
  if (!match || !locales.includes(match[1])) return null;
  const id = parsePlaceParam(decodeURIComponent(match[2]));
  return id
    ? { locale: match[1], id, view: match[3] ? "edit" : "detail" }
    : null;
}
