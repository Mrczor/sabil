import type { PlaceDetail } from "./schema";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
].map((day) => `https://schema.org/${day}`);

type OpeningHoursSpecification = {
  "@type": "OpeningHoursSpecification";
  dayOfWeek: string | string[];
  opens: string;
  closes: string;
};

function openingHours(
  place: Pick<PlaceDetail, "hours_type" | "hours">,
): OpeningHoursSpecification[] | undefined {
  if (place.hours_type === "always") {
    return [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: DAYS,
        opens: "00:00",
        closes: "23:59",
      },
    ];
  }
  if (place.hours_type !== "custom" || place.hours.length === 0)
    return undefined;
  return place.hours.map((range) => ({
    "@type": "OpeningHoursSpecification",
    dayOfWeek: DAYS[range.weekday],
    opens: range.opens,
    // schema.org has no "past midnight": closes < opens is understood that way.
    closes: range.closes,
  }));
}

/**
 * schema.org data for a place page (SPEC 8.1): Mosque for mosques, the more
 * general PlaceOfWorship for every other kind of prayer space.
 */
export function placeJsonLd(
  place: PlaceDetail,
  url: string,
  photoUrl: (path: string) => string,
) {
  const hasAddress = Boolean(place.address || place.city);
  return {
    "@context": "https://schema.org",
    "@type": place.category === "mosque" ? "Mosque" : "PlaceOfWorship",
    "@id": url,
    name: place.name,
    url,
    publicAccess: true,
    isAccessibleForFree: true,
    geo: {
      "@type": "GeoCoordinates",
      latitude: place.lat,
      longitude: place.lng,
    },
    ...(hasAddress && {
      address: {
        "@type": "PostalAddress",
        ...(place.address && { streetAddress: place.address }),
        ...(place.city && { addressLocality: place.city }),
        ...(place.country_code && { addressCountry: place.country_code }),
      },
    }),
    ...(place.photos.length > 0 && {
      image: place.photos.map((photo) => photoUrl(photo.storage_path)),
    }),
    ...(openingHours(place) && {
      openingHoursSpecification: openingHours(place),
    }),
  };
}
