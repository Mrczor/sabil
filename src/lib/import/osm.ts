// OpenStreetMap → admin CSV rows (SPEC 14, Faz 8). Data © OpenStreetMap contributors, ODbL.
// Used by scripts/import-osm.ts; relative imports only (Node runs the script directly).
import { MAX_IMPORT_ROWS, type ImportRow } from "./csv.ts";

export type OverpassElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

/** Raw Overpass output: places, each followed by the municipality it lies in. */
export type OverpassOutput =
  OverpassElement | { type: "area"; id: number; tags?: Record<string, string> };

/** [south, west, north, east] in degrees, as Overpass expects. */
export type Bbox = [number, number, number, number];

export type SkipReason =
  "no_location" | "private" | "not_muslim" | "out_of_area";

export type MapResult =
  { ok: true; row: ImportRow } | { ok: false; ref: string; reason: SkipReason };

const PLACES = 'nwr["amenity"="place_of_worship"]["religion"="muslim"]';

function countryArea(countryCode: string) {
  const country = countryCode.toUpperCase().replace(/[^A-Z]/g, "");
  return `area["ISO3166-1"="${country}"][admin_level=2]->.country;`;
}

/**
 * Muslim places of worship inside one municipality (admin_level 8) of a country.
 * The country filter avoids towns of the same name elsewhere.
 */
export function overpassQuery(city: string, countryCode: string): string {
  const name = city.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return [
    "[out:json][timeout:120];",
    countryArea(countryCode),
    `rel(area.country)["boundary"="administrative"]["admin_level"="8"]["name"="${name}"];`,
    "map_to_area->.city;",
    `${PLACES}(area.city);`,
    "out center tags;",
  ].join("\n");
}

/**
 * Every place of a country (optionally inside a bbox), each followed by the
 * municipality (admin_level 8) it lies in, so the city field is right even when
 * the OSM object has no address.
 */
export function overpassCountryQuery(countryCode: string, bbox?: Bbox): string {
  const box = bbox ? `(${bbox.join(",")})` : "";
  return [
    "[out:json][timeout:900];",
    countryArea(countryCode),
    `${PLACES}(area.country)${box}->.all;`,
    "foreach.all->.e(",
    "  .e out center tags;",
    "  (node.e; node(w.e); way(r.e)->.rw; node(w.rw); node(r.e);)->.n;",
    "  .n is_in->.areas;",
    '  area.areas["boundary"="administrative"]["admin_level"="8"];',
    "  out tags;",
    ");",
  ].join("\n");
}

/** Splits a bbox into a grid, so each Overpass query stays short. */
export function splitBbox(
  [south, west, north, east]: Bbox,
  rows: number,
  cols: number,
): Bbox[] {
  const tiles: Bbox[] = [];
  const dLat = (north - south) / rows;
  const dLon = (east - west) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      tiles.push([
        +(south + r * dLat).toFixed(6),
        +(west + c * dLon).toFixed(6),
        +(south + (r + 1) * dLat).toFixed(6),
        +(west + (c + 1) * dLon).toFixed(6),
      ]);
    }
  }
  return tiles;
}

/**
 * Reads the output of overpassCountryQuery: the places, and the municipality of
 * each (the first admin area after it). The same place can come twice when it
 * lies on a tile border; it is kept once.
 */
export function withMunicipalities(output: OverpassOutput[]) {
  const elements: OverpassElement[] = [];
  const cityByRef = new Map<string, string>();
  let current: string | null = null;
  for (const item of output) {
    if (item.type === "area") {
      const name = item.tags?.["name"];
      if (current && name && !cityByRef.has(current))
        cityByRef.set(current, name);
      continue;
    }
    current = `${item.type}/${item.id}`;
    if (!elements.some((e) => e.type === item.type && e.id === item.id))
      elements.push(item);
  }
  return { elements, cityByRef };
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
  city: string | undefined,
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

function inside([south, west, north, east]: Bbox, lat: number, lon: number) {
  return lat >= south && lat <= north && lon >= west && lon <= east;
}

/**
 * One OSM object as an import row, or the reason it is left out.
 * `city` is the municipality; without it the object's own addr:city is used.
 */
export function osmElementToRow(
  element: OverpassElement,
  city: string | undefined,
  countryCode: string,
  bbox?: Bbox,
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
  if (bbox && !inside(bbox, lat, lon))
    return { ok: false, ref, reason: "out_of_area" };

  const category = categoryFromTags(tags);
  const street = tags["addr:street"];
  // Some objects have a name tag that is empty or one letter: skip those too.
  const name =
    [tags["name"], tags["name:fr"], tags["name:de"], tags["official_name"]]
      .map((n) => n?.trim())
      .find((n): n is string => !!n && n.length >= 2) ??
    [FALLBACK_NAME[category], street].filter(Boolean).join(" – ");

  const town = city ?? tags["addr:city"];
  const row: ImportRow = {
    name: name.trim().slice(0, 120),
    category,
    lat: lat.toFixed(7),
    lng: lon.toFixed(7),
    country_code: countryCode.toUpperCase(),
    osm_ref: ref,
  };
  if (town) row.city = town.slice(0, 120);
  const address = addressFromTags(tags, town);
  if (address) row.address = address.slice(0, 300);
  return { ok: true, row };
}

/**
 * Maps a whole Overpass response. Rows are sorted by city, then name, so each
 * file of a large import covers whole cities and is easy to review.
 */
export function overpassToRows(
  elements: OverpassElement[],
  options: {
    countryCode: string;
    /** One municipality for every row (single-city import). */
    city?: string;
    /** Municipality per OSM reference (country import). */
    cityByRef?: Map<string, string>;
    /** Leave out places outside this box (e.g. overseas territories). */
    bbox?: Bbox;
  },
) {
  const rows: ImportRow[] = [];
  const skipped: { ref: string; reason: SkipReason }[] = [];
  for (const element of elements) {
    const ref = `${element.type}/${element.id}`;
    const city = options.city ?? options.cityByRef?.get(ref);
    const result = osmElementToRow(
      element,
      city,
      options.countryCode,
      options.bbox,
    );
    if (result.ok) rows.push(result.row);
    else skipped.push({ ref: result.ref, reason: result.reason });
  }
  rows.sort(
    (a, b) =>
      (a.city ?? "").localeCompare(b.city ?? "", "fr") ||
      (a.name ?? "").localeCompare(b.name ?? "", "fr"),
  );
  return { rows, skipped };
}

/** Splits rows into files the admin screen accepts (at most MAX_IMPORT_ROWS each). */
export function chunkRows(
  rows: ImportRow[],
  size = MAX_IMPORT_ROWS,
): ImportRow[][] {
  const chunks: ImportRow[][] = [];
  for (let i = 0; i < rows.length; i += size)
    chunks.push(rows.slice(i, i + size));
  return chunks;
}
