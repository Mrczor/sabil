import { describe, expect, it } from "vitest";
import {
  addressFromTags,
  categoryFromTags,
  chunkRows,
  osmElementToRow,
  overpassCountryQuery,
  overpassQuery,
  overpassToRows,
  splitBbox,
  withMunicipalities,
} from "./osm.ts";

describe("overpassQuery", () => {
  it("limits the search to one municipality of one country", () => {
    const q = overpassQuery('Saint "X"', "fr");
    expect(q).toContain('area["ISO3166-1"="FR"]');
    expect(q).toContain('["admin_level"="8"]["name"="Saint \\"X\\""]');
    expect(q).toContain('["religion"="muslim"](area.city)');
  });
});

describe("categoryFromTags", () => {
  it("tells prayer rooms from mosques", () => {
    expect(categoryFromTags({ place_of_worship: "musalla" })).toBe("musalla");
    expect(categoryFromTags({ place_of_worship: "prayer_room" })).toBe(
      "musalla",
    );
    expect(categoryFromTags({ indoor: "room" })).toBe("musalla");
    expect(categoryFromTags({ building: "mosque", indoor: "room" })).toBe(
      "mosque",
    );
    expect(categoryFromTags({})).toBe("mosque");
  });
});

describe("addressFromTags", () => {
  it("builds a one-line address", () => {
    expect(
      addressFromTags(
        {
          "addr:housenumber": "6",
          "addr:street": "Rue Averroès",
          "addr:postcode": "67100",
        },
        "Strasbourg",
      ),
    ).toBe("6 Rue Averroès, 67100 Strasbourg");
    expect(addressFromTags({ "addr:postcode": "67100" }, "Strasbourg")).toBe(
      undefined,
    );
  });
});

describe("osmElementToRow", () => {
  it("maps a way with its center and keeps the OSM reference", () => {
    const result = osmElementToRow(
      {
        type: "way",
        id: 151771572,
        center: { lat: 48.573176, lon: 7.7371577 },
        tags: {
          amenity: "place_of_worship",
          religion: "muslim",
          name: "Grande Mosquée de Strasbourg",
        },
      },
      "Strasbourg",
      "fr",
    );
    expect(result).toEqual({
      ok: true,
      row: {
        name: "Grande Mosquée de Strasbourg",
        category: "mosque",
        lat: "48.5731760",
        lng: "7.7371577",
        city: "Strasbourg",
        country_code: "FR",
        osm_ref: "way/151771572",
      },
    });
  });

  it("names unnamed places after their kind and street", () => {
    const result = osmElementToRow(
      {
        type: "node",
        id: 1,
        lat: 48.5,
        lon: 7.7,
        tags: { religion: "muslim", "addr:street": "Rue du Jeu" },
      },
      "Strasbourg",
      "FR",
    );
    expect(result.ok && result.row.name).toBe("Mosquée – Rue du Jeu");

    const blank = osmElementToRow(
      {
        type: "node",
        id: 5,
        lat: 46.2,
        lon: 5.2,
        tags: { religion: "muslim", name: " ", "name:fr": "Mosquée Ennour" },
      },
      "Bourg-en-Bresse",
      "FR",
    );
    expect(blank.ok && blank.row.name).toBe("Mosquée Ennour");
  });

  it("skips private places, other religions and objects without a position", () => {
    const base = { type: "node" as const, id: 2, lat: 48.5, lon: 7.7 };
    expect(
      osmElementToRow(
        { ...base, tags: { religion: "muslim", access: "private" } },
        "S",
        "FR",
      ),
    ).toEqual({ ok: false, ref: "node/2", reason: "private" });
    expect(
      osmElementToRow({ ...base, tags: { religion: "christian" } }, "S", "FR"),
    ).toEqual({ ok: false, ref: "node/2", reason: "not_muslim" });
    expect(
      osmElementToRow(
        { type: "relation", id: 3, tags: { religion: "muslim" } },
        "S",
        "FR",
      ),
    ).toEqual({ ok: false, ref: "relation/3", reason: "no_location" });
  });
});

