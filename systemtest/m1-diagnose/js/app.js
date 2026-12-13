(function () {
    "use strict";

    const medien = ["MediaPlayPause", "MediaPlay", "MediaPause", "MediaStop", "MediaFastForward", "MediaRewind"];
    const codes = { 415: medien[1], 19: medien[2], 413: medien[3], 417: medien[4],
        412: medien[5], 10252: medien[0] };
    function zeit(ms) {
        const s = Math.floor(ms / 1000);
        return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
            .map(n => String(n).padStart(2, "0")).join(":");
    }
    function wert(fn) {
        try { return fn() || "unbekannt"; } catch (e) { return "unbekannt"; }
    }
    function eintrag(text, detail, aktion) { return { text, detail, aktion }; }

    function app(fatv, umgebung) {
        const { document, tizen = {}, webapis = {}, screen = {} } = umgebung;
        const el = id => document.getElementById(id);
        const usb = fatv.usbquelle(tizen);
        const log = fatv.protokoll({
            getItem: k => umgebung.localStorage.getItem(k),
            setItem: (k, v) => umgebung.localStorage.setItem(k, v)
        });
        const stapel = [];
        const aktuell = () => stapel[stapel.length - 1];
        const spieler = fatv.player(webapis, { melden: overlay });
        const standard = "↑ ↓  Auswählen      OK / →  Öffnen      ← / Zurück  Eine Ebene hoch";
        const proSeite = 8;

        function zeichnen() {
            const seite = aktuell();
            document.body.className = seite.video ? "wiedergabe" : "";
            el("titel").textContent = seite.titel;
            el("liste").textContent = "";
            el("hilfe").textContent = seite.hilfe || standard;
            const { liste, fokus } = seite;
            el("nummer").textContent = liste.length ? (fokus + 1) + " / " + liste.length : "";
            el("detail").textContent = liste.length ? liste[fokus].detail : seite.info || "Keine Einträge";
            const start = fokus - fokus % proSeite;
            liste.slice(start, start + proSeite).forEach((item, i) => {
                const knopf = document.createElement("button");
                knopf.textContent = item.text;
                knopf.onclick = () => { seite.fokus = start + i; zeichnen(); auswahl(); };
                el("liste").appendChild(knopf);
                if (start + i === fokus) knopf.focus();
            });
        }
        function zeigen(titel, liste, info) {
            const seite = { titel, liste: liste || [], fokus: 0, info };
            stapel.push(seite);
            zeichnen();
            return seite;
        }
        function fuellen(seite, liste, info) {
            if (aktuell() !== seite) return;
            seite.liste = liste;
            seite.info = info;
            seite.fokus = 0;
            zeichnen();
        }
        function zurueck() {
            if (stapel.length === 1) {
                try { tizen.application.getCurrentApplication().exit(); }
                catch (e) { log.melden("Hinweis", "Beenden nicht verfügbar"); }
                return;
            }
            const seite = stapel.pop();
            if (seite.abbruch) seite.abbruch();
            zeichnen();
        }
        async function auswahl() {
            const seite = aktuell();
            const item = seite.liste[seite.fokus];
            if (!item || !item.aktion) return;
            try { await item.aktion(); }
            catch (e) {
                log.melden("Fehler", e);
                if (aktuell() === seite) zeigen("Fehler", [], String(e));
            }
        }
        // Nur der noch sichtbare Auftrag darf eine neue Ansicht auslösen.
        async function laden(titel, arbeit) {
            const seite = zeigen(titel, [], "Wird geladen …");
            try {
                const liste = await arbeit();
                if (aktuell() !== seite) return;
                if (typeof liste === "function") {
                    stapel.pop();
                    liste();
                } else fuellen(seite, liste);
            } catch (e) {
                log.melden("Fehler", titel + " · " + e);
                fuellen(seite, [], String(e));
            }
        }

        function system() {
            const info = tizen.systeminfo;
            const seite = zeigen("System");
            function anzeigen(build) {
                const modell = build.model || wert(() => webapis.productinfo.getModelCode());
                const firmware = build.firmwareVersion || build.firmware ||
                    wert(() => webapis.productinfo.getFirmware());
                const version = wert(() => info.getCapability("platform.version"));
                const bild = screen.width && screen.height ? screen.width + " × " + screen.height : "unbekannt";
                fuellen(seite, [["Modell", modell], ["Firmware", firmware], ["Build", build.buildVersion],
                    ["Plattform", version], ["Bildschirm", bild],
                    ["Dateisystem", tizen.filesystem ? "vorhanden" : "nicht verfügbar"],
                    ["AVPlay", webapis.avplay ? "vorhanden" : "nicht verfügbar"]]
                    .map(([name, v]) => eintrag(name + "   " + (v || "unbekannt"), name + "\n" + (v || "unbekannt"))));
            }
            anzeigen({});
            if (info) {
                try { info.getPropertyValue("BUILD", anzeigen, e => log.melden("System", e)); }
                catch (e) { log.melden("System", e); }
            }
        }

        async function platten() {
            if (!tizen.filesystem) throw Error("Tizen-Dateisystem nicht verfügbar");
            const alle = await usb.listen();
            if (!alle.length) throw Error("Keine externe Platte eingebunden");
            return alle;
        }
        function ausPlatten(alle, weiter) {
            return alle.map(p => {
                const doppelt = p.name && p.gesamtBytes && !p.merkmal;
                const marke = p.mehrdeutig ? "Label mehrdeutig" : doppelt ? "Merkmal mehrdeutig" : "";
                const text = (p.name || "Ohne Namen") + " · " + (p.label || "ohne Label");
                return eintrag(text + (marke ? " · " + marke : ""),
                    text + "\n" + (p.gesamtBytes || "unbekannt") + " Byte\n\nMerkmal\n" +
                    (p.merkmal || "unbekannt") + "\n" + marke +
                    (p.mehrdeutig ? "\nZugriff gesperrt" : "\nOK zum Öffnen"),
                    p.mehrdeutig ? null : () => weiter(p));
            });
        }
        function aufloesen(p, relativ) {
            if (p.mehrdeutig || !p.label) throw Error("Label mehrdeutig");
            const pfad = p.label + (relativ ? "/" + relativ : "");
            return new Promise((ok, err) => tizen.filesystem.resolve(pfad, ok, err, "r"));
        }
        function browser(p, pfad, ordner) {
            return laden(pfad, async () => {
                const basis = ordner || await aufloesen(p);
                const inhalt = await new Promise((ok, err) => basis.listFiles(ok, err));
                return inhalt.filter(f => f.isDirectory || f.isFile)
                    .sort((a, b) => Number(!!b.isDirectory) - Number(!!a.isDirectory) || a.name.localeCompare(b.name))
                    .map(f => f.isDirectory ?
                        eintrag("▸  " + f.name, "Ordner\n" + f.name, () => browser(p, pfad + "/" + f.name, f)) :
                        eintrag(f.name, f.name + "\n\n" + (Number.isSafeInteger(f.fileSize) ? f.fileSize : "unbekannt") +
                            " Byte\nOK für AVPlay", () => starten(f.name, usb.uri(f))));
            });
        }
        function dateitest(t) {
            const abspielen = p => laden(t.id, async () => {
                const uri = usb.uri(await aufloesen(p, t.relativ));
                return () => starten(t.id + " · " + t.relativ, uri);
            });
            return laden(t.id + " · Platte für " + t.platte + " wählen", async () => {
                const alle = await platten();
                const passt = alle.filter(p => [p.name, p.label].some(n =>
                    n && n.toLowerCase() === t.platte.toLowerCase()));
                if (passt.length === 1 && !passt[0].mehrdeutig) return () => abspielen(passt[0]);
                return ausPlatten(alle, abspielen);
            });
        }
        function testliste() {
            zeigen("Testdateien", fatv.testdateien.map(t => eintrag(t.id + "   " + t.zweck,
                t.zweck + "\n\n" + t.platte + "\n" + t.relativ, () => dateitest(t))));
        }

        async function scan() {
            const seite = zeigen("Scan", [], "Suche Platten …");
            const ergebnisse = [];
            let ziel;
            let ende = false;
            seite.abbruch = () => {
                ende = true;
                if (ziel) usb.abbrechen(ziel.label);
            };
            try {
                const alle = await platten();
                for (const p of alle) {
                    if (ende) return;
                    if (p.mehrdeutig) {
                        ergebnisse.push(eintrag("Label mehrdeutig", "Kein Scan möglich"));
                        continue;
                    }
                    ziel = p;
                    let anzahl = 0;
                    const start = Date.now();
                    fuellen(seite, [eintrag("Scan abbrechen", p.label + " · läuft …", seite.abbruch)]);
                    const r = await usb.scan(p, { beiDatei() {
                        if (++anzahl % 100 === 0 && aktuell() === seite) {
                            el("detail").textContent = p.label + " · " + anzahl + " Dateien · " + (Date.now() - start) + " ms";
                        }
                    } });
                    const text = r.label + " · " + (r.grund || (r.teilscan ? "Teilscan" : "fertig")) +
                        " · " + r.dauerMs + " ms";
                    const details = text + "\n" + r.ordner + " Ordner\n" + r.dateien + " Dateien\n" +
                        r.mp4 + " MP4\n" + r.bytes + " Byte\n" + r.fehler + " Fehler\n" + r.meldungen.slice(0, 3).join("\n");
                    log.melden("Scan", details);
                    ergebnisse.push(eintrag(text, details));
                    if (ende) break;
                }
                seite.abbruch = null;
                fuellen(seite, ergebnisse);
            } catch (e) {
                log.melden("Scan", e);
                fuellen(seite, ergebnisse.concat(eintrag("Scanfehler", String(e))));
            }
        }

        function starten(titel, uri) {
            const seite = zeigen("Player · " + titel);
            seite.video = true;
            seite.hilfe = "← −10 s    → +30 s    ↑ Vorlauf    ↓ Rücklauf    OK Pause / Weiter    Stopp / Zurück Beenden";
            seite.abbruch = spieler.stopp;
            zeichnen();
            spieler.oeffnen(uri);
        }
        function overlay(s) {
            const seite = aktuell();
            if (!seite || !seite.video) return;
            const info = s.zustand + (s.tempo !== 1 ? " " + s.tempo + "×" : "") +
                (s.puffert ? " · puffert" : "") + "     " + zeit(s.position) + " / " + (s.dauer ? zeit(s.dauer) : "–") +
                "\nErste Position nach " + (s.erstePositionMs === null ? "–" : s.erstePositionMs + " ms") +
                "\n" + s.hinweis;
            el("detail").textContent = info;
            const kennung = [s.zustand, s.tempo, s.erstePositionMs, s.hinweis].join("|");
            if (seite.letzte !== kennung) log.melden(seite.titel, info);
            seite.letzte = kennung;
        }
        function steuerung(k) {
            const s = spieler.status();
            if (k === 10009 || k === 413) return zurueck();
            if (k === 37 || k === 39) return spieler.springen(k === 37 ? -10 : 30);
            if (k === 415) return spieler.fortsetzen();
            if (k === 19) return spieler.pause();
            if (k === 13 || k === 10252) return s.zustand === "spielt" ? spieler.pause() : spieler.fortsetzen();
            const richtung = k === 38 || k === 417 ? 1 : -1;
            spieler.spulen(richtung * (s.tempo === richtung * 2 ? 4 : 2));
        }
        function taste(e) {
            const k = e.keyCode;
            if (![13, 37, 38, 39, 40, 10009].includes(k) && !codes[k]) return;
            e.preventDefault();
            const seite = aktuell();
            if (seite.video) return steuerung(k);
            if (k === 10009 || k === 37) return zurueck();
            if (k === 13 || k === 39) return auswahl();
            if ((k === 38 || k === 40) && seite.liste.length) {
                seite.fokus = Math.max(0, Math.min(seite.liste.length - 1, seite.fokus + (k === 38 ? -1 : 1)));
                zeichnen();
            }
        }
        function pruefwert() {
            const seite = zeigen("Prüfwert");
            function lesen() {
                const alt = log.lesen();
                fuellen(seite, [eintrag("Neuen Prüfwert speichern", "Lokaler App-Speicher\n\n" +
                    (alt || "Noch kein Prüfwert") + "\n\nNach einem Neustart hier vergleichen.", () => {
                    const neu = "M1-" + Date.now();
                    if (!log.speichern(neu)) throw Error("Prüfwert stimmt nicht überein");
                    log.melden("Prüfwert", neu);
                    lesen();
                })]);
            }
            try { lesen(); }
            catch (e) { log.melden("Prüfwert", e); fuellen(seite, [], "Speicher nicht verfügbar · " + e); }
        }
        function protokoll() {
            zeigen("Protokoll", log.eintraege.slice().reverse().map(e => {
                const uhr = new Date(e.zeit).toTimeString().slice(0, 8);
                return eintrag(uhr + "  " + e.stufe + " · " + e.text, uhr + "\n" + e.stufe + "\n" + e.text);
            }));
        }
        for (const name of medien) {
            try {
                if (tizen.tvinputdevice && tizen.tvinputdevice.registerKey) tizen.tvinputdevice.registerKey(name);
            } catch (e) { log.melden("Medientaste", name + " · " + e); }
        }
        document.addEventListener("keydown", taste);
        const auswahlPlatte = titel => laden(titel, async () => ausPlatten(await platten(), p => browser(p, p.label)));
        zeigen("Diagnose", [
            eintrag("System", "Gerät, Firmware, Plattform und Bildschirm", system),
            eintrag("Platten", "Speicherlabels und Merkmale vergleichen", () => auswahlPlatte("Platten")),
            eintrag("Browser", "Ordner durchsuchen und Dateien mit AVPlay öffnen", () => auswahlPlatte("Browser")),
            eintrag("Testdateien", "T01–T26\nWiedergabe vom jeweiligen USB-Speicher", testliste),
            eintrag("Scan", "Alle eingebundenen Platten nacheinander lesen und zählen", scan),
            eintrag("Prüfwert", "Lokalen App-Speicher über einen Neustart prüfen", pruefwert),
            eintrag("Protokoll", "Meldungen dieser Sitzung, neueste zuerst", protokoll)
        ]);
        aktuell().hilfe = "↑ ↓  Auswählen      OK / →  Öffnen      Zurück  Diagnose beenden";
        zeichnen();
        return { spieler, log };
    }

    if (typeof window !== "undefined") {
        window.FATV = window.FATV || {};
        window.FATV.app = app;
        window.addEventListener("DOMContentLoaded", () => app(window.FATV, window));
    }
    if (typeof module !== "undefined" && module.exports) module.exports = app;
}());
