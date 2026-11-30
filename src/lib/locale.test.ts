import { describe, expect, it } from "vitest";
import { detectLocale, getDirection, isLocale } from "./locale";

describe("detectLocale", () => {
  it("matches the primary language subtag", () => {
    expect(detectLocale(["tr-TR", "en-US"])).toBe("tr");
    expect(detectLocale(["en-GB"])).toBe("en");
    expect(detectLocale(["FR-be"])).toBe("fr");
  });

  it("skips unsupported languages and keeps browser order", () => {
    expect(detectLocale(["de-DE", "en-US", "tr"])).toBe("en");
  });

  it("falls back to French", () => {
    expect(detectLocale(["de-DE", "es"])).toBe("fr");
    expect(detectLocale([])).toBe("fr");
  });
});

describe("isLocale", () => {
  it("accepts only supported locales", () => {
    expect(isLocale("tr")).toBe(true);
    expect(isLocale("de")).toBe(false);
    expect(isLocale(null)).toBe(false);
  });
});

describe("getDirection", () => {
  it("is ltr for current locales and rtl for Arabic", () => {
    expect(getDirection("fr")).toBe("ltr");
    expect(getDirection("ar")).toBe("rtl");
  });
});
