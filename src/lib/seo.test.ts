import { describe, expect, it } from "vitest";
import { placeJsonLd } from "./places/json-ld";
import type { PlaceDetail } from "./places/schema";
import { jsonLdString, languageAlternates, slugify } from "./seo";

describe("languageAlternates", () => {
  it("gives the canonical URL and one hreflang link per language", () => {
    const alt = languageAlternates("tr", "/about");
    expect(alt.canonical).toBe("https://sabil.miraczor.dev/tr/about");
    expect(alt.languages).toEqual({
      fr: "https://sabil.miraczor.dev/fr/about",
      tr: "https://sabil.miraczor.dev/tr/about",
      en: "https://sabil.miraczor.dev/en/about",
      "x-default": "https://sabil.miraczor.dev/fr/about",
    });
  });

  it("handles the home page", () => {
    expect(languageAlternates("en").canonical).toBe(
      "https://sabil.miraczor.dev/en",
    );
  });
});

describe("slugify", () => {
  it.each([
    ["Strasbourg", "strasbourg"],
    ["Illkirch-Graffenstaden", "illkirch-graffenstaden"],
    ["Schiltigheim ", "schiltigheim"],
    ["Saint-Étienne", "saint-etienne"],
    ["Çağlayan Işıklı", "caglayan-isikli"],
    ["Mœurs & Œuvre", "moeurs-oeuvre"],
  ])("%s → %s", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });
});

describe("jsonLdString", () => {
  it("cannot close the script tag", () => {
    expect(jsonLdString({ name: "</script><script>x" })).not.toContain("<");
  });
});

const place: PlaceDetail = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "grande-mosquee",
  name: "Grande Mosquée",
  category: "mosque",
  lng: 7.76,
  lat: 48.57,
  address: "1 rue de la Démo",
  city: "Strasbourg",
  country_code: "FR",
  timezone: "Europe/Paris",
  wudu: "full",
  women_section: "separate",
  capacity: "xl",
  hours_type: "custom",
  directions: null,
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
  is_open: null,
  is_stale: false,
  hours: [{ weekday: 4, opens: "12:00", closes: "14:30" }],
  photos: [],
};

describe("placeJsonLd", () => {
  const url = "https://sabil.miraczor.dev/fr/place/x";
  const photo = (path: string) => `https://img/${path}`;

  it("describes a mosque with geo, address and opening hours", () => {
    const data = placeJsonLd(place, url, photo);
    expect(data["@type"]).toBe("Mosque");
    expect(data.geo).toEqual({
      "@type": "GeoCoordinates",
      latitude: 48.57,
      longitude: 7.76,
    });
    expect(data.address).toEqual({
      "@type": "PostalAddress",
      streetAddress: "1 rue de la Démo",
      addressLocality: "Strasbourg",
      addressCountry: "FR",
    });
    expect(data.openingHoursSpecification).toEqual([
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: "https://schema.org/Friday",
        opens: "12:00",
        closes: "14:30",
      },
    ]);
    expect(data).not.toHaveProperty("image");
  });

  it("uses PlaceOfWorship for other categories and handles 24/7 and photos", () => {
    const data = placeJsonLd(
      {
        ...place,
        category: "restaurant_cafe",
        hours_type: "always",
        address: null,
        city: null,
        photos: [
          { id: place.id, storage_path: "a/b.webp", width: 1, height: 1 },
        ],
      },
      url,
      photo,
    );
    expect(data["@type"]).toBe("PlaceOfWorship");
    expect(data).not.toHaveProperty("address");
    expect(data.image).toEqual(["https://img/a/b.webp"]);
    expect(data.openingHoursSpecification?.[0].dayOfWeek).toHaveLength(7);
  });

  it("leaves out unknown hours", () => {
    const data = placeJsonLd({ ...place, hours_type: "unknown" }, url, photo);
    expect(data).not.toHaveProperty("openingHoursSpecification");
  });
});
