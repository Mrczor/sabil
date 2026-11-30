"use client";

import { Navigation2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

interface OrientationWithCompass extends DeviceOrientationEvent {
  /** iOS Safari: degrees from magnetic north, clockwise. */
  webkitCompassHeading?: number;
}
interface OrientationPermission {
  requestPermission?: () => Promise<"granted" | "denied">;
}

/**
 * Arrow pointing to the qibla (SPEC 9.2). Uses the phone compass when available
 * (iOS asks for permission first); otherwise the arrow is drawn relative to north.
 */
export function QiblaCompass({ bearing }: { bearing: number }) {
  const t = useTranslations("Prayer");
  const [heading, setHeading] = useState<number | null>(null);
  const [state, setState] = useState<"idle" | "active" | "unavailable">("idle");
  // Browser-only check (false while the page is built on the server).
  const supported = useSyncExternalStore(
    () => () => {},
    () => "DeviceOrientationEvent" in window,
    () => false,
  );

  useEffect(() => {
    if (state !== "active") return;
    const onOrientation = (event: Event) => {
      const e = event as OrientationWithCompass;
      if (typeof e.webkitCompassHeading === "number")
        setHeading(e.webkitCompassHeading);
      else if (e.absolute && typeof e.alpha === "number")
        setHeading(360 - e.alpha);
    };
    window.addEventListener("deviceorientationabsolute", onOrientation);
    window.addEventListener("deviceorientation", onOrientation);
    return () => {
      window.removeEventListener("deviceorientationabsolute", onOrientation);
      window.removeEventListener("deviceorientation", onOrientation);
    };
  }, [state]);

  async function enable() {
    if (!("DeviceOrientationEvent" in window)) {
      setState("unavailable");
      return;
    }
    const api =
      window.DeviceOrientationEvent as unknown as OrientationPermission;
    if (api.requestPermission) {
      try {
        if ((await api.requestPermission()) !== "granted") {
          setState("unavailable");
          return;
        }
      } catch {
        setState("unavailable");
        return;
      }
    }
    setState("active");
  }

  const rotation = heading === null ? bearing : bearing - heading;

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="relative flex size-44 items-center justify-center rounded-full border-4 border-primary/30"
        aria-hidden="true"
      >
        <span className="absolute top-1 text-xs font-semibold text-muted-foreground">
          {heading === null ? t("north") : ""}
        </span>
        <Navigation2
          className="size-20 fill-primary text-primary transition-transform duration-300"
          style={{ transform: `rotate(${rotation}deg)` }}
        />
      </div>
      <p className="text-lg font-semibold tabular-nums">
        {t("qiblaBearing", { degrees: Math.round(bearing) })}
      </p>
      {state === "idle" && supported && (
        <Button variant="outline" className="h-11 px-4" onClick={enable}>
          {t("compassEnable")}
        </Button>
      )}
      {state === "active" && (
        <p className="text-center text-sm text-muted-foreground">
          {t("compassHint")}
        </p>
      )}
      {state === "unavailable" && (
        <p className="text-center text-sm text-muted-foreground">
          {t("compassUnavailable")}
        </p>
      )}
    </div>
  );
}
