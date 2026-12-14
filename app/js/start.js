/* FilmArchiv TV – Start auf dem Fernseher: Cache sofort zeigen, dann Platten im Hintergrund einlesen (nur lesend). Kein Autostart einer Wiedergabe. */
(function () {
    "use strict";
    var F = window.FATV;
    var wurzel = document.getElementById("app");
    if (typeof tizen === "undefined") { if (!window.FATV_VORSCHAU) wurzel.textContent = "Kein Tizen-Gerät – bitte tests/ui/vorschau.html verwenden."; return; }
    var sp = F.speicher(tizen.filesystem), tq = F.tizenquelle(tizen.filesystem);
    // Die echte Geräte-URI des Ordners wgt-private/cover (heißt auf dem TV nicht "wgt-private/…"); Bilder werden damit adressiert.
    var coverBasis = (function () {
        try { var b = tizen.filesystem.toURI("wgt-private/cover"); return typeof b === "string" ? b.replace(/\/+$/, "") : null; } catch (e) { return null; }
    }());
    var uri = function (p) {
        if (coverBasis && /^wgt-private\/cover\/tmdb\/[A-Za-z0-9._-]+$/.test(p)) return coverBasis + "/tmdb/" + p.slice("wgt-private/cover/tmdb/".length);   // P-016
        if (coverBasis && /^wgt-private\/cover\/[A-Za-z0-9._-]+$/.test(p)) return coverBasis + "/" + p.slice("wgt-private/cover/".length);
        try { return tizen.filesystem.toURI(p); } catch (e) { return null; }
    };
    var blobUrls = {};
    /** Ersatz, wenn <img> eine Quelle nicht lädt: Bytes über tizen.filesystem lesen (Modus "r") und als Blob-URL liefern. Promise<string|null>. */
    function bildErsatz(src) {
        if (blobUrls[src]) return Promise.resolve(blobUrls[src]);
        var name = src.slice(src.lastIndexOf("/") + 1), lese;
        if (coverBasis && src.indexOf(coverBasis + "/tmdb/") === 0 && /^[A-Za-z0-9._-]+$/.test(name)) lese = Promise.resolve().then(function () { return sp.leseBytes("wgt-private/cover/tmdb/" + name); });   // P-016
        else if (/^cover-vorab\/(?:filme|serien)\/[0-9a-f]{64}\.jpg$/.test(src)) lese = vorabLeser.lies(src.slice("cover-vorab/".length));
        else if (coverBasis && src.indexOf(coverBasis + "/") === 0 && /^[A-Za-z0-9._-]+$/.test(name)) lese = Promise.resolve().then(function () { return sp.leseBytes("wgt-private/cover/" + name); });
        else return Promise.resolve(null);
        return lese.then(function (b) {
            blobUrls[src] = URL.createObjectURL(new Blob([b], { type: /\.png$/.test(name) ? "image/png" : "image/jpeg" }));
            return blobUrls[src];
        }, function () { return null; });
    }
    var platten = null; // [{label, id, art}] nach der Erkennung
    var scanLaeuft = true;
    var letzterStatus = "";
    var live = null;     // Stand des Index im Speicher (aus dem Einlesen); unabhängig davon, ob das Schreiben nach wgt-private gelang
    var vorabLeser = F.covervorab.paketleser(tizen.filesystem, window.XMLHttpRequest);

    // Medientasten der Fernbedienung (Privileg tv.inputdevice, Anforderung aus M1)
    ["MediaPlayPause", "MediaPlay", "MediaPause", "MediaStop", "MediaRewind", "MediaFastForward"].forEach(function (name) {
        try { tizen.tvinputdevice.registerKey(name); } catch (e) { /* Taste nicht vorhanden */ }
    });

    /** Absolute file:///-URI der Datei für AVPlay; Auflösen nur im Modus "r". */
    function dateiUri(eintrag) {
        var d = F.playeransicht.dateiVon(eintrag);
        if (!platten) return Promise.reject(new Error("Die Platten werden noch erkannt – bitte einen Moment warten."));
        var p = platten.filter(function (x) { return x.id === d.platte; })[0];
        if (!p) return Promise.reject(new Error((eintrag.art === "film" ? "Die Filmplatte" : "Die Serienplatte") + " ist nicht angeschlossen."));
        return new Promise(function (ok, err) {
            tizen.filesystem.resolve(p.label + "/" + d.pfad, function (datei) {
                try { ok(datei.toURI()); } catch (e) { err(e); }
            }, function (e) { err(new Error("Datei nicht gefunden: " + d.pfad + " (" + (e && e.message || e) + ")")); }, F.pfadschutz.pruefeLesemodus("r"));
        });
    }

    // Verlauf/Positionen, Meine Liste und Einstellungen: nur wgt-private, atomar, robust gegen kaputte Dateien (kern/nutzerdaten.js)
    var ui = null;
    var nd = F.nutzerdaten.nutzerdaten(sp, { fehler: function (t) { if (ui) ui.meldung("Speichern nicht möglich: " + t); } }), daten = nd.laden();
    if (typeof nd.ladeEinstellungen === "function") {     // P-015: Autoplay-Schalter; Hinweise zu einer beschädigten Einstellungsdatei wie bei Verlauf/Liste melden
        daten.einstellungen = nd.ladeEinstellungen();
        if (typeof nd.meldungen === "function") daten.meldungen = nd.meldungen();
    }
    // P-016: stille TMDb-Coversuche (Nutzerentscheidung 14.12.2026). Ohne gültigen Schlüssel (Vorlage im Repository) bleibt sie still aus.
    var TS = F.tmdbsuche || null, tmdbSchluessel = F.tmdbSchluessel || null;
    var tmdbBereit = !!(TS && TS.schluesselGueltig(tmdbSchluessel) && window.XMLHttpRequest);
    var tmdbCache = null, tmdbLauf = null, tmdbUhr = null;
    try { tmdbCache = TS ? TS.ladeCache(sp) : null; } catch (e) { tmdbCache = null; }
    function tmdbBild(art, x) { return TS && tmdbCache ? TS.bildFuer(tmdbCache, art, x) : null; }
    function modell(verlauf) {
        var m = F.modell.baue(live || F.katalog.laden(sp), verlauf, uri, { coverBasis: coverBasis, tmdbBild: tmdbBild });
        // Erkannte, aber noch nicht im Index gespeicherte Platten: Startseite zeigt "wird eingelesen" statt "Keine Platte gefunden"
        m.scanLaeuft = scanLaeuft;
        m.erkannt = { filme: false, serien: false };
        (platten || []).forEach(function (p) { if (p.art === "filme") m.erkannt.filme = true; if (p.art === "serien") m.erkannt.serien = true; });
        return m;
    }
    function modellAktualisieren() { if (ui) ui.neuesModell(modell(ui.modell.verlauf), true); }
    // Anzeige nur auffrischen, wenn sich sichtbar etwas geändert hat (Titelzahl oder Zahl der Titelbilder)
    var letzteSig = "";
    function sigVon(c) {
        var n = 0, titel = 0;
        Object.keys((c && c.platten) || {}).forEach(function (k) { c.platten[k].dateien.forEach(function (d) { titel++; if (d.vorab || d.cover) n++; }); });
        return titel + "/" + n;
    }
    ui = F.oberflaeche(wurzel, modell(daten.verlauf), {
        liste: daten.liste,
        einstellungen: daten.einstellungen,      // P-015: Autoplay-Schalter (wgt-private/einstellungen-v1.json, Voreinstellung aus)
        verlaufGeaendert: function (v) { nd.speichereVerlauf(v); },
        listeGeaendert: function (l) { nd.speichereListe(l); },
        einstellungenGeaendert: function (e) { nd.speichereEinstellungen(e); },
        bildErsatz: bildErsatz,
        coverSucheGeaendert: function (an) { if (an) tmdbPlanen(1000); else tmdbStoppen(); },   // P-016: Schalter „Cover automatisch suchen“
        beenden: function () {   // ausstehende Schreibvorgänge (Verlauf, Liste) abschließen – höchstens 3 s –, dann genau einmal beenden
            var weg = function () { try { tizen.application.getCurrentApplication().exit(); } catch (e) { /* nichts */ } };
            var fertig = false, protokollGestartet = false, einmal = function () { if (!fertig) { fertig = true; weg(); } };
            // Das Protokoll (Konsole + wgt-private/beenden-log.txt) wird nur ANGESTOSSEN, nie abgewartet; es gibt höchstens einen Schreibversuch.
            var protokoll = function (text) {
                if (protokollGestartet) return;
                protokollGestartet = true;
                try { console.log("[FilmArchiv TV] Beenden: " + text); } catch (e) { /* keine Konsole */ }
                try { sp.schreibeText("wgt-private/beenden-log.txt", new Date().toISOString() + " " + text + "\n").then(function () { /* geschrieben */ }, function () { /* nur Protokoll */ }); } catch (e) { /* nur Protokoll */ }
            };
            var ende = function (text) { protokoll(text); einmal(); };
            // Notbremse: hängt nd.fertig(), wird nach 3 s trotzdem beendet
            setTimeout(function () { if (!fertig) ende("Zeitüberschreitung nach 3 s – ausstehende Schreibvorgänge evtl. unvollständig"); }, 3000);
            nd.fertig().then(function (r) { ende(r && r.ok ? "alle Daten gesichert" : "beendet MIT Fehlern: " + ((r && r.meldungen) || []).join(" | ")); },
                             function (e) { ende("Fehler beim Abschluss: " + (e && e.message || e)); });
        },
        playerQuelle: { backend: function () { return F.avplay(window.webapis); }, uri: dateiUri }
    });
    // ---------- Einlesen: neu startbar (Platte ab- oder angesteckt) ----------
    var vorabZuordnung = F.covervorab.laden(vorabLeser);   // Windows-Cover-Zuordnung nur einmal laden, auch bei erneutem Einlesen
    var lauf = 0, laufend = null, neustartUhr = null, neustartNr = 0, plattenHinweis = "";
    // Hinweise zu Fehlern bleiben nach dem Einlesen sichtbar (Diagnose auf dem TV), sonst wird die Statuszeile geleert
    var BLEIBT = /Fehler|nicht gespeichert|nicht lesbar|unvollständig|nicht mehr erreichbar|Ersatzweg/;
    function zeigeStatus(t) {
        letzterStatus = t || "";
        ui.einlesestatus(plattenHinweis ? (letzterStatus ? plattenHinweis + " · " + letzterStatus : plattenHinweis) : letzterStatus);
    }
    /* ---------- P-016: TMDb-Coversuche – nach dem Einlesen, nacheinander, abbrechbar, ohne Meldungen ---------- */
    function tmdbStoppen() {
        if (tmdbUhr) { clearTimeout(tmdbUhr); tmdbUhr = null; }
        if (tmdbLauf) { tmdbLauf.abbrechen(); tmdbLauf = null; }
        if (ui && ui.tmdbSuche) ui.tmdbSuche(false);
    }
    function tmdbAn() { return tmdbBereit && !!tmdbCache && !!ui && !!ui.einstellungen && ui.einstellungen.coverSuche !== false; }
    function tmdbPlanen(ms) {
        tmdbStoppen();
        if (!tmdbAn()) return;
        tmdbUhr = setTimeout(function () { tmdbUhr = null; tmdbStarten(); }, ms);
    }
    function tmdbStarten() {
        if (!tmdbAn() || scanLaeuft || tmdbLauf) return;
        var k = TS.kandidaten(modell([]), tmdbCache, Date.now());
        if (!k.length) return;
        var l = TS.suche({ schluessel: tmdbSchluessel, XHR: window.XMLHttpRequest, sp: sp, cache: tmdbCache, kandidaten: k,
            beschaeftigt: function () { return !!(ui.beschaeftigt && ui.beschaeftigt()); },
            anzeige: function (an) { if (tmdbLauf === l && ui.tmdbSuche) ui.tmdbSuche(an); },
            neu: function () { if (tmdbLauf === l) modellAktualisieren(); } });
        tmdbLauf = l;
        var ende = function () { if (tmdbLauf === l) tmdbLauf = null; };
        l.fertig.then(ende, ende);
    }
    function einlesenStarten() {
        tmdbStoppen();
        var meinLauf = ++lauf;
        var aktuell = function () { return meinLauf === lauf; };   // ein neuerer Lauf (oder ein Abbruch) macht diesen Lauf ungültig
        scanLaeuft = true; letzteSig = ""; letzterStatus = "";
        laufend = F.einlesen.einlesen(tq, sp, { fortschritt: function (t) { if (aktuell()) zeigeStatus(t); }, abbruch: function () { return !aktuell(); },
            verkleinern: F.bilder.verkleinern, vorab: vorabZuordnung, zuordnung: function (z) { if (!aktuell()) return; platten = z; modellAktualisieren(); }, zwischenspeicher: true,
            vorabInfo: function () { return "Windows-Cover nicht lesbar" + (vorabLeser.fehler ? " (" + vorabLeser.fehler.slice(0, 90) + ")" : ""); },
            zwischenstand: function (cache, art) {
                if (!aktuell()) return;
                live = cache;
                if (art === "still") return;
                var s = sigVon(cache);
                if (s !== letzteSig) { letzteSig = s; modellAktualisieren(); }
            } }).then(function () {
            if (!aktuell()) return;
            scanLaeuft = false;
            zeigeStatus(BLEIBT.test(letzterStatus) ? letzterStatus : "");
            ui.neuesModell(modell(ui.modell.verlauf), true);
            tmdbPlanen(5000);       // P-016
        }, function (f) { if (!aktuell()) return; scanLaeuft = false; modellAktualisieren(); zeigeStatus("Einlesen fehlgeschlagen: " + (f && f.message || f)); tmdbPlanen(5000); });
        return laufend;
    }
    /** Laufendes Einlesen abbrechen (wirksam zwischen zwei Dateien) und nach nachMs neu starten – erst wenn der alte Lauf beendet ist (nie zwei Läufe gleichzeitig). */
    function einlesenNeu(nachMs) {
        lauf++;
        tmdbStoppen();              // P-016: Suche sofort beenden, nicht erst beim verzögerten Einlesen
        var nr = ++neustartNr;
        if (neustartUhr) clearTimeout(neustartUhr);
        neustartUhr = setTimeout(function () {
            neustartUhr = null;
            var weiter = function () { if (nr === neustartNr) einlesenStarten(); };
            Promise.resolve(laufend).then(weiter, weiter);
        }, nachMs);
    }
    /** Platte angesteckt: neu erkennen und einlesen. Abgezogen: laufendes Einlesen abbrechen, Platte aus der Zuordnung nehmen, dezenter Hinweis. */
    function plattenAenderung(s) {
        if (!s || s.type !== "EXTERNAL") return;
        if (s.state === "MOUNTED") {
            plattenHinweis = "";
            zeigeStatus("Platte angeschlossen – wird eingelesen …");
            einlesenNeu(2000);      // kurz warten: das System meldet eine Platte oft mehrfach, bis sie vollständig eingehängt ist
            return;
        }
        tmdbStoppen();              // P-016
        var warLaufend = scanLaeuft;
        lauf++;                     // laufendes Einlesen abbrechen; es speichert keinen Teilstand (einlesen.js)
        scanLaeuft = false;
        plattenHinweis = "Platte entfernt";
        platten = (platten || []).filter(function (p) { return p.label !== s.label; });   // Wiedergabe meldet "nicht angeschlossen"
        modellAktualisieren();
        zeigeStatus("");
        if (warLaufend && platten.length) einlesenNeu(3000);   // die übrige Platte fertig einlesen
        else tmdbPlanen(5000);      // P-016
    }
    try {
        if (typeof tizen.filesystem.addStorageStateChangeListener === "function")
            tizen.filesystem.addStorageStateChangeListener(plattenAenderung, function () { /* ohne Listener: neue Erkennung erst beim nächsten Start */ });
    } catch (e) { /* nicht verfügbar: neue Erkennung erst beim nächsten Start */ }
    einlesenStarten();
    if (daten.meldungen.length) nd.sicherungen().then(function (m) {
        ui.meldung(m.length ? m.join(" · ") : "Gespeicherte Daten waren teilweise unbrauchbar – brauchbare Einträge wurden übernommen.");
    });
}());
