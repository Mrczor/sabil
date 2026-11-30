"use client";

import { Footprints, MoonStar } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { LngLat } from "@/lib/geo";
import { usePrayerPreferences } from "@/lib/prayer/settings";
import { minutesBetween, prayerWindow } from "@/lib/prayer/times";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { usePrayerFormat } from "./use-prayer-format";

/** Current prayer window for the user's position or the chosen prayer place. */
function useNextPrayer(point?: LngLat | null) {
  const now = useNow();
  const preferences = usePrayerPreferences();
  if (!now) return null;
  const w = prayerWindow(now, point ?? preferences.point, preferences.settings);
  const minutesLeft = w.currentEndsAt
    ? minutesBetween(now, w.currentEndsAt)
    : null;
  return { now, w, minutesLeft };
}

/**
 * Next prayer time on the map screen (SPEC 8.2, 9.2): only the time is shown,
 * the full sentence ("Next prayer: Asr – 14:52 (in 38 min)") is its label.
 */
export function NextPrayerTime({
  point,
  className,
}: {
  point?: LngLat | null;
  className?: string;
}) {
  const t = useTranslations("Prayer");
  const { name, time, duration } = usePrayerFormat();
  const next = useNextPrayer(point);
  if (!next) return null;
  const { now, w } = next;
  const label = `${t("stripLabel")}: ${t("strip", {
    prayer: name(w.next),
    time: time(w.nextAt),
    remaining: t("remaining", {
      duration: duration(minutesBetween(now, w.nextAt)),
    }),
  })}`;

  return (
    <Link
      href="/prayer-times"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-soft ps-1.5 pe-4 text-soft-foreground shadow-md ring-1 ring-black/5 outline-none hover:brightness-[0.97] focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground"
      >
        <MoonStar className="size-4" />
      </span>
      <span className="text-base font-semibold tabular-nums">
        {time(w.nextAt)}
      </span>
    </Link>
  );
}

/** SPEC 9.3: when less than 10 minutes are left, offer the "reachable" filter. */
export function PrayerEndsSoon({
  point,
  reachableActive,
  onShowReachable,
}: {
  point?: LngLat | null;
  reachableActive: boolean;
  onShowReachable: () => void;
}) {
  const t = useTranslations("Prayer");
  const { name, duration } = usePrayerFormat();
  const next = useNextPrayer(point);
  if (!next) return null;
  const { w, minutesLeft } = next;
  if (!w.current || minutesLeft === null || minutesLeft >= 10) return null;

  return (
    <div
      role="status"
      className="pointer-events-auto flex flex-wrap items-center gap-x-3 self-start rounded-2xl bg-background px-4 py-1.5 text-sm shadow-md"
    >
      <span>
        {t("endsSoon", {
          prayer: name(w.current),
          duration: duration(minutesLeft),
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
  );
}
