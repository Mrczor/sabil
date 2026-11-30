"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useCallback } from "react";
import type { PrayerName } from "@/lib/prayer/times";

export function usePrayerFormat() {
  const t = useTranslations("Prayer");
  const format = useFormatter();
  const locale = useLocale();

  const name = useCallback((prayer: PrayerName) => t(`names.${prayer}`), [t]);

  /** 24-hour clock (SPEC 11), in the pilot region's time zone. */
  const time = useCallback(
    (date: Date) =>
      format.dateTime(date, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }),
    [format],
  );

  const duration = useCallback(
    (totalMinutes: number) => {
      const minutes = Math.max(0, totalMinutes);
      if (minutes < 60) return t("durationMinutes", { minutes });
      return t("durationHours", {
        hours: Math.floor(minutes / 60),
        minutes: minutes % 60,
      });
    },
    [t],
  );

  /** Islamic (Umm al-Qura) calendar date from the browser's Intl, no extra library. */
  const hijri = useCallback(
    (date: Date) => {
      try {
        return new Intl.DateTimeFormat(`${locale}-u-ca-islamic-umalqura`, {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Europe/Paris",
        }).format(date);
      } catch {
        return null;
      }
    },
    [locale],
  );

  return { name, time, duration, hijri, format };
}
