/* FilmArchiv TV – Player-Steuerung (Zustände, Spulen, Pause, Ende, TV-Aus). Rein, ohne DOM; das Wiedergabe-Backend wird übergeben. */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;
    var sp = knoten ? require("./spulen.js") : window.FATV.spulen;

    var SPRUNG_FRIST = 10000;   // ms: so lange wartet ein seekTo auf seinen Rückruf
    var NOTBREMSE = 2000;       // ms ohne Tastenwiederholung = losgelassen, solange im Player noch nie ein keyup kam
    var FESTLEGEN = 500;        // ms nach dem Loslassen bis zum (einzigen) Sprung; weitere Antipper summieren sich
    /**
     * steuerung(backend, optionen) – backend: { oeffne(uri, rechteck, rueckrufe), spiele(), pause(), springe(sek, ok, fehler), schliesse() }
     * rueckrufe: { bereit(dauerSek), zeit(sek), ende(), fehler(text), puffert(bool) }
     * optionen: { jetzt(), melden(status), beendet(position, dauer, grund, gestartet), uhr: { setTimeout, clearTimeout } }
     * Kein Autostart: abgespielt wird nur nach starten(), das die Oberfläche erst nach OK aufruft.
     */
    function steuerung(backend, optionen) {
        var o = optionen || {};
        var jetzt = o.jetzt || Date.now;
        var uhr = o.uhr || { setTimeout: function (f, ms) { return setTimeout(f, ms); }, clearTimeout: function (id) { clearTimeout(id); } }; // nicht als Methode binden (Illegal invocation im Browser)
        var spuler = sp.spuler();
        var SUCHLAUF = [20, 60, 180, 480];        // Starttempo (Sekunden Film je Sekunde) je Druck der Vorlauf/Rücklauf-Taste; danach beschleunigt die Kurve weiter
        /** Virtueller Kurvenzeitpunkt, ab dem die Kurve mit dem Starttempo der Stufe läuft. */
        function suchVersatz(stufe) { return sp.zeitFuerTempo(SUCHLAUF[stufe]); }
        var s = { zustand: "leer", position: 0, dauer: 0, ziel: null, stufe: null, puffert: false, fehler: null, hinweis: null };
        var warSpielend = false, festlegen = null, suchlauf = null, letzteTaste = 0, sucht = false, laedtFrist = null, aus = false, gespielt = false;
        var keyupVerlaesslich = false;            // einmal ein keyup im Player empfangen: dann gilt keyup als verlässlich, keine Zeitgrenze
        var gen = 0;                              // Generationszähler: Rückrufe älterer Läufe/Zustände werden ignoriert
        var sprungFrist = null;
        var letzteZeit = null, fortschritt = 0;   // echter Wiedergabefortschritt (nur natürliche Zeitschritte, keine Sprungweiten)
        var rueckfall = false, rueckPos = 0;      // Fortsetzungssprung misslungen: Wiedergabe läuft von vorn, die alte Stelle bleibt gespeichert, bis echter Fortschritt bestätigt ist

        function melde() { if (o.melden) o.melden(Object.assign({}, s)); }
        function setze(x) { Object.assign(s, x); if (x.zustand === "spielt") gespielt = true; melde(); }

        /** seekTo mit Frist: genau EIN Ergebnis (ok/fehler/Zeitüberschreitung); danach ignorierte Nachzügler. */
        function springe(ziel, fertig) {
            var erledigt = false, frist = null, g = gen;
            function ergebnis(erfolg) {
                if (erledigt) return; erledigt = true;
                uhr.clearTimeout(frist);
                if (g !== gen || aus || s.zustand === "fehler") return;
                fertig(erfolg);
            }
            frist = uhr.setTimeout(function () { ergebnis(false); }, SPRUNG_FRIST);
            sprungFrist = frist;
            try { backend.springe(ziel, function () { ergebnis(true); }, function () { ergebnis(false); }); } catch (e) { ergebnis(false); }
        }

        function aufraeumen() {   // alle ausstehenden Timer/Zustände entwerten
            gen++; uhr.clearTimeout(sprungFrist); sprungFrist = null;
            uhr.clearTimeout(festlegen); festlegen = null; uhr.clearTimeout(laedtFrist);
            suchlauf = null; spuler.beenden(); letzteTaste = 0; sucht = false;
        }
        function fehler(text) {
            if (aus) return;
            aufraeumen();                                              // entwertet auch alle späteren Backend-Rückrufe (z. B. ein spätes ende())
            setze({ zustand: "fehler", fehler: text, ziel: null, stufe: null });   // Fehlerzustand VOR dem Schließen des Backends
            try { backend.schliesse(); } catch (e) { /* schon zu */ }
        }

        function starten(uri, position, rechteck, pruefung) {
            aufraeumen();                          // entwertet ALLE Rückrufe/Timer eines früheren Laufs – vor jedem frühen Return
            sucht = false; warSpielend = false; rueckfall = false; letzteZeit = null; fortschritt = 0; gespielt = false;
            var meine = gen;
            if (pruefung && !pruefung.abspielbar) { setze({ zustand: "fehler", fehler: pruefung.fehlertext }); return; }
            setze({ zustand: "laedt", position: position || 0, hinweis: pruefung && pruefung.hinweis || null });
            laedtFrist = uhr.setTimeout(function () { if (meine !== gen) return; fehler(pruefung ? pruefung.fehlertext : "Zeitüberschreitung beim Öffnen."); }, 20000);
            try {
                backend.oeffne(uri, rechteck, {
                    bereit: function (dauer) {
                        if (meine !== gen || aus || s.zustand !== "laedt") return;
                        s.dauer = dauer > 0 ? dauer : 0;
                        var los = function (erfolg) {
                            if (meine !== gen || aus || s.zustand !== "laedt") return;
                            uhr.clearTimeout(laedtFrist);
                            if (erfolg === false) { rueckfall = true; rueckPos = position; letzteZeit = null; fortschritt = 0; s.position = 0; s.hinweis = "Die gespeicherte Stelle konnte nicht angesprungen werden – Wiedergabe beginnt von vorn."; }
                            try { backend.spiele(); setze({ zustand: "spielt" }); } catch (e) { fehler(pruefung ? pruefung.fehlertext : String(e)); }
                        };
                        if (position > 1 && (!s.dauer || position < s.dauer - 2)) springe(position, los); else { s.position = 0; los(true); }
                    },
                    zeit: function (sek) { if (meine === gen && !aus && !sucht && s.zustand !== "fehler" && sek >= 0) { s.position = sek;
                        if (s.zustand === "spielt" && letzteZeit !== null) { var dd = sek - letzteZeit; if (dd > 0 && dd <= 3) fortschritt += dd; }   // Sprünge zählen nicht
                        letzteZeit = sek;
                        if (rueckfall && fortschritt >= 10) rueckfall = false;
                        melde(); } },
                    ende: function () { if (meine !== gen || aus || s.zustand === "fehler") return; rueckfall = false; beenden("ende"); },
                    fehler: function () { if (meine !== gen) return; fehler(pruefung ? pruefung.fehlertext : "Wiedergabefehler."); },
                    puffert: function (b) { if (meine === gen && !aus && s.zustand !== "fehler") setze({ puffert: !!b }); }
                });
            } catch (e) { fehler(pruefung ? pruefung.fehlertext : String(e)); }
        }

        function pause() { if (s.zustand !== "spielt") return; backend.pause(); setze({ zustand: "pausiert" }); }
        function weiter() { if (s.zustand !== "pausiert") return; backend.spiele(); setze({ zustand: "spielt" }); }

        function spulenBeginnen() {
            if (s.zustand === "spult") return;
            warSpielend = s.zustand === "spielt";
            if (warSpielend) backend.pause();
            s.zustand = "spult";
        }
        function suchTempo(t) { return sp.tempoKurve(suchVersatz(suchlauf.stufe) + Math.max(0, t - suchlauf.seit) / 1000); }
        function zielSuchlauf(t) {
            var tv = suchVersatz(suchlauf.stufe);
            return sp.begrenze(suchlauf.basis + suchlauf.richtung * (sp.kurve(tv + Math.max(0, t - suchlauf.seit) / 1000) - sp.kurve(tv)), s.dauer);
        }
        /** Aktuelles Spulziel (auch bei noch gehaltener Taste) – bevor irgendetwas zurückgesetzt wird. */
        function aktuellesZiel(t) {
            if (suchlauf) return zielSuchlauf(t);
            if (spuler.aktiv()) { var z = spuler.ziel(t); if (z !== null && z !== undefined) return z; }
            return s.ziel !== null && s.ziel !== undefined ? s.ziel : s.position;
        }
        function zielAnwenden() {
            if (s.zustand !== "spult" || sucht) return;
            var ziel = aktuellesZiel(jetzt());
            uhr.clearTimeout(festlegen); festlegen = null;
            suchlauf = null; spuler.beenden(); letzteTaste = 0;
            sucht = true;
            setze({ ziel: ziel, stufe: null });
            springe(ziel, function (erfolg) {
                sucht = false;
                if (erfolg) { s.position = ziel; letzteZeit = null; } else s.hinweis = "Sprung nicht möglich – die Stelle bleibt unverändert.";
                if (warSpielend) { try { backend.spiele(); } catch (e) { return fehler(String(e)); } setze({ zustand: "spielt", ziel: null }); }
                else setze({ zustand: "pausiert", ziel: null });
            });
        }
        function aktualisiere(t) {
            if (s.zustand !== "spult" || sucht) return;
            if (suchlauf) { setze({ ziel: zielSuchlauf(t), stufe: (suchlauf.richtung > 0 ? "▸▸ ×" : "◂◂ ×") + Math.max(1, Math.round(suchTempo(t))) }); return; }
            if (spuler.aktiv()) {
                // Notbremse, falls das Gerät kein keyup schickt: nach 2 s ohne Wiederholung gilt die Taste als losgelassen (entfällt nach dem ersten keyup)
                if (!keyupVerlaesslich && letzteTaste && t - letzteTaste > NOTBREMSE && spuler.ziel(t) !== null) loslassen(letzteTaste);
                var st = spuler.stufe(t);
                setze({ ziel: spuler.ziel(t), stufe: st ? (spuler.richtung() > 0 ? "▸▸ " : "◂◂ ") + st : null });
            }
        }
        function loslassen(t) {
            if (s.zustand !== "spult" || suchlauf || sucht || !spuler.aktiv()) return;
            spuler.loslassen(t); letzteTaste = 0;
            setze({ ziel: spuler.ziel(t), stufe: null });
            uhr.clearTimeout(festlegen);
            festlegen = uhr.setTimeout(zielAnwenden, FESTLEGEN); // weitere Antipper summieren sich
        }

        function taste(r, art) {
            var t = jetzt();
            if (aus) return true;
            if (art === "up") keyupVerlaesslich = true;
            if (s.zustand === "fehler") { if (art !== "up" && (r === "ok" || r === "zurueck" || r === "stopp")) beenden("fehler"); return true; }
            if (r === "zurueck" || r === "stopp") { if (art !== "up") beenden("stopp"); return true; }
            if (s.zustand === "laedt" || s.zustand === "leer" || sucht) return true;
            if (r === "links" || r === "rechts") {
                var richtung = r === "rechts" ? 1 : -1;
                if (art === "up") { loslassen(t); return true; }
                if (suchlauf) { var b0 = zielSuchlauf(t); suchlauf = null; spuler.beenden(); s.ziel = b0; }
                spulenBeginnen();
                uhr.clearTimeout(festlegen);
                spuler.druecken(richtung, aktuellesBasis(t), s.dauer, t);
                letzteTaste = t;
                aktualisiere(t);
                return true;
            }
            if (art === "up") return true;
            if (r === "vorlauf" || r === "ruecklauf") {
                var ri = r === "vorlauf" ? 1 : -1;
                spulenBeginnen();
                uhr.clearTimeout(festlegen);
                if (suchlauf && suchlauf.richtung === ri) { suchlauf.basis = zielSuchlauf(t); suchlauf.seit = t; suchlauf.stufe = Math.min(SUCHLAUF.length - 1, suchlauf.stufe + 1); }
                else { var b = aktuellesZiel(t); spuler.beenden(); suchlauf = { basis: b, richtung: ri, seit: t, stufe: 0 }; }
                aktualisiere(t);
                return true;
            }
            if (r === "ok" || r === "playpause") {
                if (s.zustand === "spult") { warSpielend = true; zielAnwenden(); }
                else if (s.zustand === "spielt") pause(); else weiter();
                return true;
            }
            if (r === "play") { if (s.zustand === "spult") { warSpielend = true; zielAnwenden(); } else weiter(); return true; }
            if (r === "pause") { if (s.zustand === "spult") { warSpielend = false; zielAnwenden(); } else pause(); return true; }
            return false;
        }
        function aktuellesBasis(t) { return s.zustand === "spult" && s.ziel !== null && s.ziel !== undefined && !spuler.aktiv() ? s.ziel : s.position; }

        function beenden(grund) {
            if (aus) return;
            aus = true;
            aufraeumen();
            try { backend.schliesse(); } catch (e) { /* bereits geschlossen */ }
            var pos = rueckfall ? rueckPos : s.position;     // misslungener Fortsetzungssprung ohne Fortschritt: alte Stelle bleibt
            var echt = gespielt && grund !== "fehler" && !rueckfall;
            setze({ zustand: "beendet" });
            if (o.beendet) o.beendet(grund === "ende" ? s.dauer : pos, s.dauer, grund, echt);
        }
        /** TV-Aus / App verdeckt: sofort beenden, später NICHT automatisch fortsetzen. */
        function sichtbarkeit(sichtbar) { if (!sichtbar) beenden("tv-aus"); }

        return { starten: starten, taste: taste, tick: aktualisiere, sichtbarkeit: sichtbarkeit, beenden: beenden, status: function () { return Object.assign({}, s); } };
    }
    var api = { steuerung: steuerung, SPRUNG_FRIST: SPRUNG_FRIST, NOTBREMSE: NOTBREMSE, FESTLEGEN: FESTLEGEN };

    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.steuerung = api; }
    if (knoten) module.exports = api;
}());
