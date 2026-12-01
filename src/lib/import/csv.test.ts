import { describe, expect, it } from "vitest";
import {
  MAX_IMPORT_ROWS,
  detectDelimiter,
  parseCsv,
  readImportCsv,
  toCsv,
} from "./csv.ts";

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, CRLF and a BOM", () => {
    const text = '﻿name,notes\r\n"Salle ""Nour""","a, b\nc"\r\n\r\n';
    expect(parseCsv(text)).toEqual([
      ["name", "notes"],
      ['Salle "Nour"', "a, b\nc"],
    ]);
  });

  it("detects semicolons from French spreadsheets", () => {
    expect(detectDelimiter("name;category;lat;lng\n")).toBe(";");
    expect(detectDelimiter("name,category,lat,lng\n")).toBe(",");
    expect(parseCsv("a;b\n1;2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});

describe("readImportCsv", () => {
  it("maps columns by header name, any case and order", () => {
    const result = readImportCsv(
      "LNG;Name;lat;Category;unknown\n7,75;Salle;48,58;musalla;x\n",
    );
    expect(result).toEqual({
      ok: true,
      rows: [{ lng: "7.75", name: "Salle", lat: "48.58", category: "musalla" }],
    });
  });

  it("reports missing required columns", () => {
    expect(readImportCsv("name,lat\nA,1\n")).toEqual({
      ok: false,
      error: "missing_columns",
      missing: ["category", "lng"],
    });
  });

  it("rejects empty files and files that are too long", () => {
    expect(readImportCsv("name,category,lat,lng\n")).toEqual({
      ok: false,
      error: "empty",
    });
    const many = Array.from(
      { length: MAX_IMPORT_ROWS + 1 },
      () => "A,mosque,1,1",
    );
    expect(
      readImportCsv(["name,category,lat,lng", ...many].join("\n")),
    ).toEqual({ ok: false, error: "too_many_rows" });
  });

  it("reads back what toCsv writes", () => {
    const rows = [
      {
        name: 'Mosquée "Al Nour", Neudorf',
        category: "mosque",
        lat: "48.5",
        lng: "7.7",
        osm_ref: "node/1",
      },
    ];
    expect(readImportCsv(toCsv(rows))).toEqual({ ok: true, rows });
  });
});
