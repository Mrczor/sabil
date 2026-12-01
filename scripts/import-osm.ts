// Fetches Muslim places of worship of one municipality from OpenStreetMap (Overpass API)
// and writes them as an admin CSV file, to upload on the /admin screen (SPEC 14, Faz 8).
// Nothing is written to the database here: the admin screen shows a preview first.
//
//   pnpm import:osm                                  # Strasbourg, FR
//   pnpm import:osm --city Kehl --country DE
//   pnpm import:osm --from saved-overpass.json       # map a saved response, no network
//
// Data © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright).
import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { toCsv } from "../src/lib/import/csv.ts";
import {
  overpassQuery,
  overpassToRows,
  type OverpassElement,
} from "../src/lib/import/osm.ts";

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

const { values } = parseArgs({
  options: {
    city: { type: "string", default: "Strasbourg" },
    country: { type: "string", default: "FR" },
    out: { type: "string" },
    from: { type: "string" },
  },
});
const city = values.city;
const country = values.country.toUpperCase();
const slug = city
  .normalize("NFD")
  .replace(/[̀-ͯ]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "-");
const out = values.out ?? `osm-${slug}.csv`;

async function loadElements(): Promise<OverpassElement[]> {
  if (values.from) {
    const saved = JSON.parse(await readFile(values.from, "utf8")) as {
      elements: OverpassElement[];
    };
    return saved.elements;
  }
  console.log(`Asking Overpass for ${city} (${country})…`);
  const response = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "Sabil-import/1.0",
    },
    body: new URLSearchParams({ data: overpassQuery(city, country) }),
  });
  if (!response.ok) {
    throw new Error(`Overpass answered ${response.status}. Try again later.`);
  }
  const data = (await response.json()) as { elements: OverpassElement[] };
  return data.elements;
}

const elements = await loadElements();
const { rows, skipped } = overpassToRows(elements, city, country);
await writeFile(out, toCsv(rows), "utf8");

console.log(`${rows.length} places written to ${out}`);
for (const s of skipped) console.log(`  skipped ${s.ref}: ${s.reason}`);
if (rows.length === 0) {
  console.log(
    "No places found. Check the city name as written in OpenStreetMap.",
  );
}
console.log("Next: upload the file on the /admin screen (CSV import).");
