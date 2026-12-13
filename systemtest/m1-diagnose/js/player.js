(function () {
    "use strict";

    // Zeiten in ms, Sprungweite in Sekunden. Nur die erste Positionsmeldung ist messbar.
    function player(webapis, optionen) {
        const { melden = () => {}, jetzt = Date.now, timeoutMs = 15000 } = optionen || {};
        const av = webapis && webapis.avplay;
        let aktiv = null;
        let ladefrist, wiederholung;
        let sucht = false;
        let daten = anfang();

        function anfang() {
            return { zustand: "leer", position: 0, dauer: 0, erstePositionMs: null,
                puffert: false, tempo: 1, ersatz: false, hinweis: "" };
        }
        const status = () => Object.assign({}, daten);
        function anzeigen(aenderung) {
            Object.assign(daten, aenderung);
            melden(status());
        }

        function schliessen(zustand, hinweis) {
            const offen = aktiv;
            aktiv = null;
            clearTimeout(ladefrist);
            clearTimeout(wiederholung);
            sucht = false;
            const fehler = hinweis ? [String(hinweis)] : [];
            if (offen) {
                try { av.stop(); } catch (e) { fehler.push(String(e)); }
                try { av.close(); } catch (e) { fehler.push(String(e)); }
            }
            anzeigen({ zustand, hinweis: fehler.join(" · "), puffert: false, tempo: 1, ersatz: false });
        }
        function oeffnen(uri) {
            if (aktiv) schliessen("leer");
            daten = anfang();
            anzeigen({ zustand: "öffnet" });
            if (!av || typeof av.open !== "function") return schliessen("fehler", "AVPlay nicht verfügbar");
            if (!/^file:\/\/\/[^/]/i.test(uri)) return schliessen("fehler", "Keine lokale Datei");
            const sitzung = { start: jetzt() };
            aktiv = sitzung;
            // Auch nach Timeout, Stop oder Dateiewechsel können alte Rückrufe eintreffen.
            const aktuell = fn => (...args) => {
                if (aktiv === sitzung) fn(...args);
            };
            const fehler = aktuell(e => schliessen("fehler", e || "Ladefehler"));
            ladefrist = setTimeout(() => fehler("Zeitüberschreitung beim Öffnen"), timeoutMs);
            try {
                av.open(uri);
                av.setListener({
                    onbufferingstart: aktuell(() => anzeigen({ puffert: true })),
                    onbufferingcomplete: aktuell(() => anzeigen({ puffert: false })),
                    oncurrentplaytime: aktuell(position => {
                        if (!Number.isFinite(position) || position < 0) return;
                        if (daten.erstePositionMs === null) daten.erstePositionMs = jetzt() - sitzung.start;
                        anzeigen({ position });
                    }),
                    onstreamcompleted: aktuell(() => schliessen("beendet")),
                    onerror: fehler
                });
                av.setDisplayRect(0, 0, 1920, 1080);
                av.prepareAsync(aktuell(() => {
                    try {
                        const dauer = av.getDuration();
                        anzeigen({ zustand: "bereit", dauer: dauer > 0 ? dauer : 0 });
                        fortsetzen();
                    } catch (e) { fehler(e); }
                }), fehler);
            } catch (e) { fehler(e); }
        }

        function normaltempo() {
            clearTimeout(wiederholung);
            if (daten.zustand !== "spult") return true;
            if (!daten.ersatz) {
                try { av.setSpeed(1); }
                catch (e) { schliessen("fehler", e); return false; }
            }
            anzeigen({ zustand: "spielt", tempo: 1, ersatz: false, hinweis: "" });
            return true;
        }
        function fortsetzen() {
            if (!normaltempo() || !["bereit", "pausiert"].includes(daten.zustand)) return;
            try {
                av.play();
                clearTimeout(ladefrist);
                if (aktiv) anzeigen({ zustand: "spielt" });
            } catch (e) { schliessen("fehler", e); }
        }
        function pause() {
            if (!normaltempo() || daten.zustand !== "spielt") return;
            try {
                av.pause();
                if (aktiv) anzeigen({ zustand: "pausiert" });
            } catch (e) { schliessen("fehler", e); }
        }

        function suche(sekunden) {
            if (sucht) return;
            const sitzung = aktiv;
            // Ziel im Inneren halten, am Rand niemals in die Gegenrichtung springen.
            const rand = Math.min(1000, Math.floor(daten.dauer / 4));
            const ziel = Math.max(rand, Math.min(daten.dauer - rand, daten.position + sekunden * 1000));
            if (!rand || (ziel - daten.position) * sekunden <= 0) {
                normaltempo();
                return anzeigen({ hinweis: rand ? "Sprunggrenze erreicht" : "Dauer unbekannt" });
            }
            sucht = true;
            function fertig(fehler) {
                if (aktiv !== sitzung) return;
                sucht = false;
                if (fehler) {
                    normaltempo();
                    return anzeigen({ hinweis: "Sprung fehlgeschlagen · " + fehler });
                }
                anzeigen({ position: ziel });
                if (daten.ersatz) wiederholung = setTimeout(ersatzsprung, 1000);
            }
            try { av.seekTo(ziel, () => fertig(), e => fertig(e || "Seek")); }
            catch (e) { fertig(e); }
        }
        function ersatzsprung() {
            if (daten.ersatz) suche(daten.tempo > 0 ? 30 : -10);
        }
        function springen(sekunden) {
            if (![30, -10].includes(sekunden) || !normaltempo()) return;
            if (["spielt", "pausiert"].includes(daten.zustand)) suche(sekunden);
        }
        function spulen(tempo) {
            if (![2, 4, -2, -4].includes(tempo) || !normaltempo()) return;
            if (daten.zustand === "pausiert") fortsetzen();
            if (daten.zustand !== "spielt") return;
            try {
                av.setSpeed(tempo);
                anzeigen({ zustand: "spult", tempo, hinweis: "" });
            } catch (e) {
                anzeigen({ zustand: "spult", tempo, ersatz: true,
                    hinweis: "Spulen nicht unterstützt · wiederholte Sprünge" });
                ersatzsprung();
            }
        }
        return { status, oeffnen, pause, fortsetzen, springen, spulen, stopp: () => schliessen("leer") };
    }

    if (typeof window !== "undefined") {
        window.FATV = window.FATV || {};
        window.FATV.player = player;
    }
    if (typeof module !== "undefined" && module.exports) module.exports = player;
}());
