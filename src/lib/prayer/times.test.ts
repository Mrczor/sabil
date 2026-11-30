import { describe, expect, it } from "vitest";
import { STRASBOURG } from "@/lib/geo";
import {
  calendarDay,
  computeDayTimes,
  DEFAULT_PRAYER_SETTINGS,
  PRAYERS,
  prayerWindow,
  qiblaBearing,
  qiblaPath,
  reachableInTime,
  walkingMinutes,
  type PrayerSettings,
} from "./times";

/**
 * Reference times for Strasbourg (48.5734 N, 7.7521 E), Europe/Paris, from the
 * aladhan.com timings API (fetched 30 Nov 2026). method=12 is "Union Organization
 * Islamic de France" (12°/12°), 3 = Muslim World League, 13 = Diyanet.
 * Calculations differ by rounding and small method details, so ±2 minutes is allowed.
 */
const REFERENCE: {
  date: [number, number, number];
  method: PrayerSettings["method"];
  times: Record<(typeof PRAYERS)[number], string>;
}[] = [
  {
    date: [2026, 12, 1],
    method: "uoif",
    times: {
      fajr: "06:44",
      sunrise: "08:00",
      dhuhr: "12:18",
      asr: "14:18",
      maghrib: "16:36",
      isha: "17:51",
    },
  },
  {
    date: [2026, 3, 21],
    method: "uoif",
    times: {
      fajr: "05:22",
      sunrise: "06:30",
      dhuhr: "12:36",
      asr: "15:57",
      maghrib: "18:43",
      isha: "19:51",
    },
  },
  {
    date: [2026, 6, 21],
    method: "uoif",
    times: {
      fajr: "03:52",
      sunrise: "05:27",
      dhuhr: "13:31",
      asr: "17:48",
      maghrib: "21:35",
      isha: "23:09",
    },
  },
  {
    date: [2026, 12, 1],
    method: "mwl",
    times: {
      fajr: "06:06",
      sunrise: "08:00",
      dhuhr: "12:18",
      asr: "14:18",
      maghrib: "16:36",
      isha: "18:23",
    },
  },
  {
    date: [2026, 3, 21],
    method: "mwl",
    times: {
      fajr: "04:44",
      sunrise: "06:30",
      dhuhr: "12:36",
      asr: "15:57",
      maghrib: "18:43",
      isha: "20:23",
    },
  },
  {
    date: [2026, 12, 1],
    method: "diyanet",
    times: {
      fajr: "06:06",
      sunrise: "07:53",
      dhuhr: "12:23",
      asr: "14:22",
      maghrib: "16:43",
      isha: "18:23",
    },
  },
  {
    date: [2026, 3, 21],
    method: "diyanet",
    times: {
      fajr: "04:44",
      sunrise: "06:23",
      dhuhr: "12:41",
      asr: "16:01",
      maghrib: "18:50",
      isha: "20:23",
    },
  },
];

const parisMinutes = (date: Date) => {
  const [h, m] = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(date)
    .split(":")
    .map(Number);
  return h * 60 + m;
};
const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

describe("prayer times for Strasbourg match the reference", () => {
  for (const { date, method, times } of REFERENCE) {
    it(`${method} on ${date.join("-")}`, () => {
      const day = new Date(Date.UTC(date[0], date[1] - 1, date[2], 12));
      const computed = computeDayTimes(day, STRASBOURG, {
        ...DEFAULT_PRAYER_SETTINGS,
        method,
      });
      for (const prayer of PRAYERS) {
        const diff = Math.abs(
          parisMinutes(computed[prayer]) - toMinutes(times[prayer]),
        );
        expect(diff, `${prayer}: ${times[prayer]}`).toBeLessThanOrEqual(2);
      }
    });
  }

  it("the default method is UOIF 12° (SPEC 16.4)", () => {
    expect(DEFAULT_PRAYER_SETTINGS.method).toBe("uoif");
  });

  it("the default high-latitude rule keeps the real 12° isha in June", () => {
    const day = new Date(Date.UTC(2026, 5, 21, 12));
    const byDefault = computeDayTimes(day, STRASBOURG, DEFAULT_PRAYER_SETTINGS);
    const seventh = computeDayTimes(day, STRASBOURG, {
      ...DEFAULT_PRAYER_SETTINGS,
      highLatitude: "seventhofthenight",
    });
    expect(parisMinutes(byDefault.isha)).toBe(toMinutes("23:09"));
    // The "seventh of the night" rule would show isha 27 minutes too early.
    expect(parisMinutes(seventh.isha)).toBe(toMinutes("22:42"));
  });

  it("Hanafi asr is later than the standard one", () => {
    const day = new Date(Date.UTC(2026, 11, 1, 12));
    const standard = computeDayTimes(day, STRASBOURG, DEFAULT_PRAYER_SETTINGS);
    const hanafi = computeDayTimes(day, STRASBOURG, {
      ...DEFAULT_PRAYER_SETTINGS,
      asr: "hanafi",
    });
    expect(hanafi.asr.getTime() - standard.asr.getTime()).toBeGreaterThan(
      30 * 60_000,
    );
  });

  it("18° fajr still gets a time on the summer solstice (high-latitude rule)", () => {
    const day = new Date(Date.UTC(2026, 5, 21, 12));
    const times = computeDayTimes(day, STRASBOURG, {
      ...DEFAULT_PRAYER_SETTINGS,
      method: "mwl",
    });
    expect(Number.isNaN(times.fajr.getTime())).toBe(false);
    expect(times.fajr.getTime()).toBeLessThan(times.sunrise.getTime());
    expect(times.isha.getTime()).toBeGreaterThan(times.maghrib.getTime());
  });
});

