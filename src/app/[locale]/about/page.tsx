import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageShell } from "@/components/page-shell";
import { Section } from "@/components/static/text-blocks";
import { routing } from "@/i18n/routing";
import { amiriArabic } from "@/lib/fonts";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/about">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "About" });
  return pageMetadata({
    locale,
    path: "/about",
    title: t("title"),
    description: t("description"),
  });
}

export default async function AboutPage({
  params,
}: PageProps<"/[locale]/about">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("About");
  const s = (
    key: "what" | "name" | "principles" | "contribute" | "data" | "contact",
  ) => (
    <Section
      id={key}
      title={t(`sections.${key}.title`)}
      body={t.raw(`sections.${key}.body`) as string}
    />
  );

  return (
    <PageShell title={t("title")}>
      {s("what")}
      {s("name")}
      {/* SPEC 1.2.1: the hadith, in Arabic and in the reader's language. */}
      <figure
        aria-labelledby="hadith-title"
        className="flex flex-col gap-3 rounded-2xl bg-primary/5 p-5"
      >
        <h2 id="hadith-title" className="text-lg font-semibold">
          {t("hadithTitle")}
        </h2>
        <blockquote className="flex flex-col gap-3">
          <p
            lang="ar"
            dir="rtl"
            className={`${amiriArabic.className} text-2xl leading-loose`}
          >
            {t("hadithArabic")}
          </p>
          <p className="leading-relaxed italic">{t("hadithTranslation")}</p>
        </blockquote>
        <figcaption className="text-sm text-muted-foreground">
          {t("hadithSource")}
        </figcaption>
      </figure>
      {s("principles")}
      {s("contribute")}
      {s("data")}
      {s("contact")}
    </PageShell>
  );
}
