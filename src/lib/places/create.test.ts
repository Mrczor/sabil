import { describe, expect, it } from "vitest";
import { formatAddress } from "@/lib/geocode";
import { containsLink } from "@/lib/text";
import {
  draftSchema,
  emptyDraft,
  toCreateErrorKey,
  toCreatePayload,
  type PlaceDraft,
} from "./create";

const validDraft = (): PlaceDraft => ({
  ...emptyDraft(),
  name: "  Salle de prière test  ",
  category: "musalla",
  not_private_home: true,
});

describe("containsLink (same examples as the SQL tests)", () => {
  it("detects links", () => {
    expect(containsLink("see https://spam.example")).toBe(true);
    expect(containsLink("visit www.spam")).toBe(true);
    expect(containsLink("buy at cheap-stuff.com now")).toBe(true);
  });
  it("allows normal text", () => {
    expect(
      containsLink("Au sous-sol, porte de droite. Plus d'info au comptoir."),
    ).toBe(false);
    expect(containsLink("Kat 2, oda 204")).toBe(false);
    expect(containsLink("")).toBe(false);
  });
});

describe("draftSchema", () => {
  it("accepts a minimal valid draft", () => {
    expect(draftSchema.safeParse(validDraft()).success).toBe(true);
  });

  it("returns translation keys as messages", () => {
    const result = draftSchema.safeParse({
      ...emptyDraft(),
      name: "x",
      notes: "a".repeat(1001),
    });
    expect(result.success).toBe(false);
    const messages = Object.fromEntries(
      (result.error?.issues ?? []).map((i) => [i.path.join("."), i.message]),
    );
    expect(messages).toMatchObject({
      name: "nameLength",
      category: "categoryRequired",
      not_private_home: "notPrivateHomeRequired",
      notes: "tooLong:1000",
    });
  });

  it("rejects links and equal opening/closing times", () => {
    const result = draftSchema.safeParse({
      ...validDraft(),
      directions: { fr: "voir www.spam", tr: "", en: "" },
      hours_type: "custom",
      hours: [{ weekday: 0, opens: "10:00", closes: "10:00" }],
    });
    const messages = (result.error?.issues ?? []).map((i) => i.message);
    expect(messages).toContain("noLinks");
    expect(messages).toContain("hoursInvalid");
  });
});

describe("toCreatePayload", () => {
  it("trims text, drops empty values and only sends hours for 'custom'", () => {
    const payload = toCreatePayload({
      ...validDraft(),
      lng: 7.752123456,
      lat: 48.573456789,
      directions: { fr: " Porte bleue ", tr: "", en: "  " },
    });
    expect(payload).toMatchObject({
      name: "Salle de prière test",
      category: "musalla",
      lng: 7.752123,
      lat: 48.573457,
      address: null,
      notes: null,
      hours: [],
      directions: { fr: "Porte bleue", tr: null, en: null },
      not_private_home: true,
    });
  });
});

describe("toCreateErrorKey", () => {
  it("maps database error messages to translation keys", () => {
    expect(toCreateErrorKey("rate_limited")).toBe("rate_limited");
    expect(toCreateErrorKey("contains_link")).toBe("contains_link");
    expect(
      toCreateErrorKey("duplicate key value violates unique constraint"),
    ).toBe("generic");
    expect(toCreateErrorKey(undefined)).toBe("generic");
  });
});

describe("formatAddress", () => {
  it("builds a short address from Nominatim parts", () => {
    expect(
      formatAddress({
        house_number: "12",
        road: "Rue du Jeu-des-Enfants",
        postcode: "67000",
        city: "Strasbourg",
        country_code: "fr",
      }),
    ).toEqual({
      address: "12 Rue du Jeu-des-Enfants, 67000 Strasbourg",
      city: "Strasbourg",
      countryCode: "FR",
    });
    expect(formatAddress({ village: "Kehl", country_code: "de" })).toEqual({
      address: "Kehl",
      city: "Kehl",
      countryCode: "DE",
    });
  });
});
