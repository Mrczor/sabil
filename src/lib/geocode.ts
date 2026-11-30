import type { LngLat } from "./geo";

/**
 * Address search and reverse geocoding with Nominatim (OpenStreetMap), SPEC 9.4.
 * - At most 1 request per second, results cached in memory (usage policy).
 * - Only the search text or the coordinates of the place being ADDED are sent,
 *   never the user's own position. Searches use a fixed pilot-region viewbox,
 *   not the user's current map view.
 */
const BASE = "https://nominatim.openstreetmap.org";
/** Strasbourg Eurométropole + Kehl, used only to rank results (bounded=0). */
const PILOT_VIEWBOX = "7.55,48.70,7.95,48.45";

let lastRequest = 0;
let queue: Promise<unknown> = Promise.resolve();
const cache = new Map<string, unknown>();

async function throttledJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  if (cache.has(url)) return cache.get(url) as T;
  const run = async () => {
    const wait = Math.max(0, lastRequest + 1100 - Date.now());
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    lastRequest = Date.now();
    // Browsers send their own User-Agent and the Referer header (policy requirement).
    const response = await fetch(url, {
      signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`Nominatim ${response.status}`);
    const data = (await response.json()) as T;
    cache.set(url, data);
    return data;
  };
  const result = queue.then(run, run);
  queue = result.catch(() => undefined);
  return result;
}

interface NominatimAddress {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  square?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  postcode?: string;
  country_code?: string;
}

interface NominatimResult {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  name?: string;
  address?: NominatimAddress;
}

export interface AddressSuggestion {
  address: string;
  city: string;
  countryCode: string;
}

export function formatAddress(
  a: NominatimAddress | undefined,
): AddressSuggestion {
  const street = a?.road ?? a?.pedestrian ?? a?.square ?? "";
  const line = [a?.house_number, street].filter(Boolean).join(" ");
  const city = a?.city ?? a?.town ?? a?.village ?? a?.municipality ?? "";
  return {
    address: [line, [a?.postcode, city].filter(Boolean).join(" ")]
      .filter(Boolean)
      .join(", "),
    city,
    countryCode: (a?.country_code ?? "").toUpperCase(),
  };
}

export async function reverseGeocode(
  point: LngLat,
  locale: string,
  signal?: AbortSignal,
): Promise<AddressSuggestion | null> {
  const params = new URLSearchParams({
    format: "jsonv2",
    lat: point.lat.toFixed(6),
    lon: point.lng.toFixed(6),
    zoom: "18",
    addressdetails: "1",
    "accept-language": locale,
  });
  const result = await throttledJson<NominatimResult | { error: string }>(
    `${BASE}/reverse?${params}`,
    signal,
  );
  return "error" in result ? null : formatAddress(result.address);
}

export interface AddressHit {
  id: number;
  label: string;
  point: LngLat;
}

export async function searchAddresses(
  query: string,
  locale: string,
  signal?: AbortSignal,
): Promise<AddressHit[]> {
  const params = new URLSearchParams({
    format: "jsonv2",
    q: query.trim(),
    limit: "5",
    addressdetails: "0",
    viewbox: PILOT_VIEWBOX,
    bounded: "0",
    "accept-language": locale,
  });
  const results = await throttledJson<NominatimResult[]>(
    `${BASE}/search?${params}`,
    signal,
  );
  return results.map((r) => ({
    id: r.place_id,
    label: r.display_name,
    point: { lat: Number(r.lat), lng: Number(r.lon) },
  }));
}
