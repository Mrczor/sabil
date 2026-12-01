import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { fetchStaticPlacePaths } from "@/lib/places/api";
import { fetchCityPages } from "@/lib/places/cities";
import { languageAlternates } from "@/lib/seo";

// Static export: generated once per build (the nightly build refreshes it, SPEC 2.1).
export const dynamic = "force-static";

const STATIC_PATHS = ["", "/prayer-times", "/about", "/guidelines", "/privacy"];

/** Every public page × language, with hreflang alternates (SPEC 8.1). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [places, cities] = await Promise.all([
    fetchStaticPlacePaths(),
    fetchCityPages(),
  ]);

  const pages: { path: string; lastModified?: string }[] = [
    ...STATIC_PATHS.map((path) => ({ path })),
    ...cities
      .filter((c) => c.place_count > 0)
      .map((c) => ({ path: `/city/${c.slug}`, lastModified: c.updated_at })),
    ...places.map((p) => ({
      path: `/place/${p.id}-${p.slug}`,
      lastModified: p.updated_at,
    })),
  ];

  return pages.flatMap(({ path, lastModified }) => {
    const { languages } = languageAlternates(routing.defaultLocale, path);
    const alternates = Object.fromEntries(
      Object.entries(languages ?? {}).filter(([l]) => l !== "x-default"),
    ) as Record<string, string>;
    return routing.locales.map((locale) => ({
      url: alternates[locale],
      ...(lastModified && { lastModified }),
      alternates: { languages: alternates },
    }));
  });
}
