/* FilmArchiv TV – Spulen wie der Samsung-Player: Antippen = kleiner Schritt (2 s), Halten = schrittweise schneller. Rein, ohne DOM. */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;

    var SCHRITT = 2;            // Sekunden pro Antippen (Vorgabe: 1–3 s)
    var VERZOEGERUNG = 400;     // ms, ab dann gilt die Taste als gehalten
    // Stufen beim Halten: ab gehaltenMs gilt tempo (Sekunden Film pro Sekunde Halten).
    // P-012: schneller – nach 2 s Halten ca. 66 s, nach 4 s ca. 7,9 min, nach 6 s ca. 25 min Film.
    var STUFEN = [{ ab: 400, tempo: 20, name: "×20" }, { ab: 1200, tempo: 60, name: "×60" }, { ab: 2500, tempo: 250, name: "×250" },
                  { ab: 4000, tempo: 520, name: "×520" }, { ab: 6000, tempo: 900, name: "×900" }];

    /** Strecke in Sekunden nach gehaltenMs Halten (einschließlich des ersten kleinen Schritts). Stetig und monoton. */
    function strecke(gehaltenMs) {
        var s = SCHRITT, t = Math.max(0, gehaltenMs);
        for (var i = 0; i < STUFEN.length; i++) {
            var von = STUFEN[i].ab, bis = i + 1 < STUFEN.length ? STUFEN[i + 1].ab : Infinity;
            if (t > von) s += (Math.min(t, bis) - von) / 1000 * STUFEN[i].tempo;
        }
        return s;
    }
    function stufe(gehaltenMs) {
        var n = null;
        STUFEN.forEach(function (x) { if (gehaltenMs >= x.ab) n = x.name; });
        return n;
    }
    function begrenze(ziel, dauer) { return Math.max(0, Math.min(dauer > 1 ? dauer - 1 : 0, ziel)); }

    /**
     * spuler(): verwaltet ein Spulziel. druecken(richtung, position, dauer, jetzt) bei jedem keydown (auch Wiederholung),
     * loslassen(jetzt) bei keyup. ziel(jetzt) liefert die angezeigte Zielposition. Antippen mehrfach hintereinander summiert sich.
     */
    function spuler() {
        var z = null; // { basis, richtung, seit, dauer, gehalten }
        return {
            aktiv: function () { return !!z; },
            druecken: function (richtung, position, dauer, jetzt) {
                if (z && z.gedrueckt && z.richtung === richtung) return this.ziel(jetzt); // Tastenwiederholung
                var basis = z ? this.ziel(jetzt) : position;
                z = { basis: basis, richtung: richtung, seit: jetzt, dauer: dauer, gedrueckt: true };
                return this.ziel(jetzt);
            },
            loslassen: function (jetzt) {
                if (!z || !z.gedrueckt) return z ? z.basis : null;
                z.basis = this.ziel(jetzt); z.gedrueckt = false;
                return z.basis;
            },
            ziel: function (jetzt) {
                if (!z) return null;
                if (!z.gedrueckt) return z.basis;
                return begrenze(z.basis + z.richtung * strecke(jetzt - z.seit), z.dauer);
            },
            stufe: function (jetzt) { return z && z.gedrueckt ? stufe(jetzt - z.seit) : null; },
            richtung: function () { return z ? z.richtung : 0; },
            beenden: function () { var e = z ? (z.gedrueckt ? null : z.basis) : null; z = null; return e; }
        };
    }
    var api = { strecke: strecke, stufe: stufe, spuler: spuler, begrenze: begrenze, SCHRITT: SCHRITT, VERZOEGERUNG: VERZOEGERUNG, STUFEN: STUFEN };

    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.spulen = api; }
    if (knoten) module.exports = api;
}());
