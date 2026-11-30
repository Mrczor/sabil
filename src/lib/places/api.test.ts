import { describe, expect, it } from "vitest";
import { CATEGORY_ICONS } from "@/components/places/category-icon";
import { matchPlacePathname, parsePlaceParam, placePath } from "./api";
import { CATEGORY_ICON_SVGS } from "./category-icon-svgs";
import { PLACE_CATEGORIES } from "./schema";

const ID = "00000000-0000-4000-8000-000000000001";
const LOCALES = ["fr", "tr", "en"];

describe("place URLs", () => {
  it("builds /place/{id}-{slug}", () => {
    expect(placePath({ id: ID, slug: "grande-mosquee" })).toBe(
      `/place/${ID}-grande-mosquee`,
    );
  });

  it("extracts the id whatever the slug is", () => {
    expect(parsePlaceParam(`${ID}-grande-mosquee`)).toBe(ID);
    expect(parsePlaceParam(ID)).toBe(ID);
    expect(parsePlaceParam(`${ID.toUpperCase()}-x`)).toBe(ID);
    expect(parsePlaceParam("not-a-uuid")).toBeNull();
  });

  it("recognises place and edit paths for the 404 fallback", () => {
    expect(matchPlacePathname(`/tr/place/${ID}-eski-ad`, LOCALES)).toEqual({
      locale: "tr",
      id: ID,
      view: "detail",
    });
    expect(matchPlacePathname(`/en/place/${ID}/`, LOCALES)).toEqual({
      locale: "en",
      id: ID,
      view: "detail",
    });
    expect(matchPlacePathname(`/fr/place/${ID}/edit`, LOCALES)).toEqual({
      locale: "fr",
      id: ID,
      view: "edit",
    });
    expect(matchPlacePathname(`/de/place/${ID}`, LOCALES)).toBeNull();
    expect(matchPlacePathname(`/fr/place/${ID}/delete`, LOCALES)).toBeNull();
    expect(matchPlacePathname("/fr/about", LOCALES)).toBeNull();
  });
});

describe("category icons", () => {
  it("has a map icon and a UI icon for every category", () => {
    for (const category of PLACE_CATEGORIES) {
      expect(CATEGORY_ICON_SVGS[category]).toMatch(/^<svg /);
      expect(CATEGORY_ICONS[category]).toBeDefined();
    }
  });
});
