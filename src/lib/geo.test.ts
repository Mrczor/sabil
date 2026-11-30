import { describe, expect, it } from "vitest";
import { distanceMeters, distanceParts, roundBbox } from "./geo";
import { detectMapsPlatform, directionsUrl } from "./directions";

describe("distanceMeters", () => {
  it("is about 5.1 km from Strasbourg cathedral to Kehl station", () => {
    const d = distanceMeters(
      { lat: 48.5818, lng: 7.7509 },
      { lat: 48.577, lng: 7.82 },
    );
    expect(d).toBeGreaterThan(5000);
    expect(d).toBeLessThan(5200);
  });

  it("is zero for the same point", () => {
    expect(
      distanceMeters({ lat: 48.5, lng: 7.7 }, { lat: 48.5, lng: 7.7 }),
    ).toBe(0);
  });
});

describe("roundBbox", () => {
  it("rounds outward to 3 decimals so the area never shrinks", () => {
    expect(
      roundBbox({
        minLng: 7.75219,
        minLat: 48.57341,
        maxLng: 7.80001,
        maxLat: 48.6,
      }),
    ).toEqual({
      minLng: 7.752,
      minLat: 48.573,
      maxLng: 7.801,
      maxLat: 48.6,
    });
  });
});

describe("distanceParts", () => {
  it("uses metres rounded to 10 below 1 km and km with one decimal above", () => {
    expect(distanceParts(3)).toEqual({ value: 10, unit: "meter" });
    expect(distanceParts(624)).toEqual({ value: 620, unit: "meter" });
    expect(distanceParts(1249)).toEqual({ value: 1.2, unit: "kilometer" });
  });
});

describe("directions", () => {
  it("picks the maps app from the user agent", () => {
    expect(
      detectMapsPlatform(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
      ),
    ).toBe("apple");
    expect(detectMapsPlatform("Mozilla/5.0 (Linux; Android 15; Pixel 9)")).toBe(
      "google",
    );
    expect(
      detectMapsPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"),
    ).toBe("osm");
  });

  it("sends only the destination", () => {
    const point = { lat: 48.5737, lng: 7.7605 };
    expect(directionsUrl(point, "google")).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=48.5737%2C7.7605",
    );
    expect(directionsUrl(point, "apple", "Mosquée")).toBe(
      "https://maps.apple.com/?daddr=48.5737%2C7.7605&q=Mosqu%C3%A9e",
    );
    expect(directionsUrl(point, "osm")).toContain("route=%3B48.5737%2C7.7605");
  });
});
