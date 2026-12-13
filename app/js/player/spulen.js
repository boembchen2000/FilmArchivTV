/* FilmArchiv TV – Spulen wie der Samsung-Player: Antippen = kleiner Schritt (2 s), Halten = stufenlos schneller (Potenzkurve). Rein, ohne DOM. */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;

    var SCHRITT = 2;            // Sekunden pro Antippen (Vorgabe: 1–3 s)
    var VERZOEGERUNG = 400;     // ms, ab dann gilt die Taste als gehalten
    // P-013: stufenlose Beschleunigung statt harter Stufen. Bis VERZOEGERUNG (0,4 s) nur der kleine Schritt (Antippen = 2 s),
    // danach Strecke s(t) = SCHRITT + A * (t - 0,4)^P (t in Sekunden ab Tastendruck), Tempo v(t) = A * P * (t - 0,4)^(P-1).
    // P und A so gewählt, dass s(2 s) = 70 s und s(6 s) = 1500 s (25 min); s(4 s) ≈ 505 s (8,4 min). Tempo beginnt bei 0 und steigt stetig.
    var KURVE_P = Math.log(1498 / 68) / Math.log(5.6 / 1.6);
    var KURVE_A = 68 / Math.pow(1.6, KURVE_P);

    /** Reine Kurve ohne den ersten kleinen Schritt: Sekunden Film nach t Sekunden. */
    function kurve(t) { var u = t - VERZOEGERUNG / 1000; return u > 0 ? KURVE_A * Math.pow(u, KURVE_P) : 0; }
    /** Tempo der Kurve (Sekunden Film pro Sekunde) nach t Sekunden. */
    function tempoKurve(t) { var u = t - VERZOEGERUNG / 1000; return u > 0 ? KURVE_A * KURVE_P * Math.pow(u, KURVE_P - 1) : 0; }
    /** Zeitpunkt (s), an dem die Kurve das Tempo v erreicht. */
    function zeitFuerTempo(v) { return VERZOEGERUNG / 1000 + Math.pow(v / (KURVE_A * KURVE_P), 1 / (KURVE_P - 1)); }

    /** Strecke in Sekunden nach gehaltenMs Halten (einschließlich des ersten kleinen Schritts). Stetig, glatt und monoton. */
    function strecke(gehaltenMs) { return SCHRITT + kurve(Math.max(0, gehaltenMs) / 1000); }
    /** Aktuelles Tempo (Sekunden Film pro Sekunde) nach gehaltenMs Halten. */
    function tempo(gehaltenMs) { return tempoKurve(Math.max(0, gehaltenMs) / 1000); }
    /** Anzeige des Tempos, z. B. "×27"; vor VERZOEGERUNG (Antippen) null. */
    function stufe(gehaltenMs) {
        if (gehaltenMs < VERZOEGERUNG) return null;
        return "×" + Math.max(1, Math.round(tempo(gehaltenMs)));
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
    var api = { strecke: strecke, stufe: stufe, tempo: tempo, kurve: kurve, tempoKurve: tempoKurve, zeitFuerTempo: zeitFuerTempo, KURVE_P: KURVE_P, KURVE_A: KURVE_A, spuler: spuler, begrenze: begrenze, SCHRITT: SCHRITT, VERZOEGERUNG: VERZOEGERUNG };

    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.spulen = api; }
    if (knoten) module.exports = api;
}());
