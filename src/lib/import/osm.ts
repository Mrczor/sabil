// OpenStreetMap → admin CSV rows (SPEC 14, Faz 8). Data © OpenStreetMap contributors, ODbL.
// Used by scripts/import-osm.ts; relative imports only (Node runs the script directly).
import type { ImportRow } from "./csv.ts";

export type OverpassElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

export type SkipReason = "no_location" | "private" | "not_muslim";

export type MapResult =
  { ok: true; row: ImportRow } | { ok: false; ref: string; reason: SkipReason };

/**
 * Muslim places of worship inside one municipality (admin_level 8) of a country.
 * The country filter avoids towns of the same name elsewhere.
 */
export function overpassQuery(city: string, countryCode: string): string {
  const name = city.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const country = countryCode.toUpperCase().replace(/[^A-Z]/g, "");
  return [
    "[out:json][timeout:120];",
    `area["ISO3166-1"="${country}"][admin_level=2]->.country;`,
    `rel(area.country)["boundary"="administrative"]["admin_level"="8"]["name"="${name}"];`,
    "map_to_area->.city;",
    'nwr["amenity"="place_of_worship"]["religion"="muslim"](area.city);',
    "out center tags;",
  ].join("\n");
}

/** Prayer rooms are musallas; everything else tagged as a Muslim place of worship is a mosque. */
export function categoryFromTags(
  tags: Record<string, string>,
): "mosque" | "musalla" {
  const kind = tags["place_of_worship"];
  if (kind === "musalla" || kind === "prayer_room") return "musalla";
  if (tags["building"] === "mosque" || kind === "mosque") return "mosque";
  if (tags["indoor"] === "room") return "musalla";
  return "mosque";
}

/** "12 Rue X, 67000 Strasbourg", or undefined without a street. */
export function addressFromTags(
  tags: Record<string, string>,
  city: string,
): string | undefined {
  const street = tags["addr:street"] ?? tags["addr:place"];
  if (!street) return undefined;
  const line = [tags["addr:housenumber"], street].filter(Boolean).join(" ");
  const town = [tags["addr:postcode"], tags["addr:city"] ?? city]
    .filter(Boolean)
    .join(" ");
  return [line, town].filter(Boolean).join(", ");
}

const FALLBACK_NAME = { mosque: "Mosquée", musalla: "Salle de prière" };

/** One OSM object as an import row, or the reason it is left out. */
export function osmElementToRow(
  element: OverpassElement,
  city: string,
  countryCode: string,
): MapResult {
  const ref = `${element.type}/${element.id}`;
  const tags = element.tags ?? {};
  if (tags["religion"] !== "muslim")
    return { ok: false, ref, reason: "not_muslim" };
  // SPEC 4.1: never private places.
  if (tags["access"] === "private" || tags["access"] === "no")
    return { ok: false, ref, reason: "private" };

  const lat = element.lat ?? element.center?.lat;
  const lon = element.lon ?? element.center?.lon;
  if (lat === undefined || lon === undefined)
    return { ok: false, ref, reason: "no_location" };

  const category = categoryFromTags(tags);
  const street = tags["addr:street"];
  const name =
    tags["name"] ??
    tags["name:fr"] ??
    tags["name:de"] ??
    tags["official_name"] ??
    [FALLBACK_NAME[category], street].filter(Boolean).join(" – ");

  const row: ImportRow = {
    name: name.trim().slice(0, 120),
    category,
    lat: lat.toFixed(7),
    lng: lon.toFixed(7),
    city,
    country_code: countryCode.toUpperCase(),
    osm_ref: ref,
  };
  const address = addressFromTags(tags, city);
  if (address) row.address = address.slice(0, 300);
  return { ok: true, row };
}

/** Maps a whole Overpass response; rows are sorted by name for easy review. */
export function overpassToRows(
  elements: OverpassElement[],
  city: string,
  countryCode: string,
) {
  const rows: ImportRow[] = [];
  const skipped: { ref: string; reason: SkipReason }[] = [];
  for (const element of elements) {
    const result = osmElementToRow(element, city, countryCode);
    if (result.ok) rows.push(result.row);
    else skipped.push({ ref: result.ref, reason: result.reason });
  }
  rows.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "fr"));
  return { rows, skipped };
}
