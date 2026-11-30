import { expect, test } from "@playwright/test";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import tr from "../../messages/tr.json";

const messages = { fr, tr, en } as const;

for (const [locale, m] of Object.entries(messages)) {
  test(`/${locale} shows the greeting in its language`, async ({ page }) => {
    await page.goto(`/${locale}`);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      m.HomePage.hello,
    );
    await expect(page).toHaveTitle(m.Metadata.title);
  });
}

test("language switcher moves from French to Turkish", async ({ page }) => {
  await page.goto("/fr");
  await page.getByRole("link", { name: tr.LocaleSwitcher.names.tr }).click();
  await expect(page).toHaveURL(/\/tr$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    tr.HomePage.hello,
  );
});

test("language switcher buttons are at least 44px tall", async ({ page }) => {
  await page.goto("/en");
  const nav = page.getByRole("navigation", { name: en.LocaleSwitcher.label });
  for (const link of await nav.getByRole("link").all()) {
    const box = await link.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});

test("unknown pages show the 404 page", async ({ page }) => {
  const response = await page.goto("/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByText(fr.NotFound.title)).toBeVisible();
});

test.describe("root redirect", () => {
  test.use({ locale: "tr-TR" });

  test("/ follows the browser language", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/tr$/);
  });

  test("/ prefers the language picked by hand", async ({ page }) => {
    await page.goto("/tr");
    await page.getByRole("link", { name: en.LocaleSwitcher.names.en }).click();
    await expect(page).toHaveURL(/\/en$/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/en$/);
  });
});
