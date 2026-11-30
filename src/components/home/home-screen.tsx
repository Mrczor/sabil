"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronUp,
  LocateFixed,
  Plus,
  SlidersHorizontal,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FiltersDialog } from "@/components/filters/filters-dialog";
import { AccountButton } from "@/components/auth/account-button";
import { LocaleSelect } from "@/components/locale-switcher";
import { PlaceCard } from "@/components/places/place-card";
import { PlaceList, type ListedPlace } from "@/components/places/place-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { APP_NAME } from "@/lib/constants";
import {
  distanceMeters,
  roundBbox,
  STRASBOURG,
  type Bbox,
  type LngLat,
} from "@/lib/geo";
import { fetchPlaceDetail, fetchPlacesInBbox } from "@/lib/places/api";
import { countActiveFilters } from "@/lib/places/filters";
import { cn } from "@/lib/utils";
import { SearchBox } from "./search-box";
import { useHomeState } from "./use-home-state";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { OfflineBanner } from "@/components/pwa/offline";
import { NextPrayerStrip } from "@/components/prayer/next-prayer-strip";
import { usePrayerPreferences } from "@/lib/prayer/settings";
import {
  minutesBetween,
  prayerWindow,
  reachableInTime,
} from "@/lib/prayer/times";
import { useNow } from "@/lib/use-now";

// MapLibre needs the browser (WebGL), so it is never rendered at build time.
const PlaceMap = dynamic(
  () => import("@/components/map/place-map").then((m) => m.PlaceMap),
  {
    ssr: false,
  },
);

const MAX_PINS = 500;
/** Used when the map cannot load (no WebGL), so the list still has an area. */
const FALLBACK_BBOX: Bbox = {
  minLng: STRASBOURG.lng - 0.12,
  minLat: STRASBOURG.lat - 0.08,
  maxLng: STRASBOURG.lng + 0.12,
  maxLat: STRASBOURG.lat + 0.08,
};

