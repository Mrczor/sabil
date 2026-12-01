import { expect, test } from "@playwright/test";
import {
  adminClient,
  createTestPlace,
  messages,
  signIn,
  signOutLocally,
  uniqueEmail,
} from "./helpers";

// Phase 7: static pages, city pages, SEO data, 404 fallback, admin screen, headers.
// Needs the local Supabase stack with supabase/seed.sql (see README).
const GRANDE_MOSQUEE = "Grande Mosquée de démo – Heyritz";

test("about, guidelines and privacy pages exist in every language", async ({
  page,
}) => {
  for (const locale of ["fr", "tr", "en"] as const) {
    const m = messages[locale];
    await page.goto(`/${locale}/about`);
    await expect(
      page.getByRole("heading", { level: 1, name: m.About.title }),
    ).toBeVisible();
    await expect(page.getByText(m.About.hadithArabic)).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);

    await page
      .getByRole("navigation", { name: m.Footer.label })
      .getByRole("link", { name: m.Menu.privacy })
      .click();
    await expect(
      page.getByRole("heading", { level: 1, name: m.Privacy.title }),
    ).toBeVisible();
    await expect(page.getByText(m.Privacy.draftNotice)).toBeVisible();

    await page
      .getByRole("navigation", { name: m.Footer.label })
      .getByRole("link", { name: m.Menu.guidelines })
      .click();
    await expect(
      page.getByRole("heading", { level: 1, name: m.Guidelines.title }),
    ).toBeVisible();
  }
});

test("pages have canonical and hreflang links", async ({ page }) => {
  await page.goto("/tr/about");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/tr\/about$/,
  );
  for (const lang of ["fr", "tr", "en", "x-default"]) {
    await expect(
      page.locator(`link[rel="alternate"][hreflang="${lang}"]`),
    ).toHaveCount(1);
  }
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /\/og\.png$/,
  );
});

test("sitemap lists place pages, which carry JSON-LD", async ({
  page,
  request,
}) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/fr/about");
  expect(sitemap).toContain("/en/city/strasbourg");
  const placeUrl =
    /<loc>[^<]*(\/fr\/place\/00000000-0000-4000-8000-000000000001-[^<]+)<\/loc>/.exec(
      sitemap,
    )?.[1];
  expect(placeUrl).toBeTruthy();

  await page.goto(placeUrl as string);
  const jsonLd = JSON.parse(
    (await page
      .locator('script[type="application/ld+json"]')
      .textContent()) as string,
  ) as Record<string, unknown>;
  expect(jsonLd["@type"]).toBe("Mosque");
  expect(jsonLd.name).toBe(GRANDE_MOSQUEE);
  expect(jsonLd).toHaveProperty("geo");
  expect(jsonLd).toHaveProperty("openingHoursSpecification");

  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Sitemap:");
});

test("city page lists places by category and links to them", async ({
  page,
}) => {
  const m = messages.fr;
  await page.goto("/fr/city/strasbourg");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: m.City.title.replace("{city}", "Strasbourg"),
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: m.Categories.mosque }),
  ).toBeVisible();
  await page.getByRole("link", { name: new RegExp(GRANDE_MOSQUEE) }).click();
  await expect(
    page.getByRole("heading", { name: GRANDE_MOSQUEE }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: m.PlaceDetail.cityLink.replace("{city}", "Strasbourg"),
    }),
  ).toBeVisible();
});

test("a place added after the build opens without a 'not found' flash", async ({
  page,
}) => {
  const name = `Salle récente ${Date.now()}`;
  const id = await createTestPlace(name);
  // Records whether the "page not found" text was ever visible while loading.
  await page.addInitScript(() => {
    const w = window as unknown as { sawNotFound: boolean };
    w.sawNotFound = false;
    const check = () => {
      const el = document.querySelector(".not-found-message");
      if (el && el.getClientRects().length > 0) w.sawNotFound = true;
      requestAnimationFrame(check);
    };
    document.addEventListener("readystatechange", check, { once: true });
  });
  await page.goto(`/fr/place/${id}-salle`);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { sawNotFound: boolean }).sawNotFound,
    ),
  ).toBe(false);

  // A real unknown URL still shows the 3-language "not found" page.
  await page.goto("/fr/nothing-here");
  await expect(
    page.getByRole("heading", { name: messages.fr.NotFound.title }),
  ).toBeVisible();
});

test("admins make and remove moderators", async ({ page }) => {
  test.slow();
  const m = messages.fr;

  // Members cannot use the screen.
  const adminEmail = await signIn(page, "fr", "/admin", "admin");
  await expect(page.getByText(m.Admin.notAllowed)).toBeVisible();

  const admin = adminClient();
  const { data: users } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const adminId = users.users.find((u) => u.email === adminEmail)?.id;
  await admin.from("profiles").update({ role: "admin" }).eq("id", adminId);

  const futureModerator = uniqueEmail("future-mod");
  const { error } = await admin.auth.admin.createUser({
    email: futureModerator,
    email_confirm: true,
  });
  if (error) throw error;

  await page.reload();
  await page.getByLabel(m.Admin.emailLabel).fill("nobody@example.test");
  await page.getByRole("button", { name: m.Admin.add }).click();
  await expect(page.locator("#admin-status")).toHaveText(
    m.AdminErrors.not_found,
  );

  await page.getByLabel(m.Admin.emailLabel).fill(futureModerator);
  await page.getByRole("button", { name: m.Admin.add }).click();
  await expect(page.locator("#admin-status")).toHaveText(m.Admin.done);
  const row = page.getByRole("listitem").filter({ hasText: futureModerator });
  await expect(row).toContainText(m.Admin.role.moderator);

  page.once("dialog", (dialog) => void dialog.accept());
  await row
    .getByRole("button", {
      name: m.Admin.removeLabel.replace("{email}", futureModerator),
    })
    .click();
  await expect(row).toHaveCount(0);

  await signOutLocally(page);
});

test("security headers are set and the map works under the CSP", async ({
  page,
}) => {
  const violations: string[] = [];
  page.on("console", (msg) => {
    if (/Content Security Policy/i.test(msg.text()))
      violations.push(msg.text());
  });
  const response = await page.goto("/fr");
  const headers = response?.headers() ?? {};
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["permissions-policy"]).toContain("geolocation=(self)");

  await expect(
    page.getByRole("region", { name: messages.fr.Map.label }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(violations).toEqual([]);
});

test("the map screen cannot slide up when a button gets focus", async ({
  page,
}) => {
  await page.goto("/fr?place=00000000-0000-4000-8000-000000000001");
  await expect(
    page.getByRole("region", { name: messages.fr.Map.label }),
  ).toBeVisible();
  // The browser scrolls clipped-but-scrollable boxes to show focused elements;
  // the map screen must stay put (it used to leave an empty band at the bottom).
  const scrollTop = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>("body > div.relative");
    if (!root) return -1;
    root.scrollTop = 250;
    return root.scrollTop;
  });
  expect(scrollTop).toBe(0);
});
