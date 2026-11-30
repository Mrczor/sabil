import { describe, expect, it } from "vitest";
import { detailToDraft, diffDraft, toCommunityErrorKey } from "./community";
import type { PlaceDetail } from "./schema";

const PLACE: PlaceDetail = {
  id: "00000000-0000-4000-8000-000000000004",
  slug: "restaurant",
  name: "Restaurant de démo",
  category: "restaurant_cafe",
  lng: 7.748,
  lat: 48.582,
  address: "8 rue Exemple",
  city: "Strasbourg",
  country_code: "FR",
  timezone: "Europe/Paris",
  wudu: "sink_only",
  women_section: "shared",
  capacity: "xs",
  hours_type: "custom",
  directions: { fr: "Au sous-sol" },
  notes: null,
  status: "verified",
  confirm_count: 3,
  last_confirmed_at: null,
  avg_cleanliness: null,
  avg_accessibility: null,
  avg_safety: null,
  rating_count: 0,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  created_by_name: null,
  is_open: true,
  is_stale: false,
  hours: [
    { weekday: 0, opens: "11:00", closes: "23:00" },
    { weekday: 4, opens: "11:00", closes: "01:00" },
  ],
  photos: [],
};

describe("detailToDraft", () => {
  it("fills the edit form from a place", () => {
    const draft = detailToDraft(PLACE);
    expect(draft).toMatchObject({
      name: "Restaurant de démo",
      category: "restaurant_cafe",
      notes: "",
      directions: { fr: "Au sous-sol", tr: "", en: "" },
      not_private_home: true,
    });
    expect(draft.hours).toHaveLength(2);
  });
});

describe("diffDraft", () => {
  const original = detailToDraft(PLACE);

  it("is empty when nothing changed", () => {
    expect(diffDraft(original, { ...original })).toEqual({});
  });

  it("sends only the changed fields", () => {
    expect(
      diffDraft(original, {
        ...original,
        notes: "Nouvelle note",
        wudu: "full",
      }),
    ).toEqual({ notes: "Nouvelle note", wudu: "full" });
  });

  it("sends the whole directions object when one language changes", () => {
    expect(
      diffDraft(original, {
        ...original,
        directions: { ...original.directions, tr: "Alt kat" },
      }),
    ).toEqual({ directions: { fr: "Au sous-sol", tr: "Alt kat", en: null } });
  });

  it("ignores tiny pin moves but sends real ones", () => {
    expect(
      diffDraft(original, { ...original, lng: original.lng + 0.000001 }),
    ).toEqual({});
    expect(
      diffDraft(original, { ...original, lat: original.lat + 0.001 }),
    ).toMatchObject({
      lng: 7.748,
      lat: 48.583,
    });
  });

  it("compares opening hours regardless of order", () => {
    expect(
      diffDraft(original, {
        ...original,
        hours: [...original.hours].reverse(),
      }),
    ).toEqual({});
    expect(
      diffDraft(original, {
        ...original,
        hours: [
          ...original.hours,
          { weekday: 6, opens: "12:00", closes: "18:00" },
        ],
      }),
    ).toHaveProperty("hours");
  });
});

describe("toCommunityErrorKey", () => {
  it("maps database error messages to translation keys", () => {
    expect(toCommunityErrorKey("already_confirmed")).toBe("already_confirmed");
    expect(toCommunityErrorKey("own_place")).toBe("own_place");
    expect(toCommunityErrorKey("something else")).toBe("generic");
  });
});
