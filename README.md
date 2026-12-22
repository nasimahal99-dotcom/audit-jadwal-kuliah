# Audit Otomatis — Jadwal Kuliah

Repositori audit terpisah untuk memantau URL produksi **https://jadwal-kuliah.pages.dev** secara terjadwal dan manual melalui GitHub Actions.

- **Keamanan Pasif (`cek-keamanan`):** OWASP ZAP Baseline (`zaproxy/action-baseline@v0.15.0`) terhadap `https://jadwal-kuliah.pages.dev`.
- **Fungsi & Mobile (`cek-fungsi`):** Playwright Chromium pada Desktop (`1280x800`) dan iPhone (`390x844`), cek `0` error konsol, gerbang masuk awal bersih, `0` istilah teknis, `/sw.js` `HTTP 200` + `skipWaiting`, serta screenshot `auth-gate-mobile.png`.
