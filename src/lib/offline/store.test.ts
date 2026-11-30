import { describe, expect, it } from "vitest";
import { DEFAULT_FILTERS } from "@/lib/places/filters";
import type { PlacePin } from "@/lib/places/schema";
import {
  filtersKey,
  isNetworkError,
  matchesFilters,
  pinsFromAreas,
  type SavedArea,
} from "./store";

const pin = (
  id: string,
  lng: number,
  lat: number,
  extra: Partial<PlacePin> = {},
): PlacePin => ({
  id,
  slug: id,
  name: id,
  category: "mosque",
  lng,
  lat,
  status: "verified",
  wudu: "full",
  women_section: "separate",
  capacity: "m",
  is_open: true,
  is_stale: false,
  ...extra,
});
const BOX = { minLng: 7.7, minLat: 48.5, maxLng: 7.8, maxLat: 48.6 };

describe("pinsFromAreas (offline map data)", () => {
  const areas: SavedArea[] = [
    {
      bbox: BOX,
      filtersKey: "",
      savedAt: 1000,
      pins: [pin("a", 7.75, 48.55, { name: "old" }), pin("far", 8.5, 48.55)],
    },
    {
      bbox: BOX,
      filtersKey: "",
      savedAt: 2000,
      pins: [pin("a", 7.75, 48.55, { name: "new" }), pin("b", 7.71, 48.51)],
    },
  ];

  it("merges saved areas, keeps the newest copy and only what is inside the view", () => {
    const { pins, savedAt } = pinsFromAreas(areas, BOX, DEFAULT_FILTERS);
    expect(pins.map((p) => p.id).sort()).toEqual(["a", "b"]);
    expect(pins.find((p) => p.id === "a")?.name).toBe("new");
    expect(savedAt).toBe(2000);
  });

  it("returns nothing when nothing was saved", () => {
    expect(pinsFromAreas([], BOX, DEFAULT_FILTERS)).toEqual({
      pins: [],
      savedAt: null,
    });
  });
});

describe("matchesFilters (same rules as the server)", () => {
  it("applies the visible filters to saved places", () => {
    expect(
      matchesFilters(pin("x", 0, 0, { status: "closed" }), DEFAULT_FILTERS),
    ).toBe(false);
    expect(
      matchesFilters(pin("x", 0, 0, { status: "closed" }), {
        ...DEFAULT_FILTERS,
        includeClosed: true,
      }),
    ).toBe(true);
    expect(
      matchesFilters(pin("x", 0, 0, { status: "unverified" }), {
        ...DEFAULT_FILTERS,
        verifiedOnly: true,
      }),
    ).toBe(false);
    expect(
      matchesFilters(pin("x", 0, 0, { wudu: "sink_only" }), {
        ...DEFAULT_FILTERS,
        wudu: "full",
      }),
    ).toBe(false);
    expect(
      matchesFilters(pin("x", 0, 0, { wudu: "sink_only" }), {
        ...DEFAULT_FILTERS,
        wudu: "any",
      }),
    ).toBe(true);
    expect(
      matchesFilters(pin("x", 0, 0, { women_section: "none" }), {
        ...DEFAULT_FILTERS,
        women: true,
      }),
    ).toBe(false);
    expect(
      matchesFilters(pin("x", 0, 0), {
        ...DEFAULT_FILTERS,
        categories: ["hospital"],
      }),
    ).toBe(false);
    expect(
      matchesFilters(pin("x", 0, 0, { is_open: null }), {
        ...DEFAULT_FILTERS,
        openNow: true,
      }),
    ).toBe(false);
  });

  it("ignores the device-only 'reachable' filter in the storage key", () => {
    expect(filtersKey({ ...DEFAULT_FILTERS, reachable: true })).toBe(
      filtersKey(DEFAULT_FILTERS),
    );
  });
});

describe("isNetworkError", () => {
  it("recognises lost connections, not server refusals", () => {
    expect(isNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkError({ message: "TypeError: Load failed" })).toBe(true);
    expect(isNetworkError({ message: "rate_limited" })).toBe(false);
  });
});
