import { afterEach, describe, expect, it, vi } from "vitest";
import { countryLanguage, reverseGeocode } from "./geocode";

afterEach(() => vi.unstubAllGlobals());

/** Fake Nominatim: the city name depends on the requested language. */
function stubNominatim() {
  const languages: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const language = new URL(url).searchParams.get("accept-language") ?? "";
      languages.push(language);
      const city = language === "tr" ? "Strazburg" : "Strasbourg";
      return new Response(
        JSON.stringify({
          place_id: 1,
          lat: "48.58",
          lon: "7.75",
          display_name: city,
          address: { road: "Rue X", city, country_code: "fr" },
        }),
      );
    }),
  );
  return languages;
}

describe("reverseGeocode", () => {
  it("stores the address in the country's language, not the user's", async () => {
    const languages = stubNominatim();
    const result = await reverseGeocode({ lat: 48.58, lng: 7.75 }, "tr");
    expect(result?.city).toBe("Strasbourg");
    expect(languages).toEqual(["tr", "fr"]);
  });

  it("asks only once when the user already speaks the country's language", async () => {
    const languages = stubNominatim();
    const result = await reverseGeocode({ lat: 48.5801, lng: 7.7501 }, "fr");
    expect(result?.city).toBe("Strasbourg");
    expect(languages).toEqual(["fr"]);
  });
});

describe("countryLanguage", () => {
  it("knows the pilot countries and ignores unknown ones", () => {
    expect(countryLanguage("fr")).toBe("fr");
    expect(countryLanguage("DE")).toBe("de");
    expect(countryLanguage("ZZ")).toBeNull();
  });
});
