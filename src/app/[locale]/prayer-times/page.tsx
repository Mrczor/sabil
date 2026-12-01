import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PrayerTimesScreen } from "@/components/prayer/prayer-times-screen";
import { routing } from "@/i18n/routing";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/prayer-times">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Prayer" });
  return pageMetadata({ locale, path: "/prayer-times", title: t("title") });
}

export default async function Page({
  params,
}: PageProps<"/[locale]/prayer-times">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return <PrayerTimesScreen />;
}
