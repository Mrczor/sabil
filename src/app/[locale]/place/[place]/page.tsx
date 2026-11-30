import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { PlaceFromLocation } from "@/components/places/place-from-location";
import { PlaceDetailView } from "@/components/places/place-detail-view";
import { routing } from "@/i18n/routing";
import { APP_NAME } from "@/lib/constants";
import {
  fetchPlaceDetail,
  fetchStaticPlacePaths,
  parsePlaceParam,
} from "@/lib/places/api";

export const dynamicParams = false;

/**
 * Always-present placeholder page: a static export needs at least one path, and it
 * doubles as the client-side renderer for places added after the last build.
 */
const PLACEHOLDER = "new";

// One request per build instead of one per page and locale.
let pathsPromise: ReturnType<typeof fetchStaticPlacePaths> | undefined;
const getPaths = () => (pathsPromise ??= fetchStaticPlacePaths());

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
}: PageProps<"/[locale]/place/[place]">): Promise<Metadata> {
  const { place } = await params;
  if (place === PLACEHOLDER) return { robots: { index: false } };
  const detail = await loadPlace(place);
  if (!detail) return {};
  return {
    title: `${detail.name} · ${APP_NAME}`,
    description:
      [detail.address, detail.city].filter(Boolean).join(", ") || undefined,
  };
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
  return <PlaceDetailView id={id} initialData={detail ?? undefined} />;
}