describe("overpassToRows", () => {
  it("returns rows sorted by name and the skipped objects", () => {
    const { rows, skipped } = overpassToRows(
      [
        {
          type: "node",
          id: 1,
          lat: 1,
          lon: 1,
          tags: { religion: "muslim", name: "Zaouia" },
        },
        {
          type: "node",
          id: 2,
          lat: 1,
          lon: 1,
          tags: { religion: "muslim", name: "Annour" },
        },
        { type: "node", id: 3, tags: { religion: "muslim" } },
      ],
      { countryCode: "FR", city: "Strasbourg" },
    );
    expect(rows.map((r) => r.name)).toEqual(["Annour", "Zaouia"]);
    expect(skipped).toEqual([{ ref: "node/3", reason: "no_location" }]);
  });
});

describe("country import", () => {
  it("asks for the municipality of every place, inside an optional box", () => {
    const q = overpassCountryQuery("FR", [41, -5, 51, 9]);
    expect(q).toContain("(area.country)(41,-5,51,9)->.all;");
    expect(q).toContain("is_in");
    expect(q).toContain('["admin_level"="8"]');
  });

  it("splits a box into a grid", () => {
    const tiles = splitBbox([40, 0, 50, 9], 2, 3);
    expect(tiles).toHaveLength(6);
    expect(tiles[0]).toEqual([40, 0, 45, 3]);
    expect(tiles[5]).toEqual([45, 6, 50, 9]);
  });

  it("reads each place's municipality and drops tile-border duplicates", () => {
    const place = (id: number) => ({
      type: "node" as const,
      id,
      lat: 48,
      lon: 7,
      tags: { religion: "muslim", name: `P${id}` },
    });
    const area = (name: string) => ({
      type: "area" as const,
      id: 1,
      tags: { name },
    });
    const { elements, cityByRef } = withMunicipalities([
      place(1),
      area("Talence"),
      area("Ignored"),
      place(2),
      place(1),
      area("Talence"),
    ]);
    expect(elements.map((e) => e.id)).toEqual([1, 2]);
    expect(cityByRef).toEqual(new Map([["node/1", "Talence"]]));
  });

  it("uses the municipality, else addr:city, and skips places outside the box", () => {
    const { rows, skipped } = overpassToRows(
      [
        {
          type: "node",
          id: 1,
          lat: 44.8,
          lon: -0.6,
          tags: { religion: "muslim", name: "Bb" },
        },
        {
          type: "node",
          id: 2,
          lat: 44.8,
          lon: -0.6,
          tags: { religion: "muslim", name: "Aa", "addr:city": "Pessac" },
        },
        {
          type: "node",
          id: 3,
          lat: 44.8,
          lon: -0.6,
          tags: { religion: "muslim", name: "Cc" },
        },
        {
          type: "node",
          id: 4,
          lat: -21,
          lon: 55.5,
          tags: { religion: "muslim", name: "Réunion" },
        },
      ],
      {
        countryCode: "FR",
        cityByRef: new Map([["node/1", "Bordeaux"]]),
        bbox: [41.3, -5.2, 51.1, 9.6],
      },
    );
    // Sorted by city, then name; no city sorts first.
    expect(rows.map((r) => [r.city, r.name])).toEqual([
      [undefined, "Cc"],
      ["Bordeaux", "Bb"],
      ["Pessac", "Aa"],
    ]);
    expect(skipped).toEqual([{ ref: "node/4", reason: "out_of_area" }]);
  });

  it("cuts rows into files of at most 500", () => {
    const rows = Array.from({ length: 1001 }, (_, i) => ({ name: `P${i}` }));
    expect(chunkRows(rows).map((c) => c.length)).toEqual([500, 500, 1]);
  });
});