export function HomeScreen() {
  const tMap = useTranslations("Map");
  const tList = useTranslations("List");
  const tFilters = useTranslations("Filters");
  const tDetail = useTranslations("PlaceDetail");
  const tAdd = useTranslations("Add");
  const { filters, setFilters, selectedId, setSelectedId } = useHomeState();

  const [bbox, setBbox] = useState<Bbox | null>(null);
  const [center, setCenter] = useState<LngLat>(STRASBOURG);
  const [userLocation, setUserLocation] = useState<LngLat | null>(null);
  const [focus, setFocus] = useState<{
    point: LngLat;
    zoom?: number;
    key: number;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [mapAvailable, setMapAvailable] = useState(true);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const queryBbox = mapAvailable ? bbox : FALLBACK_BBOX;
  const rounded = queryBbox ? roundBbox(queryBbox) : null;

  const pinsQuery = useQuery({
    queryKey: ["places", "bbox", rounded, filters],
    queryFn: () => fetchPlacesInBbox(rounded as Bbox, filters),
    enabled: rounded !== null,
    placeholderData: keepPreviousData,
  });
  const origin = userLocation ?? center;

  // "Reachable before the prayer time ends" (SPEC 8.3): computed on the device,
  // from the user's position (or the map centre), never sent to the server.
  const now = useNow();
  const prayer = usePrayerPreferences();
  const minutesLeft = useMemo(() => {
    if (!filters.reachable || !now) return null;
    const w = prayerWindow(now, userLocation ?? prayer.point, prayer.settings);
    return w.currentEndsAt ? minutesBetween(now, w.currentEndsAt) : null;
  }, [filters.reachable, now, userLocation, prayer.point, prayer.settings]);
  const pins = useMemo(() => {
    const all = pinsQuery.data ?? [];
    return minutesLeft === null
      ? all
      : all.filter((p) => reachableInTime(origin, p, minutesLeft));
  }, [pinsQuery.data, minutesLeft, origin]);
  const listed = useMemo<ListedPlace[]>(
    () =>
      pins
        .map((p) => ({ ...p, distanceM: distanceMeters(origin, p) }))
        .sort((a, b) => a.distanceM - b.distanceM),
    [pins, origin],
  );

  const detailQuery = useQuery({
    queryKey: ["place", selectedId],
    queryFn: () => fetchPlaceDetail(selectedId as string),
    enabled: selectedId !== null,
  });

  const locate = useCallback(
    (silent: boolean) => {
      if (!("geolocation" in navigator)) {
        if (!silent) setNotice(tMap("locationUnavailable"));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (position) => {
          // Stays in this browser tab: never sent to the server (SPEC 1.3).
          const point = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setUserLocation(point);
          setFocus({ point, zoom: 15, key: Date.now() });
          setNotice(null);
        },
        () => {
          if (!silent) setNotice(tMap("locationUnavailable"));
        },
        { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
      );
    },
    [tMap],
  );

  // If location was already allowed earlier, centre on the user without asking again.
  useEffect(() => {
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((status) => {
        if (status.state === "granted") locate(true);
      })
      .catch(() => {});
  }, [locate]);

  const handleBounds = useCallback((next: Bbox, nextCenter: LngLat) => {
    setBbox(next);
    setCenter(nextCenter);
  }, []);

  const selectFromList = useCallback(
    (id: string) => {
      setSelectedId(id);
      const place = pins.find((p) => p.id === id);
      if (place) setFocus({ point: place, key: Date.now() });
    },
    [pins, setSelectedId],
  );

  const activeFilters = countActiveFilters(filters);
  const selected = selectedId ? detailQuery.data : undefined;

  // A place opened from a link (?place=…) may be outside the current view: go there once.
  const [focusedFromLink, setFocusedFromLink] = useState<string | null>(null);
  if (selected && focusedFromLink !== selected.id) {
    setFocusedFromLink(selected.id);
    if (!pins.some((p) => p.id === selected.id)) {
      setFocus((prev) => ({
        point: selected,
        zoom: 16,
        key: (prev?.key ?? 0) + 1,
      }));
    }
  }
  const selectedDistance =
    selected && userLocation
      ? distanceMeters(userLocation, selected)
      : undefined;

  return (
    <div className="relative h-dvh overflow-hidden md:grid md:grid-cols-[400px_1fr]">
      <h1 className="sr-only">{APP_NAME}</h1>

      {/* Map area */}
      <div
        className="absolute inset-0 md:relative md:order-2"
        role="region"
        aria-label={tMap("label")}
      >
        {mapAvailable && (
          <PlaceMap
            label={tMap("label")}
            pins={pins}
            selectedId={selectedId}
            userLocation={userLocation}
            focus={focus}
            onSelect={setSelectedId}
            onBoundsChange={handleBounds}
            onUnavailable={() => setMapAvailable(false)}
          />
        )}

        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-2 p-3">
          <div className="pointer-events-auto flex items-center gap-2">
            <SearchBox
              onSelectPlace={(id, point) => {
                setSelectedId(id);
                setFocus({ point, zoom: 16, key: Date.now() });
              }}
              onSelectAddress={(point) =>
                setFocus({ point, zoom: 17, key: Date.now() })
              }
            />
            <Button
              variant={activeFilters > 0 ? "default" : "outline"}
              size="icon-lg"
              className="relative size-11 shrink-0 rounded-full shadow-md"
              onClick={() => setFiltersOpen(true)}
              aria-haspopup="dialog"
              aria-label={
                activeFilters > 0
                  ? tFilters("buttonCount", { count: activeFilters })
                  : tFilters("button")
              }
            >
              <SlidersHorizontal aria-hidden="true" />
              {activeFilters > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -end-1 -top-1 flex size-5 items-center justify-center rounded-full border bg-background text-[10px] font-bold text-primary"
                >
                  {activeFilters}
                </span>
              )}
            </Button>
            <LocaleSelect className="shrink-0 shadow-md" />
            <AccountButton />
          </div>
          <OfflineBanner className="self-start" />
          <NextPrayerStrip
            point={userLocation}
            reachableActive={filters.reachable}
            onShowReachable={() => setFilters({ ...filters, reachable: true })}
          />
          {filters.reachable && now && minutesLeft === null && (
            <p
              role="status"
              className="pointer-events-auto self-start rounded-xl bg-background/95 px-4 py-2 text-sm shadow-md"
            >
              {tFilters("reachableNone")}
            </p>
          )}
          <InstallPrompt />
          {notice && (
            <div
              role="status"
              className="pointer-events-auto flex items-center justify-between gap-2 rounded-xl bg-background/95 px-4 py-2 text-sm shadow-md"
            >
              <span>{notice}</span>
              <Button
                variant="ghost"
                size="icon-lg"
                className="size-11 shrink-0"
                onClick={() => setNotice(null)}
                aria-label={tMap("dismiss")}
              >
                <X />
              </Button>
            </div>
          )}
          {pins.length >= MAX_PINS && (
            <p
              role="status"
              className="self-center rounded-full bg-background/95 px-4 py-2 text-sm shadow-md"
            >
              {tMap("tooMany")}
            </p>
          )}
        </div>

        {/* Main actions in the lower half, above the sheet (SPEC 8.2, 13). */}
        <div className="absolute end-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 flex flex-col items-end gap-2 md:bottom-6">
          <Button
            variant="outline"
            size="icon-lg"
            className="size-11 rounded-full bg-background shadow-md"
            onClick={() => locate(false)}
            aria-label={tMap("myLocation")}
            title={tMap("myLocation")}
          >
            <LocateFixed aria-hidden="true" />
          </Button>
          <Link
            href="/add"
            className={cn(
              buttonVariants(),
              "h-12 rounded-full px-5 text-base shadow-lg",
            )}
          >
            <Plus aria-hidden="true" />
            {tAdd("title")}
          </Link>
        </div>
      </div>

      {/* Bottom sheet on phones, side panel on larger screens */}
      <aside
        className={cn(
          "absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-2xl border-t bg-background shadow-[0_-8px_24px_rgba(0,0,0,0.12)]",
          "pb-[env(safe-area-inset-bottom)] md:relative md:order-1 md:h-dvh md:rounded-none md:border-e md:border-t-0 md:pb-0 md:shadow-none",
          selectedId ? "max-h-[85dvh]" : "max-h-[70dvh]",
          "md:max-h-none",
        )}
      >
        {selectedId ? (
          <div className="overflow-y-auto px-4 pt-4 pb-6">
            {detailQuery.isPending && (
              <p className="text-sm text-muted-foreground">
                {tDetail("loading")}
              </p>
            )}
            {detailQuery.isError && (
              <p className="text-sm">{tDetail("error")}</p>
            )}
            {detailQuery.isSuccess && !selected && (
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm">{tDetail("notFound")}</p>
                <Button
                  variant="ghost"
                  size="icon-lg"
                  className="size-11"
                  onClick={() => setSelectedId(null)}
                  aria-label={tDetail("backToMap")}
                >
                  <X />
                </Button>
              </div>
            )}
            {selected && (
              <PlaceCard
                place={selected}
                distanceM={selectedDistance}
                variant="sheet"
                onClose={() => setSelectedId(null)}
              />
            )}
          </div>
        ) : (
          <>
            <button
              type="button"
              className="flex min-h-14 w-full flex-col items-center gap-1 px-4 pt-2 pb-3 md:cursor-default"
              aria-expanded={sheetExpanded}
              aria-controls="place-list"
              onClick={() => setSheetExpanded((v) => !v)}
            >
              <span
                aria-hidden="true"
                className="h-1 w-10 rounded-full bg-muted-foreground/30 md:hidden"
              />
              <span className="flex w-full items-center justify-between gap-2">
                <span className="font-semibold">{tList("title")}</span>
                <span className="flex items-center gap-1 text-sm text-muted-foreground">
                  {pinsQuery.isPending
                    ? tMap("loading")
                    : tList("count", { count: pins.length })}
                  <span className="md:hidden">
                    {sheetExpanded ? (
                      <ChevronDown aria-hidden="true" className="size-4" />
                    ) : (
                      <ChevronUp aria-hidden="true" className="size-4" />
                    )}
                  </span>
                  <span className="sr-only">
                    {sheetExpanded ? tList("collapse") : tList("expand")}
                  </span>
                </span>
              </span>
            </button>
            <div
              id="place-list"
              className={cn(
                "min-h-0 flex-1 overflow-y-auto md:block",
                !sheetExpanded && "hidden",
              )}
            >
              {pinsQuery.isError ? (
                <p className="px-4 py-6 text-center text-sm">{tMap("error")}</p>
              ) : pinsQuery.isPending ? null : (
                <PlaceList
                  places={listed}
                  onSelect={selectFromList}
                  filtered={activeFilters > 0}
                />
              )}
            </div>
          </>
        )}
      </aside>

      <FiltersDialog
        open={filtersOpen}
        filters={filters}
        onChange={setFilters}
        onClose={() => setFiltersOpen(false)}
      />
    </div>
  );
}
