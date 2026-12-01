import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { PlaceFromLocation } from "@/components/places/place-from-location";
import { PlaceDetailView } from "@/components/places/place-detail-view";
import { routing } from "@/i18n/routing";
import { fetchCityPages } from "@/lib/places/cities";
import { pageMetadata } from "@/lib/metadata";
import { publicPhotoUrl } from "@/lib/photos/upload";
import {
  fetchPlaceDetail,
  fetchStaticPlacePaths,
  parsePlaceParam,
} from "@/lib/places/api";
import { placeJsonLd } from "@/lib/places/json-ld";
import { jsonLdString, localizedUrl, slugify } from "@/lib/seo";

export const dynamicParams = false;

/**
 * Always-present placeholder page: a static export needs at least one path, and it
 * doubles as the client-side renderer for places added after the last build.
 */
const PLACEHOLDER = "new";

// One request per build instead of one per page and locale.
let pathsPromise: ReturnType<typeof fetchStaticPlacePaths> | undefined;
const getPaths = () => (pathsPromise ??= fetchStaticPlacePaths());
let citiesPromise: ReturnType<typeof fetchCityPages> | undefined;
const getCities = () => (citiesPromise ??= fetchCityPages());

export async function generateStaticParams() {
  const paths = await getPaths();
  return [
    { place: PLACEHOLDER },
    ...paths.map((p) => ({ place: `${p.id}-${p.slug}` })),
  ];
}

async function loadPlace(param: string) {
  const id = parsePlaceParam(param);
  if (!id) return null;
  try {
    return await fetchPlaceDetail(id);
  } catch (error) {
    console.warn(`[build] could not load place ${id}:`, error);
    return null;
  }
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/place/[place]">) {
  const { locale, place } = await params;
  if (place === PLACEHOLDER || !hasLocale(routing.locales, locale))
    return { robots: { index: false } };
  const detail = await loadPlace(place);
  if (!detail) return {};
  return pageMetadata({
    locale,
    // Canonical uses the current slug, even if the URL used an old one.
    path: `/place/${detail.id}-${detail.slug}`,
    title: detail.name,
    description:
      [detail.address, detail.city].filter(Boolean).join(", ") || undefined,
  });
}

export default async function PlacePage({
  params,
}: PageProps<"/[locale]/place/[place]">) {
  const { locale, place } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  if (place === PLACEHOLDER) return <PlaceFromLocation />;

  const id = parsePlaceParam(place);
  if (!id) notFound();
  const detail = await loadPlace(place);
  if (!detail) return <PlaceDetailView id={id} />;

  // Link to the city page only if it exists in this build.
  const citySlug = detail.city ? slugify(detail.city) : "";
  const cityPage = (await getCities()).find((c) => c.slug === citySlug);
  const url = localizedUrl(locale, `/place/${detail.id}-${detail.slug}`);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdString(placeJsonLd(detail, url, publicPhotoUrl)),
        }}
      />
      <PlaceDetailView
        id={id}
        initialData={detail}
        city={
          cityPage ? { slug: cityPage.slug, name: cityPage.city } : undefined
        }
      />
    </>
  );
}
