import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EditPlaceScreen } from "@/components/places/edit-place-screen";
import { PlaceFromLocation } from "@/components/places/place-from-location";
import { routing } from "@/i18n/routing";
import { APP_NAME } from "@/lib/constants";
import { fetchStaticPlacePaths, parsePlaceParam } from "@/lib/places/api";

export const dynamicParams = false;

/** See ../page.tsx: "new" is the placeholder; newer places use the 404 fallback. */
const PLACEHOLDER = "new";

let pathsPromise: ReturnType<typeof fetchStaticPlacePaths> | undefined;
const getPaths = () => (pathsPromise ??= fetchStaticPlacePaths());

// URL is /{locale}/place/{id}/edit (SPEC 8.1): the id alone, without the slug.
export async function generateStaticParams() {
  const paths = await getPaths();
  return [{ place: PLACEHOLDER }, ...paths.map((p) => ({ place: p.id }))];
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/place/[place]/edit">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Edit" });
  return { title: `${t("title")} · ${APP_NAME}`, robots: { index: false } };
}

export default async function EditPage({
  params,
}: PageProps<"/[locale]/place/[place]/edit">) {
  const { locale, place } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  if (place === PLACEHOLDER) return <PlaceFromLocation />;
  const id = parsePlaceParam(place);
  if (!id) notFound();
  return <EditPlaceScreen id={id} />;
}
