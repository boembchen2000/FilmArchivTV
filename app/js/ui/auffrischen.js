/* FilmArchiv TV – Auffrischen der Ansicht ohne Neuaufbau (rein, nur Zeichenketten, kein DOM).
 * plane(alt, neu) vergleicht das zuletzt gezeichnete mit dem neuen Ansicht-HTML; Kacheln sind die Elemente mit data-f (Poster/Tile).
 *   art "gleich" – identisch, nichts zu tun
 *   art "teile"  – Aufbau gleich, nur Kachel-Inhalte oder das Titelbild der Startseite sind anders:
 *                  teile: { key, art: "bild", src } (nur die Bildquelle) oder { key, art: "innen", html } (Inhalt der Kachel ersetzen); hero: neue Quelle oder null
 *   art "neu"    – Aufbau anders (Titel hinzugekommen/entfallen, Texte oder Kachelrahmen geändert): vollständiger Neuaufbau nötig */
(function () {
    "use strict";
    var KOPF = /<div class="(?:poster|tile)"[^>]*? data-f="(\d+-\d+)"[^>]*>/g;
    var DIV = /<div\b|<\/div>/g;
    var BILD_WERT = / data-src="[^"]*"/g;
    var BILD_ERSTES = /<img [^>]*?data-src="([^"]*)"/;
    var HERO = /(<img class="hero-bild" data-src=")([^"]*)(")/;

    function entschaerfe(t) { return t.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"); }

    /** Zerlegt das HTML in das Gerüst (Kacheln durch Marken ersetzt) und die Kacheln; null bei unklarem Aufbau. */
    function zerlege(html) {
        var rest = "", pos = 0, kacheln = {}, keys = [], m, t, tiefe, ende, innenStart, key;
        KOPF.lastIndex = 0;
        while ((m = KOPF.exec(html))) {
            innenStart = m.index + m[0].length; tiefe = 1; ende = -1; key = m[1];
            DIV.lastIndex = innenStart;
            while (tiefe > 0 && (t = DIV.exec(html))) { tiefe += t[0] === "</div>" ? -1 : 1; if (tiefe === 0) ende = t.index; }
            if (ende < 0 || Object.prototype.hasOwnProperty.call(kacheln, key)) return null;
            kacheln[key] = { kopf: m[0], innen: html.slice(innenStart, ende) };
            keys.push(key);
            rest += html.slice(pos, m.index) + "\u0001" + key + "\u0001";
            pos = ende + 6;
            KOPF.lastIndex = pos;
        }
        return { rest: rest + html.slice(pos), kacheln: kacheln, keys: keys };
    }

    function plane(alt, neu) {
        if (alt === neu) return { art: "gleich", teile: [], hero: null };
        var a = zerlege(alt), n = zerlege(neu);
        if (!a || !n) return { art: "neu" };
        var ha = a.rest.match(HERO), hn = n.rest.match(HERO);
        if (a.rest.replace(HERO, "$1$3") !== n.rest.replace(HERO, "$1$3")) return { art: "neu" };
        var teile = [], hero = ha && hn && ha[2] !== hn[2] ? entschaerfe(hn[2]) : null;
        for (var i = 0; i < a.keys.length; i++) {
            var k = a.keys[i], x = a.kacheln[k], y = n.kacheln[k];
            if (!y || x.kopf !== y.kopf) return { art: "neu" };
            if (x.innen === y.innen) continue;
            if (x.innen.replace(BILD_WERT, "") === y.innen.replace(BILD_WERT, "")) {
                var s = y.innen.match(BILD_ERSTES);
                if (!s) return { art: "neu" };
                teile.push({ key: k, art: "bild", src: entschaerfe(s[1]) });
            } else teile.push({ key: k, art: "innen", html: y.innen });
        }
        return { art: teile.length || hero ? "teile" : "gleich", teile: teile, hero: hero };
    }

    var api = { plane: plane, zerlege: zerlege };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.auffrischen = api; }
    if (typeof module !== "undefined" && module.exports) module.exports = api;
}());
