import { describe, expect, it } from "vitest";
import {
  addressFromTags,
  categoryFromTags,
  osmElementToRow,
  overpassQuery,
  overpassToRows,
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
      "Strasbourg",
      "FR",
    );
    expect(rows.map((r) => r.name)).toEqual(["Annour", "Zaouia"]);
    expect(skipped).toEqual([{ ref: "node/3", reason: "no_location" }]);
  });
});
