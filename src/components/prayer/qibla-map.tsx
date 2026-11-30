"use client";

import type { FeatureCollection } from "geojson";
import { useMemo } from "react";
import Map, { Layer, Source } from "react-map-gl/maplibre";
import { MAP_STYLE } from "@/components/map/maplibre-setup";
import type { LngLat } from "@/lib/geo";
import { qiblaPath } from "@/lib/prayer/times";

/** Small map with the great-circle line towards the Kaaba (SPEC 9.2). */
export function QiblaMap({ point, label }: { point: LngLat; label: string }) {
  const data = useMemo<FeatureCollection>(
    () => ({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: qiblaPath(point) },
        },
        {
          type: "Feature",
          properties: {},
          geometry: { type: "Point", coordinates: [point.lng, point.lat] },
        },
      ],
    }),
    [point],
  );

  return (
    <div
      className="relative h-56 overflow-hidden rounded-xl border"
      role="img"
      aria-label={label}
    >
      <Map
        key={`${point.lat},${point.lng}`}
        initialViewState={{
          longitude: point.lng,
          latitude: point.lat,
          zoom: 13,
        }}
        mapStyle={MAP_STYLE}
        style={{ position: "absolute", inset: 0 }}
        attributionControl={{ compact: true }}
        interactive={false}
      >
        <Source id="qibla" type="geojson" data={data}>
          <Layer
            id="qibla-line"
            type="line"
            filter={["==", ["geometry-type"], "LineString"]}
            paint={{
              "line-color": "#0f766e",
              "line-width": 4,
              "line-dasharray": [2, 1],
            }}
          />
          <Layer
            id="qibla-origin"
            type="circle"
            filter={["==", ["geometry-type"], "Point"]}
            paint={{
              "circle-radius": 7,
              "circle-color": "#2563eb",
              "circle-stroke-width": 2,
              "circle-stroke-color": "#ffffff",
            }}
          />
        </Source>
      </Map>
    </div>
  );
}
