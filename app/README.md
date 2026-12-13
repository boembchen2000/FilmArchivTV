# FilmArchiv TV – Haupt-App (Tizen-Web-App)

Paket `FaTvMain01`, Tizen 5.5, 1920×1080. Kern in `js/kern/` (ohne DOM, auch unter Node testbar). Schreibzugriffe ausschließlich nach `wgt-private` über `js/kern/speicher.js` + `js/kern/pfadschutz.js`; USB-Platten nur Modus `r`.
Tests: `node --test tests/*.test.js` im Repo-Hauptordner. Stand und Beleg: `docs/pruefung/HAUPTAPP-SCHRITT-1.md`.
