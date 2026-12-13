/* FilmArchiv TV – Player-Steuerung (Zustände, Spulen, Pause, Ende, TV-Aus). Rein, ohne DOM; das Wiedergabe-Backend wird übergeben. */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;
    var sp = knoten ? require("./spulen.js") : window.FATV.spulen;

    /**
     * steuerung(backend, optionen) – backend: { oeffne(uri, rechteck, rueckrufe), spiele(), pause(), springe(sek, ok, fehler), schliesse() }
     * rueckrufe: { bereit(dauerSek), zeit(sek), ende(), fehler(text), puffert(bool) }
     * optionen: { jetzt(), melden(status), beendet(position, dauer, grund), uhr: { setTimeout, clearTimeout } }
     * Kein Autostart: abgespielt wird nur nach starten(), das die Oberfläche erst nach OK aufruft.
     */
    function steuerung(backend, optionen) {
        var o = optionen || {};
        var jetzt = o.jetzt || Date.now;
        var uhr = o.uhr || { setTimeout: function (f, ms) { return setTimeout(f, ms); }, clearTimeout: function (id) { clearTimeout(id); } }; // nicht als Methode binden (Illegal invocation im Browser)
        var spuler = sp.spuler();
        var SUCHLAUF = [8, 20, 60, 180];          // Sekunden Film je Sekunde bei Vorlauf/Rücklauf-Taste (Stufe 1–4)
        var s = { zustand: "leer", position: 0, dauer: 0, ziel: null, stufe: null, puffert: false, fehler: null, hinweis: null };
        var warSpielend = false, festlegen = null, suchlauf = null, letzteTaste = 0, sucht = false, laedtFrist = null, aus = false;

        function melde() { if (o.melden) o.melden(Object.assign({}, s)); }
        function setze(x) { Object.assign(s, x); melde(); }
        function fehler(text) {
            if (aus) return;
            uhr.clearTimeout(laedtFrist);
            try { backend.schliesse(); } catch (e) { /* schon zu */ }
            setze({ zustand: "fehler", fehler: text, ziel: null, stufe: null });
        }

        function starten(uri, position, rechteck, pruefung) {
            if (pruefung && !pruefung.abspielbar) { setze({ zustand: "fehler", fehler: pruefung.fehlertext }); return; }
            setze({ zustand: "laedt", position: position || 0, hinweis: pruefung && pruefung.hinweis || null });
            laedtFrist = uhr.setTimeout(function () { fehler(pruefung ? pruefung.fehlertext : "Zeitüberschreitung beim Öffnen."); }, 20000);
            try {
                backend.oeffne(uri, rechteck, {
                    bereit: function (dauer) {
                        if (aus) return;
                        s.dauer = dauer > 0 ? dauer : 0;
                        var los = function () { if (aus) return; uhr.clearTimeout(laedtFrist); try { backend.spiele(); setze({ zustand: "spielt" }); } catch (e) { fehler(pruefung ? pruefung.fehlertext : String(e)); } };
                        if (position > 1 && (!s.dauer || position < s.dauer - 2)) backend.springe(position, los, los); else { s.position = 0; los(); }
                    },
                    zeit: function (sek) { if (!aus && !sucht && sek >= 0) { s.position = sek; melde(); } },
                    ende: function () { beenden("ende"); },
                    fehler: function () { fehler(pruefung ? pruefung.fehlertext : "Wiedergabefehler."); },
                    puffert: function (b) { if (!aus) setze({ puffert: !!b }); }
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
        function zielAnwenden() {
            uhr.clearTimeout(festlegen); festlegen = null;
            var ziel = suchlauf ? zielSuchlauf(jetzt()) : spuler.beenden();
            suchlauf = null; spuler.beenden();
            if (ziel === null || ziel === undefined) ziel = s.position;
            sucht = true;
            setze({ ziel: ziel, stufe: null });
            var fertig = function () {
                sucht = false;
                if (aus) return;
                s.position = ziel;
                if (warSpielend) { backend.spiele(); setze({ zustand: "spielt", ziel: null }); } else setze({ zustand: "pausiert", ziel: null });
            };
            backend.springe(ziel, fertig, fertig);
        }
        function zielSuchlauf(t) {
            return sp.begrenze(suchlauf.basis + suchlauf.richtung * (t - suchlauf.seit) / 1000 * SUCHLAUF[suchlauf.stufe], s.dauer);
        }
        function aktualisiere(t) {
            if (s.zustand !== "spult") return;
            if (suchlauf) { setze({ ziel: zielSuchlauf(t), stufe: (suchlauf.richtung > 0 ? "▸▸ ×" : "◂◂ ×") + SUCHLAUF[suchlauf.stufe] }); return; }
            // Rückfall, falls das Gerät kein keyup schickt: nach 700 ms ohne Wiederholung gilt die Taste als losgelassen
            if (spuler.stufe(t) !== null || spuler.aktiv()) {
                if (letzteTaste && t - letzteTaste > 700 && spuler.ziel(t) !== null) loslassen(letzteTaste);
                var st = spuler.stufe(t);
                setze({ ziel: spuler.ziel(t), stufe: st ? (spuler.richtung() > 0 ? "▸▸ " : "◂◂ ") + st : null });
            }
        }
        function loslassen(t) {
            if (s.zustand !== "spult" || suchlauf) return;
            spuler.loslassen(t); letzteTaste = 0;
            setze({ ziel: spuler.ziel(t), stufe: null });
            uhr.clearTimeout(festlegen);
            festlegen = uhr.setTimeout(zielAnwenden, 900); // weitere Antipper summieren sich
        }

        function taste(r, art) {
            var t = jetzt();
            if (s.zustand === "fehler") { if (art !== "up" && (r === "ok" || r === "zurueck" || r === "stopp")) beenden("fehler"); return true; }
            if (r === "zurueck" || r === "stopp") { if (art !== "up") beenden("stopp"); return true; }
            if (s.zustand === "laedt" || s.zustand === "leer" || sucht) return true;
            if (r === "links" || r === "rechts") {
                var richtung = r === "rechts" ? 1 : -1;
                if (art === "up") { loslassen(t); return true; }
                if (suchlauf) { suchlauf = null; }
                spulenBeginnen();
                uhr.clearTimeout(festlegen);
                spuler.druecken(richtung, s.position, s.dauer, t);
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
                else { var b = spuler.aktiv() ? spuler.ziel(t) : (s.ziel !== null ? s.ziel : s.position); spuler.beenden(); suchlauf = { basis: b, richtung: ri, seit: t, stufe: 0 }; }
                aktualisiere(t);
                return true;
            }
            if (r === "ok" || r === "playpause") {
                if (s.zustand === "spult") { warSpielend = warSpielend || r === "playpause" || r === "ok"; zielAnwenden(); }
                else if (s.zustand === "spielt") pause(); else weiter();
                return true;
            }
            if (r === "play") { if (s.zustand === "spult") { warSpielend = true; zielAnwenden(); } else weiter(); return true; }
            if (r === "pause") { if (s.zustand === "spult") { warSpielend = false; zielAnwenden(); } else pause(); return true; }
            return false;
        }

        function beenden(grund) {
            if (aus) return;
            aus = true;
            uhr.clearTimeout(festlegen); uhr.clearTimeout(laedtFrist);
            try { backend.schliesse(); } catch (e) { /* bereits geschlossen */ }
            var pos = s.position;
            setze({ zustand: "beendet" });
            if (o.beendet) o.beendet(grund === "ende" ? s.dauer : pos, s.dauer, grund);
        }
        /** TV-Aus / App verdeckt: sofort beenden, später NICHT automatisch fortsetzen. */
        function sichtbarkeit(sichtbar) { if (!sichtbar) beenden("tv-aus"); }

        return { starten: starten, taste: taste, tick: aktualisiere, sichtbarkeit: sichtbarkeit, beenden: beenden, status: function () { return Object.assign({}, s); } };
    }
    var api = { steuerung: steuerung };

    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.steuerung = api; }
    if (knoten) module.exports = api;
}());
