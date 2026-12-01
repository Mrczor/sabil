// Generates the app icons (PNG) from one SVG, using the Chromium that Playwright
// already installs (no image library needed). Run once after changing the design:
//   node scripts/gen-icons.mjs
// Design (SPEC 13): calm, no crescent or dome clichés — a white map pin with a
// water drop ("sabil" = a public water fountain) on the teal accent colour.
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const TEAL = "#0f766e";

/** @param {{ maskable: boolean }} options */
function svg({ maskable }) {
  // Maskable icons need the content inside the central 80 % "safe zone".
  const scale = maskable ? 0.62 : 0.78;
  const offset = (1 - scale) / 2;
  const radius = maskable ? 0 : 22; // maskable: the OS applies its own shape
  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">
  <rect width="100" height="100" rx="${radius}" fill="${TEAL}"/>
  <g transform="translate(${offset * 100} ${offset * 100}) scale(${scale})">
    <path d="M50 8c-17.7 0-32 14-32 31.4C18 62.5 50 92 50 92s32-29.5 32-52.6C82 22 67.7 8 50 8z" fill="#ffffff"/>
    <path d="M50 24c-6 8.2-11 14.6-11 20.3a11 11 0 0 0 22 0C61 38.6 56 32.2 50 24z" fill="${TEAL}"/>
  </g>
</svg>`;
}

const outputs = [
  { file: "public/icons/icon-192.png", size: 192, maskable: false },
  { file: "public/icons/icon-512.png", size: 512, maskable: false },
  { file: "public/icons/icon-maskable-512.png", size: 512, maskable: true },
  { file: "public/icons/apple-touch-icon.png", size: 180, maskable: true },
  { file: "src/app/icon.png", size: 64, maskable: false },
];

await mkdir("public/icons", { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const { file, size, maskable } of outputs) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${svg({ maskable })}</body></html>`,
  );
  await page.screenshot({ path: file, omitBackground: true });
  console.log(`Wrote ${file}`);
}

// Open Graph image (link previews, SPEC 8.1): icon + brand name, no language-specific text.
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`
<html><body style="margin:0;width:1200px;height:630px;display:flex;align-items:center;justify-content:center;gap:56px;background:#f0fdfa;font-family:Georgia,serif">
  <div style="width:240px;height:240px">${svg({ maskable: false })}</div>
  <div style="font-size:168px;font-weight:700;color:${TEAL};letter-spacing:-2px">Sabil</div>
</body></html>`);
await page.screenshot({ path: "public/og.png" });
console.log("Wrote public/og.png");
await browser.close();
