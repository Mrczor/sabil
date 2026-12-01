"use client";

import { LocateFixed } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { PRAYER_CITIES, usePrayerPreferences } from "@/lib/prayer/settings";
import {
  ASR_SCHOOLS,
  HIGH_LATITUDE_RULES,
  minutesBetween,
  PRAYER_METHODS,
  PRAYERS,
  prayerWindow,
  qiblaBearing,
} from "@/lib/prayer/times";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { LazyMount } from "@/components/lazy-mount";
import { QiblaCompass } from "./qibla-compass";
import { usePrayerFormat } from "./use-prayer-format";

const QiblaMap = dynamic(() => import("./qibla-map").then((m) => m.QiblaMap), {
  ssr: false,
  loading: () => <div className="h-56 rounded-xl bg-muted" />,
});

const selectClass =
  "border-input bg-background focus-visible:ring-ring/50 h-11 w-full rounded-lg border px-3 text-base outline-none focus-visible:ring-3";

function Field({
  label,
  children,
}: {
  label: string;
  children: (id: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

/** /{locale}/prayer-times (SPEC 9): today's times, hijri date, qibla, settings. */
export function PrayerTimesScreen() {
  const t = useTranslations("Prayer");
  const now = useNow();
  const preferences = usePrayerPreferences();
  const { settings, place, point, setSettings, setPlace, resetSettings } =
    preferences;
  const { name, time, duration, hijri, format } = usePrayerFormat();
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(false);

  function locateMe() {
    if (!("geolocation" in navigator)) {
      setLocationError(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setPlace({
          kind: "device",
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setLocating(false);
        setLocationError(false);
      },
      () => {
        setLocating(false);
        setLocationError(true);
      },
      { timeout: 10_000, maximumAge: 10 * 60_000 },
    );
  }

  const w = now ? prayerWindow(now, point, settings) : null;
  const bearing = qiblaBearing(point);

  return (
    <PageShell title={t("title")}>
      {/* Place */}
      <section className="flex flex-col gap-2">
        <Field label={t("location")}>
          {(id) => (
            <select
              id={id}
              className={selectClass}
              value={place.kind === "city" ? place.id : "device"}
              onChange={(e) => {
                if (e.target.value === "device") locateMe();
                else setPlace({ kind: "city", id: e.target.value });
              }}
            >
              {place.kind === "device" && (
                <option value="device">{t("myLocation")}</option>
              )}
              {PRAYER_CITIES.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="h-11 px-4"
            onClick={locateMe}
            disabled={locating}
          >
            <LocateFixed aria-hidden="true" />
            {t("useMyLocation")}
          </Button>
          <p className="text-xs text-muted-foreground">{t("locationHint")}</p>
        </div>
        {locationError && (
          <p role="alert" className="text-sm text-destructive">
            {t("locationUnavailable")}
          </p>
        )}
      </section>

      {/* Today */}
      <section className="flex flex-col gap-3" aria-labelledby="today-title">
        <div>
          <h2 id="today-title" className="text-lg font-semibold">
            {t("today")}
          </h2>
          {/* Two short lines (also reads better on phones). The date only
              exists in the browser, so it must not be the page's largest
              text: the heading above, in the static HTML, stays the LCP. */}
          {now && (
            <div className="text-sm text-muted-foreground">
              <p>{format.dateTime(now, { dateStyle: "full" })}</p>
              {hijri(now) && (
                <p>
                  <span className="sr-only">{`${t("hijri")}: `}</span>
                  {hijri(now)}
                </p>
              )}
            </div>
          )}
        </div>
        {w ? (
          <ol className="divide-y rounded-xl border">
            {PRAYERS.map((prayer) => {
              const isCurrent = w.current === prayer;
              const isNext =
                w.next === prayer &&
                w.nextAt.getTime() === w.today[prayer].getTime();
              return (
                <li
                  key={prayer}
                  aria-current={isCurrent ? "time" : undefined}
                  className={cn(
                    "flex min-h-12 items-center justify-between gap-3 px-4 py-2",
                    isCurrent && "bg-primary/10",
                    prayer === "sunrise" && "text-muted-foreground",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span className={cn(isCurrent && "font-semibold")}>
                      {name(prayer)}
                    </span>
                    {isCurrent && (
                      <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                        {t("now")}
                      </span>
                    )}
                    {isNext && (
                      <span className="text-xs font-medium text-primary">
                        {t("nextLabel")} ·{" "}
                        {t("remaining", {
                          duration: duration(
                            minutesBetween(now as Date, w.nextAt),
                          ),
                        })}
                      </span>
                    )}
                  </span>
                  <span
                    className={cn("tabular-nums", isCurrent && "font-semibold")}
                  >
                    {time(w.today[prayer])}
                  </span>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="h-72 rounded-xl bg-muted" />
        )}
        {w && w.current === null && (
          <p className="text-sm text-muted-foreground">{t("noCurrent")}</p>
        )}
        <p className="text-xs text-muted-foreground">{t("disclaimer")}</p>
      </section>

      {/* Qibla */}
      <section className="flex flex-col gap-3" aria-labelledby="qibla-title">
        <h2 id="qibla-title" className="text-lg font-semibold">
          {t("qibla")}
        </h2>
        <QiblaCompass bearing={bearing} />
        <LazyMount
          rootMargin="0px"
          placeholder={<div className="h-56 rounded-xl bg-muted" />}
        >
          <QiblaMap point={point} label={t("qiblaMap")} />
        </LazyMount>
      </section>

      {/* Settings */}
      <section
        className="flex flex-col gap-4 border-t pt-6"
        aria-labelledby="settings-title"
      >
        <h2 id="settings-title" className="text-lg font-semibold">
          {t("settings")}
        </h2>
        <Field label={t("method")}>
          {(id) => (
            <select
              id={id}
              className={selectClass}
              value={settings.method}
              onChange={(e) =>
                setSettings({
                  method: e.target.value as (typeof PRAYER_METHODS)[number],
                })
              }
            >
              {PRAYER_METHODS.map((m) => (
                <option key={m} value={m}>
                  {t(`methods.${m}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        {settings.method === "custom" && (
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("fajrAngle")}>
              {(id) => (
                <input
                  id={id}
                  type="number"
                  min={10}
                  max={20}
                  step={0.5}
                  className={selectClass}
                  value={settings.customFajr}
                  onChange={(e) =>
                    setSettings({ customFajr: Number(e.target.value) })
                  }
                />
              )}
            </Field>
            <Field label={t("ishaAngle")}>
              {(id) => (
                <input
                  id={id}
                  type="number"
                  min={10}
                  max={20}
                  step={0.5}
                  className={selectClass}
                  value={settings.customIsha}
                  onChange={(e) =>
                    setSettings({ customIsha: Number(e.target.value) })
                  }
                />
              )}
            </Field>
          </div>
        )}
        <Field label={t("asr")}>
          {(id) => (
            <select
              id={id}
              className={selectClass}
              value={settings.asr}
              onChange={(e) =>
                setSettings({
                  asr: e.target.value as (typeof ASR_SCHOOLS)[number],
                })
              }
            >
              {ASR_SCHOOLS.map((s) => (
                <option key={s} value={s}>
                  {t(`asrSchools.${s}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t("highLatitude")}>
          {(id) => (
            <select
              id={id}
              className={selectClass}
              value={settings.highLatitude}
              onChange={(e) =>
                setSettings({
                  highLatitude: e.target
                    .value as (typeof HIGH_LATITUDE_RULES)[number],
                })
              }
            >
              {(
                [
                  "twilightangle",
                  "recommended",
                  "middleofthenight",
                  "seventhofthenight",
                ] as const
              ).map((r) => (
                <option key={r} value={r}>
                  {t(`rules.${r}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Button
          variant="ghost"
          className="h-11 self-start"
          onClick={resetSettings}
        >
          {t("reset")}
        </Button>
      </section>
    </PageShell>
  );
}
