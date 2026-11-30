import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PrayerTimesScreen } from "@/components/prayer/prayer-times-screen";
import { routing } from "@/i18n/routing";
import { APP_NAME } from "@/lib/constants";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/prayer-times">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Prayer" });
  return { title: `${t("title")} · ${APP_NAME}` };
}

export default async function Page({
  params,
}: PageProps<"/[locale]/prayer-times">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return <PrayerTimesScreen />;
}
