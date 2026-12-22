// @ts-check
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");

const TARGET_URL = process.env.AUDIT_TARGET_URL || "https://jadwalkuliah.xyz";

// Daftar istilah teknis/koding yang tidak boleh muncul di teks antarmuka pengguna
const BANNED_JARGON_RE =
  /\b(RLS|JWT|AAL1|AAL2|WebAuthn|SHA-256|CSP|Supabase|Edge Function|Edge Functions|RPC|link_id|pairing_code|deploy ID|debug|VAPID|Resend|Passkey|Passkeys|TOTP|MFA|Publishable|Anon Key|Geofence|Geofencing|OTP|SINYAL_BELUM_TERBARUI|MENUJU_KAMPUS|SEDANG_KULIAH|PULANG_DARI_KAMPUS|LOKASI_LAIN)\b/i;

/**
 * Jalankan audit halaman penuh pada ukuran layar tertentu.
 * @param {import('@playwright/test').Page} page
 * @param {{ width: number, height: number }} viewport
 */
async function runProductionAudit(page, viewport) {
  const consoleErrors = [];
  const pageErrors = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message || String(err));
  });

  await page.setViewportSize(viewport);
  const response = await page.goto(TARGET_URL, { waitUntil: "networkidle" });
  expect(response, "Halaman utama harus merespons").not.toBeNull();
  expect(response.status(), "Status HTTP halaman utama harus 200").toBe(200);

  // Judul halaman sesuai
  await expect(page).toHaveTitle(/Jadwal Kuliah/i);

  // Gerbang masuk awal bersih: hanya tab Masuk & Daftar, form lanjutan & navigasi utama tersembunyi
  const authTabs = await page.locator("#auth-mode-tabs .tab-btn").allTextContents();
  expect(authTabs.map((t) => t.trim())).toEqual(["Masuk", "Daftar"]);

  await expect(page.locator("#form-login")).toBeVisible();
  await expect(page.locator("#login-email")).toBeVisible();
  await expect(page.locator("#login-password")).toBeVisible();
  await expect(page.locator("#form-forgot")).toBeHidden();
  await expect(page.locator("#form-otp")).toBeHidden();

  const helpOpen = await page.locator("#auth-more-help").evaluate((el) => Boolean(el.open));
  expect(helpOpen, "Lipatan bantuan masuk harus tertutup di tampilan awal").toBe(false);

  await expect(page.locator(".app-header")).toBeHidden();
  await expect(page.locator(".bottom-nav")).toBeHidden();

  // Pastikan tidak ada overflow horizontal (tampilan mobile/desktop rapi)
  const overflowPx = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflowPx, "Tidak boleh ada scroll horizontal berlebih").toBeLessThanOrEqual(2);

  // Tidak ada istilah teknis/koding bocor di teks yang terlihat oleh pengguna
  const visibleText = await page.evaluate(() => document.body.innerText || "");
  const jargonMatch = visibleText.match(BANNED_JARGON_RE);
  expect(
    jargonMatch,
    `Ditemukan istilah teknis di UI yang terlihat: ${jargonMatch ? jargonMatch[0] : ""}`
  ).toBeNull();

  // Tidak ada console.error atau pageerror
  expect(consoleErrors, `console.error ditemukan: ${consoleErrors.join(" | ")}`).toEqual([]);
  expect(pageErrors, `pageerror ditemukan: ${pageErrors.join(" | ")}`).toEqual([]);
}

test.describe("Audit Produksi Jadwal Kuliah", () => {
  test("Desktop (1280x800): gerbang masuk bersih, bebas error konsol, bebas istilah teknis", async ({ page }) => {
    await runProductionAudit(page, { width: 1280, height: 800 });
  });

  test("iPhone (390x844): tampilan mobile rapi & tangkap screenshot auth-gate-mobile.png", async ({
    page
  }, testInfo) => {
    await runProductionAudit(page, { width: 390, height: 844 });

    const outDir = path.join(process.cwd(), "screenshots");
    fs.mkdirSync(outDir, { recursive: true });
    const shotPath = path.join(outDir, "auth-gate-mobile.png");
    await page.screenshot({ path: shotPath, fullPage: true });

    await testInfo.attach("auth-gate-mobile.png", {
      path: shotPath,
      contentType: "image/png"
    });
  });

  test("Service Worker (/sw.js): HTTP 200 dan mendukung skipWaiting", async ({ request }) => {
    const res = await request.get(`${TARGET_URL}/sw.js`);
    expect(res.status(), "/sw.js harus merespons HTTP 200").toBe(200);

    const body = await res.text();
    expect(body, "/sw.js harus memuat skipWaiting untuk pembaruan otomatis").toContain("skipWaiting");
    expect(body, "/sw.js harus membersihkan cache versi lama").toContain("caches.delete");
  });
});
