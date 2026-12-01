import { describe, expect, it } from "vitest";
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
