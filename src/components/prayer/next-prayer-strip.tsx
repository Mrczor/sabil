"use client";

import { Clock, Footprints } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { LngLat } from "@/lib/geo";
import { usePrayerPreferences } from "@/lib/prayer/settings";
import { minutesBetween, prayerWindow } from "@/lib/prayer/times";
import { useNow } from "@/lib/use-now";
import { usePrayerFormat } from "./use-prayer-format";

/** "Next prayer: Asr – 14:52 (in 38 min)" on the map screen (SPEC 8.2, 9.2, 9.3). */
export function NextPrayerStrip({
  point,
  reachableActive,
  onShowReachable,
}: {
  /** The user's position if shared, otherwise the chosen prayer place. */
  point?: LngLat | null;
  reachableActive: boolean;
  onShowReachable: () => void;
}) {
  const t = useTranslations("Prayer");
  const now = useNow();
  const preferences = usePrayerPreferences();
  const { name, time, duration } = usePrayerFormat();
  if (!now) return null;

  const w = prayerWindow(now, point ?? preferences.point, preferences.settings);
  const minutesLeft = w.currentEndsAt
    ? minutesBetween(now, w.currentEndsAt)
    : null;
  // SPEC 9.3: suggest the filter when less than 10 minutes are left.
  const endsSoon =
    w.current !== null && minutesLeft !== null && minutesLeft < 10;

  return (
    <div className="pointer-events-auto flex flex-col gap-1.5">
      <Link
        href="/prayer-times"
        className="flex min-h-11 items-center gap-2 self-start rounded-full bg-background/95 px-4 py-2 text-sm shadow-md"
      >
        <Clock aria-hidden="true" className="size-4 shrink-0 text-primary" />
        <span>
          <span className="text-muted-foreground">{`${t("stripLabel")}: `}</span>
          <span className="font-medium">
            {t("strip", {
              prayer: name(w.next),
              time: time(w.nextAt),
              remaining: t("remaining", {
                duration: duration(minutesBetween(now, w.nextAt)),
              }),
            })}
          </span>
        </span>
      </Link>
      {endsSoon && w.current && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 self-start rounded-xl bg-background/95 px-3 py-2 text-sm shadow-md"
        >
          <span>
            {t("endsSoon", {
              prayer: name(w.current),
              duration: duration(minutesLeft ?? 0),
            })}
          </span>
          {!reachableActive && (
            <button
              type="button"
              onClick={onShowReachable}
              className="inline-flex min-h-11 items-center gap-1 font-medium text-primary underline underline-offset-4"
            >
              <Footprints aria-hidden="true" className="size-4" />
              {t("showReachable")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
