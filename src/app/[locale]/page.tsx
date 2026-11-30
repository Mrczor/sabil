import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { APP_NAME } from "@/lib/constants";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("HomePage");

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 px-6 py-12">
      <p className="text-sm font-medium tracking-wide text-primary uppercase">
        {APP_NAME}
      </p>
      <h1 className="text-4xl font-semibold tracking-tight">{t("hello")}</h1>
      <p className="text-lg">{t("tagline", { appName: APP_NAME })}</p>
      <p className="text-muted-foreground">{t("intro")}</p>
      <LocaleSwitcher />
    </main>
  );
}
