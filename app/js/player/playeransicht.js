/* FilmArchiv TV – Player-Oberfläche: Bildfläche (Letterbox), Fortschrittsbalken mit wanderndem Positionspunkt, Zeitanzeige, Meldungen. */
(function () {
    "use strict";
    var F = window.FATV, fm = F.format;

    function dateiVon(e) { return e.art === "film" ? e.film : e.datei; }
    function titelVon(e) {
        if (e.art === "film") return { ober: "Film", titel: e.film.titel };
        var d = e.datei, nr = e.folge ? "S" + e.staffel.staffel + " · F" + e.folge.folge : "";
        return { ober: fm.serienName(e.serie.name) + (nr ? " · " + nr : ""), titel: d.titel || (e.folge ? "Folge " + e.folge.folge : d.pfad.split("/").pop().replace(/\.mp4$/i, "")) };
    }

    /**
     * zeitPlatz(anteil, balkenBreite, textBreite) – linke Kante (px, relativ zum Balken) der aktuellen Zeit: rechts neben dem Abspielkopf;
     * passt sie dort nicht mehr in den Balken, links neben den Kopf. Rein, ohne DOM.
     */
    var KOPF_ABSTAND = 26;   // halber Punkt (14 px) + Ring (6 px) + Luft (6 px)
    function zeitPlatz(anteil, balkenBreite, textBreite) {
        var b = balkenBreite > 0 ? balkenBreite : 1728, w = textBreite > 0 ? textBreite : 140;
        var kopf = Math.max(0, Math.min(1, anteil || 0)) * b;
        if (kopf + KOPF_ABSTAND + w <= b) return { left: Math.round(kopf + KOPF_ABSTAND), seite: "rechts" };
        return { left: Math.round(Math.max(0, kopf - KOPF_ABSTAND - w)), seite: "links" };
    }

    /** oeffne(app, bildschirm, eintrag, position, quelle) – quelle: { backend(), uri(eintrag) -> Promise<uri> }. Gibt { taste(r, art), schliessen() } zurück. */
    function oeffne(app, bildschirm, eintrag, position, quelle) {
        var d = dateiVon(eintrag), t = titelVon(eintrag);
        var r = F.letterbox.rechteck(d.video && d.video.seitenverhaeltnis, 1920, 1080);
        var pruefung = F.formate.pruefe(d);
        var el = document.createElement("div");
        el.className = "player";
        el.innerHTML = '<div class="bildflaeche" style="left:' + r.x + "px;top:" + r.y + "px;width:" + r.b + "px;height:" + r.h + 'px"></div>' +
            '<div class="p-oben"><div class="eyebrow">' + fm.html(t.ober) + '</div><div class="p-titel">' + fm.html(t.titel) + '</div>' +
            '<div class="p-tags">' + (d.video ? '<span class="tag">' + fm.html(fm.format(d.video)) + '</span><span class="tag">' + fm.html(fm.qualitaet(d.video)) + "</span>" : "") +
            (r.art === "letterbox" ? '<span class="tag">Letterbox</span>' : r.art === "pillarbox" ? '<span class="tag">Seitenbalken</span>' : "") + "</div></div>" +
            '<div class="p-mitte"></div><div class="p-hinweis"></div>' +
            '<div class="p-unten"><div class="p-balken"><i class="p-fuell"></i><i class="p-ziel"></i><b class="p-punkt"></b><span class="p-pos">0:00</span></div>' +
            '<div class="p-zeiten"><span class="p-dauer"></span></div>' +
            '<div class="keys"><span><span class="key">OK</span>Pause / Weiter</span><span><span class="key">◀ ▶</span>Spulen (halten = schneller)</span><span><span class="key">↩</span>Beenden</span></div></div>' +
            '<div class="p-fehler"></div>';
        bildschirm.appendChild(el);
        document.documentElement.classList.add("player-aktiv");
        var q = function (s) { return el.querySelector(s); };
        var ausblenden = null, uhr = null, offen = true;

        function zeigeLeiste(dauerhaft) {
            el.classList.remove("ruhig");
            clearTimeout(ausblenden);
            if (!dauerhaft) ausblenden = setTimeout(function () { if (st.status().zustand === "spielt") el.classList.add("ruhig"); }, 5000);
        }
        var letzterZustand = "";
        function zeichne(s) {
            if (!offen) return;
            if (s.zustand === "spielt" && letzterZustand !== "spielt") zeigeLeiste(false); // Leiste blendet sich nach dem Start/Weiterspielen selbst aus
            letzterZustand = s.zustand;
            var dauer = s.dauer || d.dauer || 0;
            var anzeige = s.ziel !== null && s.ziel !== undefined ? s.ziel : s.position;
            var anteil = dauer ? Math.max(0, Math.min(1, anzeige / dauer)) : 0, gespielt = dauer ? Math.max(0, Math.min(1, s.position / dauer)) : 0;
            q(".p-fuell").style.width = (gespielt * 100) + "%";
            var spult = s.zustand === "spult";
            q(".p-ziel").style.left = (Math.min(anteil, gespielt) * 100) + "%";
            q(".p-ziel").style.width = (spult ? Math.abs(anteil - gespielt) * 100 : 0) + "%";
            q(".p-punkt").style.left = (anteil * 100) + "%";
            var pos = q(".p-pos"), balken = q(".p-balken");
            pos.textContent = fm.zeit(anzeige);
            var platz = zeitPlatz(anteil, balken.offsetWidth, pos.offsetWidth || (pos.textContent.length * 18 + 24));   // wandert mit dem Kopf (auch mit dem Spulziel)
            pos.style.left = platz.left + "px";
            pos.className = "p-pos " + platz.seite;
            q(".p-dauer").textContent = dauer ? fm.zeit(dauer) : "";
            q(".p-mitte").innerHTML = s.zustand === "pausiert" ? '<div class="p-symbol">❚❚</div>' : s.zustand === "laedt" || s.puffert ? '<div class="p-laedt"></div>' : "";
            q(".p-hinweis").textContent = s.hinweis || "";
            q(".p-hinweis").style.display = s.hinweis && s.zustand !== "fehler" ? "block" : "none";
            if (s.zustand === "fehler") {
                q(".p-fehler").innerHTML = '<div class="dialog"><h2>Kann nicht abgespielt werden</h2><p>' + fm.html(s.fehler || "") + '</p><p class="p-datei">' + fm.html(d.pfad) +
                    '</p><div class="btns"><div class="btn f">Zurück</div></div></div>';
                el.classList.add("hat-fehler");
            }
            if (s.zustand !== "spielt") zeigeLeiste(true);
        }
        var st = F.steuerung.steuerung(quelle.backend(), {
            melden: zeichne,
            beendet: function (pos, dauer, grund, gestartet) { schliessen(); app.playerBeendet(eintrag, pos, dauer, grund, gestartet); }
        });
        function sichtbar() { st.sichtbarkeit(!document.hidden); }
        document.addEventListener("visibilitychange", sichtbar);
        var letzterStand = Date.now();
        // P-013: beim Spulen einmal pro Bild (requestAnimationFrame, ca. 60 Hz) neu zeichnen, sonst alle 100 ms – flüssige Bewegung des Ziels.
        var raf = typeof window.requestAnimationFrame === "function" ? function (f) { return window.requestAnimationFrame(f); } : null;
        var takt = function () {
            if (!offen) return;
            st.tick(Date.now());
            var s = st.status();
            if (s.zustand === "spielt" && Date.now() - letzterStand > 30000 && app.playerZwischenstand) { letzterStand = Date.now(); app.playerZwischenstand(eintrag, s.position, s.dauer); }
            if (raf && s.zustand === "spult") raf(takt); else uhr = setTimeout(takt, s.zustand === "spult" ? 16 : 100);
        };
        uhr = setTimeout(takt, 100);
        function schliessen() {
            if (!offen) return; offen = false;
            clearTimeout(uhr); clearTimeout(ausblenden);   // ein laufendes requestAnimationFrame endet über offen = false
            document.removeEventListener("visibilitychange", sichtbar);
            document.documentElement.classList.remove("player-aktiv");
            if (el.parentNode) el.parentNode.removeChild(el);
        }
        zeigeLeiste(true);
        zeichne(st.status());
        if (!pruefung.abspielbar) st.starten(null, position, r, pruefung);
        else Promise.resolve().then(function () { return quelle.uri(eintrag); }).then(function (uri) { if (offen) st.starten(uri, position || 0, r, pruefung); },
            function (f) { if (offen) st.starten(null, 0, r, { abspielbar: false, fehlertext: String(f && f.message || f) }); });
        return {
            taste: function (richtung, art) { if (art !== "up") zeigeLeiste(false); return st.taste(richtung, art); },
            steuerung: st,
            schliessen: function () { st.beenden("stopp"); }
        };
    }

    window.FATV.playeransicht = { oeffne: oeffne, dateiVon: dateiVon, zeitPlatz: zeitPlatz, KOPF_ABSTAND: KOPF_ABSTAND };
}());