describe("calendarDay", () => {
  it("uses the place's calendar day, not UTC", () => {
    // 23:30 UTC on 30 Nov is already 1 Dec in Paris
    expect(
      calendarDay(
        new Date("2026-11-30T23:30:00Z"),
        "Europe/Paris",
      ).toISOString(),
    ).toBe("2026-12-01T12:00:00.000Z");
  });
});

describe("prayerWindow (1 Dec 2026, UOIF)", () => {
  const at = (hhmm: string) => new Date(`2026-12-01T${hhmm}:00+01:00`);

  it("after dhuhr: current dhuhr, ends at asr; next is asr", () => {
    const w = prayerWindow(at("13:00"), STRASBOURG, DEFAULT_PRAYER_SETTINGS);
    expect(w.current).toBe("dhuhr");
    expect(parisMinutes(w.currentEndsAt as Date)).toBe(
      parisMinutes(w.today.asr),
    );
    expect(w.next).toBe("asr");
  });

  it("between sunrise and dhuhr there is no current prayer", () => {
    const w = prayerWindow(at("10:00"), STRASBOURG, DEFAULT_PRAYER_SETTINGS);
    expect(w.current).toBeNull();
    expect(w.next).toBe("dhuhr");
  });

  it("after isha: next is tomorrow's fajr, isha lasts until then", () => {
    const w = prayerWindow(at("22:00"), STRASBOURG, DEFAULT_PRAYER_SETTINGS);
    expect(w.current).toBe("isha");
    expect(w.next).toBe("fajr");
    expect(w.nextAt.getTime()).toBeGreaterThan(at("22:00").getTime());
    expect(w.currentEndsAt?.getTime()).toBe(w.nextAt.getTime());
  });

  it("before fajr: yesterday's isha is still running", () => {
    const w = prayerWindow(at("04:00"), STRASBOURG, DEFAULT_PRAYER_SETTINGS);
    expect(w.current).toBe("isha");
    expect(w.next).toBe("fajr");
  });
});

describe("qibla", () => {
  it("points south-east from Strasbourg (125.3°, great-circle bearing)", () => {
    expect(qiblaBearing(STRASBOURG)).toBeCloseTo(125.28, 1);
  });

  it("draws a line that starts here and ends at the Kaaba", () => {
    const path = qiblaPath(STRASBOURG, 16);
    expect(path).toHaveLength(17);
    expect(path[0][0]).toBeCloseTo(STRASBOURG.lng, 5);
    expect(path[16][1]).toBeCloseTo(21.422487, 5);
  });
});

describe("reachable before the prayer ends (SPEC 8.3)", () => {
  it("walking time = distance × 1.3 ÷ 4.8 km/h", () => {
    expect(walkingMinutes(1000)).toBeCloseTo(16.25, 2);
  });

  it("compares with the minutes left", () => {
    const near = { lat: STRASBOURG.lat + 0.005, lng: STRASBOURG.lng }; // ~556 m → ~9 min
    expect(reachableInTime(STRASBOURG, near, 15)).toBe(true);
    expect(reachableInTime(STRASBOURG, near, 5)).toBe(false);
  });
});
