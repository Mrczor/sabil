"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { buttonVariants } from "@/components/ui/button";
import { LOCALE_STORAGE_KEY } from "@/lib/constants";
import { cn } from "@/lib/utils";

function rememberLocale(locale: string) {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Storage can be blocked (private mode); the URL still carries the locale.
  }
}

export function LocaleSwitcher() {
  const t = useTranslations("LocaleSwitcher");
  const current = useLocale();
  const pathname = usePathname();

  return (
    <nav aria-label={t("label")} className="flex flex-wrap gap-2">
      {routing.locales.map((locale) => {
        const active = locale === current;
        return (
          <Link
            key={locale}
            href={pathname}
            locale={locale}
            hrefLang={locale}
            lang={locale}
            aria-current={active ? "page" : undefined}
            onClick={() => rememberLocale(locale)}
            className={cn(
              buttonVariants({ variant: active ? "default" : "outline" }),
              "h-11 min-w-11 px-4",
            )}
          >
            {t(`names.${locale}`)}
          </Link>
        );
      })}
    </nav>
  );
}
