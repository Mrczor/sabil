import { expect, test } from "@playwright/test";
import fr from "../../messages/fr.json";
import tr from "../../messages/tr.json";
import { openPlaceList } from "./helpers";

// 1 Dec 2026 in Strasbourg, UOIF as computed by the app: dhuhr 12:18, asr 14:17, isha 17:51
// (aladhan.com gives asr 14:18; the unit tests allow ±2 minutes against that reference).
const DHUHR_ENDS_SOON = new Date("2026-12-01T14:12:00+01:00");
const MORNING = new Date("2026-12-01T10:00:00+01:00");

test("prayer times page: six times, qibla and the default UOIF method", async ({
  page,
}) => {
  await page.clock.setFixedTime(DHUHR_ENDS_SOON);
  await page.goto("/tr/prayer-times");
  const list = page.getByRole("list").filter({ hasText: tr.Prayer.names.fajr });
  for (const name of Object.values(tr.Prayer.names)) {
    await expect(list.getByText(name, { exact: true })).toBeVisible();
  }
  await expect(list.getByText("12:18")).toBeVisible();
  await expect(list.getByText("14:17")).toBeVisible();
  await expect(page.locator('[aria-current="time"]')).toContainText(
    tr.Prayer.names.dhuhr,
  );
  await expect(page.getByText("Kuzeyden 125°")).toBeVisible();
  await expect(page.getByText(tr.Prayer.disclaimer)).toBeVisible();
  await expect(page.getByLabel(tr.Prayer.method)).toHaveValue("uoif");
});

test("changing the method is remembered on this device", async ({ page }) => {
  await page.clock.setFixedTime(DHUHR_ENDS_SOON);
  await page.goto("/fr/prayer-times");
  const list = page.getByRole("list").filter({ hasText: fr.Prayer.names.fajr });
  await expect(list.getByText("17:51")).toBeVisible(); // UOIF isha
  await page.getByLabel(fr.Prayer.method).selectOption("mwl");
  await expect(list.getByText("18:23")).toBeVisible(); // MWL isha (18°/17°)
  await page.reload();
  await expect(page.getByLabel(fr.Prayer.method)).toHaveValue("mwl");
});

test("the map shows the next prayer and suggests reachable places when time runs out", async ({
  page,
}) => {
  await page.clock.setFixedTime(DHUHR_ENDS_SOON);
  await page.goto("/fr");
  // Only the time is shown; the full sentence is the link's accessible name.
  const next = page.getByRole("link", {
    name: new RegExp(`${fr.Prayer.stripLabel}: ${fr.Prayer.names.asr} – 14:17`),
  });
  await expect(next).toHaveText("14:17");
  await expect(
    page.getByText("Le temps de Dhohr se termine dans 5 min."),
  ).toBeVisible();

  await page.getByRole("button", { name: fr.Prayer.showReachable }).click();
  await expect(page).toHaveURL(/reach=1/);
  // ~310 m walkable in 5 minutes from the map centre: the mosque 620 m away is out.
  await openPlaceList(page, fr.List.title);
  await expect(page.getByText("Grande Mosquée de démo – Heyritz")).toHaveCount(
    0,
  );
});

test("the reachable filter explains itself when no prayer time is running", async ({
  page,
}) => {
  await page.clock.setFixedTime(MORNING);
  await page.goto("/fr?reach=1");
  await expect(page.getByText(fr.Filters.reachableNone)).toBeVisible();
});
