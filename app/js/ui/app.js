/* FilmArchiv TV – Oberflächen-Steuerung: Ansichtenstapel, Fernbedienung, Fokus, Bilder, Meldungen. */
(function () {
    "use strict";
    var F = window.FATV, fm = F.format;
    var NAV = [["Start", "start"], ["Filme", "filme"], ["Serien", "serien"], ["Suche", "suche"], ["Meine Liste", "liste"], ["Einstellungen", "einstellungen"]];
    var TS = F.tmdbsuche || null;     // P-016: stille TMDb-Coversuche (kern/tmdbsuche.js); fehlt sie, gibt es weder Schalter noch Symbol
    /** P-016: kleines, nicht fokussierbares Suchsymbol links neben der Plattenanzeige (nur sichtbar, solange eine Suche läuft). */
    var TMDB_SYMBOL = '<span class="tmdb-suche" id="tmdbsuche" aria-hidden="true"></span>';
    var AP = F.autoplay || null;     // P-015: Autoplay-Logik (ui/autoplay.js); fehlt sie, bleibt es beim bisherigen Verhalten
    /** P-015: Zahnrad rechts neben „Meine Liste“ (eigene Zeichnung, Farbe = Schriftfarbe, damit der Fokus #141414 auf Bernstein zeigt). */
    var ZAHNRAD = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><g fill="currentColor">' +
        [0, 45, 90, 135, 180, 225, 270, 315].map(function (w) { return '<rect x="10" y="1" width="4" height="5" rx="1" transform="rotate(' + w + ' 12 12)"/>'; }).join("") +
        '<path fill-rule="evenodd" d="M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15zm0 4.3a3.2 3.2 0 1 1 0 6.4a3.2 3.2 0 1 1 0-6.4z"/></g></svg>';

    function oberflaeche(wurzel, modell, optionen) {
        optionen = optionen || {};
        var app = { modell: modell }, stapel = [], ansicht = null, fz = null, dialog = null, beobachter = null, meldungUhr = null,
            ansichtHtml = "", ausstehend = null, ruheUhr = null, letzteTaste = 0, einst = null, weiter = null;

        function uhrzeit() { var d = new Date(); return (d.getHours() < 10 ? "0" : "") + d.getHours() + ":" + (d.getMinutes() < 10 ? "0" : "") + d.getMinutes(); }
        function kopf(navAktiv) {
            var p = app.modell.platten;
            return '<div class="top"><div class="logo">FilmArchiv <b>TV</b></div><div class="nav">' + NAV.map(function (n, i) {
                if (n[1] === "einstellungen") return '<span data-nav="' + i + '" class="zahnrad" title="Einstellungen">' + ZAHNRAD + "</span>";
                return '<span data-nav="' + i + '" class="' + (i === navAktiv ? "on" : "") + '">' + n[0] + "</span>";
            }).join("") + '</div><div class="status">' + (app.tmdbSucht ? TMDB_SYMBOL : "") + '<span class="' + (p.filme ? "" : "platte-aus") + '"><i class="dot"></i>Filme</span><span class="' + (p.serien ? "" : "platte-aus") +
                '"><i class="dot"></i>Serien</span><span class="clock" id="uhr">' + uhrzeit() + "</span></div></div>" + '<div class="status-einlesen" id="einlesestatus"></div>';
        }

        /** Setzt die Bildquelle; lädt das Bild nicht, wird optionen.bildErsatz(src) (Bytes lesen -> Blob-URL) einmal versucht. */
        function setzeBild(img) {
            var src = img.getAttribute("data-src");
            img.removeAttribute("data-src");
            if (optionen.bildErsatz) img.onerror = function () {
                img.onerror = null;
                try { Promise.resolve(optionen.bildErsatz(src)).then(function (u) { if (u) img.src = u; }, function () { /* kein Ersatz */ }); } catch (e) { /* kein Ersatz */ }
            };
            img.src = src;
        }
        app.bilderLaden = function (bereich) {
            var bilder = (bereich || wurzel).querySelectorAll("img[data-src]");
            for (var i = 0; i < bilder.length; i++) {
                if (beobachter) beobachter.observe(bilder[i]);
                else setzeBild(bilder[i]);
            }
        };

        /** Fokusfarben zusätzlich als Inline-Stil (stärker als jede Regel, im selben Schritt wie die Klasse): Bernstein/dunkel bzw. weiß/dunkel. */
        function faerbe(el, bg, fg) {
            var s = el && el.style; if (!s || !s.setProperty) return;
            if (bg) { s.setProperty("background-color", bg, "important"); s.setProperty("color", fg, "important"); s.setProperty("-webkit-text-fill-color", fg, "important"); }
            else { s.removeProperty("background-color"); s.removeProperty("color"); s.removeProperty("-webkit-text-fill-color"); }
        }
        function fokusFarbe(el, an) {
            if (!an) return faerbe(el, null);
            var k = el.classList;
            if (k.contains("fn")) faerbe(el, "#f2b33d", "#141414");
            else if (k.contains("chip")) faerbe(el, "#f2b33d", "#141414");   // Genre-Knopf: Bernstein mit dunklem Text wie die Navigation
            else if (k.contains("btn") || k.contains("staffel-knopf") || k.contains("taste")) faerbe(el, "#ffffff", "#0b0b0e");
        }
        /** behalten = Neuaufbau beim Auffrischen: die Verschiebung der Kachelreihen bleibt erhalten. */
        function zeichne(behalten) {
            if (ausstehend && stapel.length === 1) { ausstehend.verlauf = app.modell.verlauf; app.modell = ausstehend; ausstehend = null; }
            var e = stapel[stapel.length - 1];
            var altVersatz = behalten && ansicht ? ansicht.versatz : null;
            ansicht = F.ansichten[e.name](app, e.param || {});
            ansichtHtml = ansicht.html;
            wurzel.innerHTML = '<div class="screen"><div class="ansicht">' + ansicht.html + "</div>" + kopf(ansicht.nav) + "</div>";
            if (statusText) { var es = document.getElementById("einlesestatus"); if (es) es.textContent = statusText; }
            if (altVersatz) {
                ansicht.versatz = altVersatz;
                Object.keys(altVersatz).forEach(function (z) { var r = wurzel.querySelector('[data-reihe="' + z + '"]'); if (r) r.style.transform = "translateX(" + (-altVersatz[z]) + "px)"; });
            }
            if (beobachter) beobachter.disconnect();
            beobachter = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(function (eintraege) {
                eintraege.forEach(function (x) { if (x.isIntersecting) { x.target.src = x.target.getAttribute("data-src"); x.target.removeAttribute("data-src"); beobachter.unobserve(x.target); } });
            }, { root: null, rootMargin: "600px 900px" }) : null;
            app.bilderLaden();
            var l = ansicht.laengen();
            if (e.fokus && ansicht.modus !== "eigen" && e.fokus.z >= 0 && !(l[e.fokus.z] > e.fokus.s)) e.fokus = null;   // Ansicht hat sich geändert: Fokus neu setzen
            if (!e.fokus) {
                fz = F.fokus.neu(NAV.length, ansicht.nav);
                var st = ansicht.start || { z: 0, s: 0 };
                if (l.length && l[st.z]) { fz.z = st.z; fz.s = Math.min(st.s, l[st.z] - 1); } else if (!l.length || !l[0]) fz.z = -1;
                e.fokus = fz;
            } else fz = e.fokus;
            zeigeFokus();
        }

        function zeigeFokus() {
            var alt = wurzel.querySelectorAll(".f,.fn");
            for (var i = 0; i < alt.length; i++) { fokusFarbe(alt[i], false); alt[i].classList.remove("f", "fn"); }
            if (fz.z === -1) { var n = wurzel.querySelector('[data-nav="' + fz.nav + '"]'); if (n) { n.classList.add("fn"); fokusFarbe(n, true); } if (ansicht.fokusAus) ansicht.fokusAus(); }
            else if (ansicht.modus === "eigen") { if (ansicht.fokusAnzeigen) ansicht.fokusAnzeigen(); }
            else {
                var el = wurzel.querySelector('[data-f="' + fz.z + "-" + fz.s + '"]');
                if (el) { el.classList.add("f"); fokusFarbe(el, true); }
                if (ansicht.nachFokus) ansicht.nachFokus(fz.z, fz.s);
            }
            if (fz.z === -1 && ansicht.modus === "eigen" && ansicht.fokusAnzeigen) { /* Liste ohne Fokus lassen */ }
        }

        app.oeffne = function (name, param) {
            stapel.push({ name: name, param: param });
            zeichne();
        };
        app.wurzelAnsicht = function (name) { stapel = [{ name: name }]; zeichne(); };
        app.zurueck = function () {
            if (stapel.length > 1) { stapel.pop(); zeichne(); return; }
            if (stapel[0].name !== "start") { app.wurzelAnsicht("start"); return; }
            zeigeDialog("FilmArchiv TV beenden?", "Die Platten bleiben unverändert. Beim nächsten Start geht es hier weiter.", [
                ["Abbrechen", function () {}], ["Beenden", function () { if (optionen.beenden) optionen.beenden(); }]]);
        };
        app.setzeFokus = function (z, s) { fz.z = z; fz.s = s; zeigeFokus(); };
        var player = null;
        /** Startet die Wiedergabe – nur nach ausdrücklichem OK des Benutzers (kein Autostart). */
        app.abspielen = function (eintrag, position) {
            if (!optionen.playerQuelle) { app.meldung("Wiedergabe ist in dieser Vorschau nicht verfügbar."); return; }
            player = F.playeransicht.oeffne(app, wurzel.querySelector(".screen"), eintrag, position || 0, optionen.playerQuelle);
        };
        /** Position merken und dauerhaft sichern (wgt-private, über optionen.verlaufGeaendert). */
        /** Position merken und dauerhaft sichern (wgt-private, über optionen.verlaufGeaendert); Regeln in modell.merkePosition. */
        function merkePosition(eintrag, position, dauer, bestaetigt) {
            var d = F.playeransicht.dateiVon(eintrag);
            if (!d) return;
            var e = F.modell.merkePosition(app.modell.verlauf, d.schluessel, position, dauer, d.dauer, bestaetigt, Date.now());
            app.modell.verlauf = e.verlauf;
            if (e.geaendert && optionen.verlaufGeaendert) optionen.verlaufGeaendert(app.modell.verlauf);
        }
        /** Während der Wiedergabe regelmäßig sichern (Schutz bei Stromausfall/hartem Ausschalten). */
        app.playerZwischenstand = function (eintrag, position, dauer) { merkePosition(eintrag, position, dauer, false); };
        /** Nach dem Player: Position sichern und Ansicht auffrischen – nie automatisch weiterspielen. */
        app.playerBeendet = function (eintrag, position, dauer, grund, gestartet) {
            player = null;
            merkePosition(eintrag, position, dauer, !!gestartet);
            if (wartendesModell) { var wm = wartendesModell; wartendesModell = null; app.neuesModell(wm, true); } else zeichne();
            if (grund === "tv-aus") app.meldung("Wiedergabe beendet. Mit OK auf „Fortsetzen“ geht es an derselben Stelle weiter.");
            else if (AP && AP.soll(app.einstellungen.autoplay, grund, gestartet, eintrag)) weiterPlanen(AP.naechsteFolge(eintrag));   // P-015, nur bei Schalter an
        };
        /* ---------- P-015: Einstellungen (Zahnrad) und Autoplay ---------- */
        app.einstellungen = AP ? AP.ausEintraegen(optionen.einstellungen) : { autoplay: false };
        if (TS) app.einstellungen.coverSuche = TS.ausEintraegen(optionen.einstellungen).coverSuche;   // P-016, Voreinstellung An
        function einstZeileHtml(id, titel, info, an, fokus) {
            return '<div class="einst-zeile' + (fokus ? " f" : "") + '" id="' + id + '"><div class="einst-text"><div class="einst-titel">' + titel + "</div>" +
                '<div class="einst-info">' + info + "</div></div>" +
                '<div class="schalter' + (an ? " an" : "") + '"><i></i></div><div class="einst-wert">' + (an ? "An" : "Aus") + "</div></div>";
        }
        function einstHtml() {
            var an = app.einstellungen.autoplay === true, z = einst && einst.zeile === 1 ? 1 : 0;
            var html = '<div class="dialog einst"><h2>Einstellungen</h2>' + einstZeileHtml("einst-autoplay", "Autoplay",
                an ? "An: Nach dem Ende einer Folge startet die nächste Folge automatisch." : "Aus: Die nächste Folge wird nur vorgewählt und mit OK gestartet.", an, z === 0);
            if (TS) {      // P-016: zweite Zeile und TMDb-Quellenhinweis
                var cs = app.einstellungen.coverSuche !== false;
                html += einstZeileHtml("einst-coversuche", "Cover automatisch suchen",
                    cs ? "An: Fehlende Titelbilder werden im Hintergrund bei TMDB gesucht und ergänzt." : "Aus: Fehlende Titelbilder werden nicht gesucht.", cs, z === 1) +
                    '<div class="einst-quelle">' + fm.html(TS.QUELLE) + "</div>";
            }
            return html + '<div class="keys"><span><span class="key">OK</span>Umschalten</span><span><span class="key">↩</span>Schließen</span></div></div>';
        }
        function einstZeichnen() {
            var d = document.getElementById("einstellungen"); if (!d) return;
            d.innerHTML = einstHtml();
            faerbe(d.querySelector(einst && einst.zeile === 1 ? "#einst-coversuche" : "#einst-autoplay"), "#f2b33d", "#141414");
        }
        function zeigeEinstellungen() {
            einst = { offen: true, zeile: 0 };
            var d = document.createElement("div"); d.className = "dialog-hg"; d.id = "einstellungen";
            wurzel.querySelector(".screen").appendChild(d);
            einstZeichnen();
        }
        function einstSpeichern() {
            if (!optionen.einstellungenGeaendert || !AP) return;
            var e = AP.alsEintraege(app.einstellungen, Date.now());
            if (TS) e = e.concat(TS.alsEintraege(app.einstellungen, Date.now()));
            optionen.einstellungenGeaendert(e);
        }
        function einstTaste(r) {
            if (TS && (r === "oben" || r === "unten")) {      // P-016: zwei Zeilen
                einst.zeile = r === "oben" ? 0 : 1;
                einstZeichnen();
            } else if (r === "ok") {
                if (TS && einst.zeile === 1) {
                    app.einstellungen.coverSuche = app.einstellungen.coverSuche === false;
                    einstSpeichern();
                    if (optionen.coverSucheGeaendert) optionen.coverSucheGeaendert(app.einstellungen.coverSuche);
                } else {
                    app.einstellungen.autoplay = app.einstellungen.autoplay !== true;
                    einstSpeichern();
                }
                einstZeichnen();
            } else if (r === "zurueck") {
                var d = document.getElementById("einstellungen"); if (d) d.remove();
                einst = null;
                zeigeFokus();                  // Fokus bleibt auf dem Zahnrad
                if (wartendesModell) { var wm = wartendesModell; wartendesModell = null; app.neuesModell(wm, true); }
            }
        }
        /** Hinweis „Nächste Folge: S1 · F3“ mit Countdown; OK startet sofort, Zurück bricht ab, Standby/TV-Aus bricht ab. */
        function weiterPlanen(n) {
            if (!n) return;
            weiter = { ziel: n, rest: AP.VORLAUF_SEK, uhr: null, el: document.createElement("div") };
            weiter.el.className = "weiter-hinweis";
            wurzel.querySelector(".screen").appendChild(weiter.el);
            document.addEventListener("visibilitychange", weiterSicht);
            weiterZeichnen();
            weiter.uhr = setTimeout(weiterTakt, 1000);
        }
        function weiterZeichnen() {
            weiter.el.innerHTML = '<div class="eyebrow">Gleich geht es weiter</div><div class="weiter-titel">' + fm.html(AP.hinweis(weiter.ziel)) + "</div>" +
                '<div class="weiter-zeit">Startet in ' + weiter.rest + " s</div>" +
                '<div class="keys"><span><span class="key">OK</span>Jetzt abspielen</span><span><span class="key">↩</span>Abbrechen</span></div>';
        }
        function weiterTakt() {
            if (!weiter) return;
            weiter.rest--;
            if (weiter.rest <= 0) { weiterStarten(); return; }
            weiterZeichnen();
            weiter.uhr = setTimeout(weiterTakt, 1000);
        }
        function weiterSicht() { if (document.hidden) weiterEnde(true); }
        function weiterEnde(abbruch) {
            if (!weiter) return null;
            var w = weiter; weiter = null;
            clearTimeout(w.uhr);
            document.removeEventListener("visibilitychange", weiterSicht);
            w.el.remove();
            if (abbruch && wartendesModell) { var wm = wartendesModell; wartendesModell = null; app.neuesModell(wm, true); }
            return w.ziel;
        }
        function weiterStarten() {
            var n = weiterEnde(false);
            if (!n) return;
            if (document.hidden) { if (wartendesModell) { var wm = wartendesModell; wartendesModell = null; app.neuesModell(wm, true); } return; }
            app.abspielen(n, AP.startPosition(app.modell.verlauf, n.datei.schluessel));
        }
        app.autoplayHinweis = function () { return weiter ? AP.hinweis(weiter.ziel) : null; };
        /* ---------- P-016: TMDb-Coversuche – Suchsymbol und Rücksicht auf die Wiedergabe ---------- */
        app.tmdbSucht = false;
        /** Wiedergabe oder Hinweis auf die nächste Folge: die Hintergrundsuche wartet (keine Netzlast während des Abspielens). */
        app.beschaeftigt = function () { return !!(player || weiter); };
        /** Symbol ein/aus, ohne Neuaufbau und ohne den Fokus zu berühren (das Symbol ist nicht fokussierbar). */
        app.tmdbSuche = function (an) {
            an = !!an;
            if (an === app.tmdbSucht) return;
            app.tmdbSucht = an;
            var st = wurzel.querySelector(".status"), alt = wurzel.querySelector("#tmdbsuche");
            if (!an) { if (alt && alt.parentNode) alt.parentNode.removeChild(alt); return; }
            if (st && typeof st.insertBefore === "function" && !(alt && alt.parentNode)) {
                var s = document.createElement("span"); s.className = "tmdb-suche"; s.id = "tmdbsuche"; s.setAttribute("aria-hidden", "true");
                st.insertBefore(s, st.firstChild);
            }
        };
        app.meldung = function (text) {
            var alt = wurzel.querySelector(".meldung"); if (alt) alt.remove();
            var d = document.createElement("div"); d.className = "meldung"; d.textContent = text;
            wurzel.querySelector(".screen").appendChild(d);
            clearTimeout(meldungUhr); meldungUhr = setTimeout(function () { if (d.parentNode) d.remove(); }, 3500);
        };
        /* ---------- Meine Liste ---------- */
        app.meineListe = (optionen.liste || []).slice();
        app.inListe = function (schluessel) { return app.meineListe.some(function (e) { return e.schluessel === schluessel; }); };
        /** umschalteListe({ schluessel, art: "film"|"serie", titel }) -> true, wenn danach in der Liste */
        app.umschalteListe = function (e) {
            var drin = app.inListe(e.schluessel);
            if (drin) app.meineListe = app.meineListe.filter(function (x) { return x.schluessel !== e.schluessel; });
            else app.meineListe.unshift({ schluessel: e.schluessel, art: e.art, titel: e.titel, zeit: Date.now() });
            if (optionen.listeGeaendert) optionen.listeGeaendert(app.meineListe);
            app.meldung(drin ? "Aus „Meine Liste“ entfernt." : "Zu „Meine Liste“ hinzugefügt.");
            return !drin;
        };
        app.sucheText = "";
        var statusText = "";      // bleibt über einen Neuaufbau der Ansicht erhalten (die Kopfzeile wird dabei neu erzeugt)
        app.einlesestatus = function (text) { statusText = text || ""; var e = document.getElementById("einlesestatus"); if (e) e.textContent = statusText; };
        var wartendesModell = null, zurueckGeplant = false;
        /** Neues Modell (z. B. nach dem Hintergrund-Einlesen). Während Wiedergabe oder offenem Dialog zurückgestellt – der Player darf nie überzeichnet werden. */
        /* ---------- Auffrischen während des Einlesens ---------- */
        var RUHE_MS = 2500;      // so lange keine Taste, bevor die Ansicht bei geändertem Aufbau neu aufgebaut wird
        function jetzt() { return (optionen.jetzt || Date.now)(); }
        function bildNeu(img, src) { img.setAttribute("data-src", src); if (beobachter) beobachter.observe(img); else setzeBild(img); }
        function neuaufbauPlanen(m) { ausstehend = m; if (!ruheUhr) ruheUhr = setTimeout(pruefeRuhe, 1000); }
        function pruefeRuhe() {
            ruheUhr = null;
            if (!ausstehend) return;
            if (player || dialog || einst || weiter || jetzt() - letzteTaste < RUHE_MS) { ruheUhr = setTimeout(pruefeRuhe, 500); return; }
            if (stapel.length !== 1) { var m = ausstehend; ausstehend = null; m.verlauf = app.modell.verlauf; app.modell = m; return; }
            zeichne(true);      // übernimmt das ausstehende Modell; Fokus und Verschiebung der Reihen bleiben
        }
        /** Neues Modell im laufenden Betrieb: nur neue Titelbilder werden in die vorhandenen Kacheln eingetragen (kein Neuaufbau, Fokus und Scrollposition bleiben);
         *  ändert sich der Aufbau (neue/entfallene Titel), wird der Neuaufbau aufgeschoben, bis ca. 2,5 s keine Taste gedrückt wurde. */
        function auffrischen(m) {
            var alt = app.modell, e = stapel[0];
            if (stapel.length !== 1 || !ansicht || ansicht.modus === "eigen") { ausstehend = null; app.modell = m; return; }
            app.modell = m;
            var neu = F.ansichten[e.name](app, e.param || {});
            var plan = F.auffrischen.plane(ansichtHtml, neu.html);
            if (plan.art === "neu") { app.modell = alt; neuaufbauPlanen(m); return; }
            ausstehend = null;
            neu.versatz = ansicht.versatz; ansicht = neu; ansichtHtml = neu.html;
            plan.teile.forEach(function (t) {
                var el = wurzel.querySelector('[data-f="' + t.key + '"]');
                if (!el) return;
                if (t.art === "bild") { var im = el.querySelector("img"); if (im) bildNeu(im, t.src); }
                else { el.innerHTML = t.html; app.bilderLaden(el); }
            });
            if (plan.hero) { var hb = wurzel.querySelector("img.hero-bild"); if (hb) bildNeu(hb, plan.hero); }
        }
        app.neuesModell = function (m, behalten) {
            if (player || dialog || einst || weiter) { wartendesModell = m; return; }
            m.verlauf = app.modell.verlauf;       // aktueller Verlauf der Sitzung gewinnt
            if (behalten) { auffrischen(m); return; }
            ausstehend = null;
            app.modell = m; stapel.forEach(function (e) { e.fokus = null; }); stapel = [stapel[0]]; zeichne();
        };

        function zeigeDialog(titel, text, knoepfe) {
            dialog = { knoepfe: knoepfe, i: 0 };
            var d = document.createElement("div"); d.className = "dialog-hg"; d.id = "dialog";
            d.innerHTML = '<div class="dialog"><h2>' + fm.html(titel) + "</h2><p>" + fm.html(text) + '</p><div class="btns">' + knoepfe.map(function (k, i) { return '<div class="btn' + (i === 0 ? " f" : "") + '" data-d="' + i + '">' + fm.html(k[0]) + "</div>"; }).join("") + "</div></div>";
            wurzel.querySelector(".screen").appendChild(d);
            var fb = d.querySelectorAll ? d.querySelectorAll(".btn.f") : [];
            for (var q = 0; q < fb.length; q++) fokusFarbe(fb[q], true);
        }
        function dialogTaste(r) {
            if (r === "links" || r === "rechts") {
                dialog.i = Math.max(0, Math.min(dialog.knoepfe.length - 1, dialog.i + (r === "links" ? -1 : 1)));
                wurzel.querySelectorAll("[data-d]").forEach(function (b) { var an = +b.getAttribute("data-d") === dialog.i; b.classList.toggle("f", an); fokusFarbe(b, an); });
            } else if (r === "ok" || r === "zurueck") {
                var k = r === "ok" ? dialog.knoepfe[dialog.i][1] : null;
                document.getElementById("dialog").remove(); dialog = null;
                if (wartendesModell) { var wm = wartendesModell; wartendesModell = null; app.neuesModell(wm, true); }
                if (k) k();
            }
        }

        app.taste = function (r, art) {
            if (!r) return false;
            letzteTaste = jetzt();
            if (player) return player.taste(r, art);
            if (art === "up") return false;
            if (weiter) {      // P-015: Hinweis vor der nächsten Folge
                if (r === "ok" || r === "play" || r === "playpause") weiterStarten();
                else if (r === "zurueck" || r === "stopp") weiterEnde(true);
                return true;
            }
            if (["links", "rechts", "oben", "unten", "ok", "zurueck"].indexOf(r) < 0) return false; // Medientasten nur im Player
            if (dialog) { dialogTaste(r); return true; }
            if (einst) { einstTaste(r); return true; }
            if (r === "zurueck") {
                // Startseite: der Beenden-Dialog entsteht im nächsten Timer-Durchlauf (die Taste wird sofort quittiert, auch bei beschäftigtem Browser)
                if (stapel.length === 1 && stapel[0].name === "start") {
                    if (!zurueckGeplant) {
                        zurueckGeplant = true;
                        setTimeout(function () { zurueckGeplant = false; if (!dialog && !player) app.zurueck(); }, 0);
                    }
                    return true;
                }
                app.zurueck(); return true;
            }
            if (fz.z !== -1 && ansicht.taste) {
                var erg = ansicht.taste(r);
                if (erg === "nav") { fz.z = -1; zeigeFokus(); return true; }
                if (erg) return true;
            }
            if (r === "ok") {
                if (fz.z === -1) { if (NAV[fz.nav][1] === "einstellungen") zeigeEinstellungen(); else app.wurzelAnsicht(NAV[fz.nav][1]); return true; }
                if (ansicht.aktion) ansicht.aktion(fz.z, fz.s);
                return true;
            }
            var l = ansicht.laengen();
            if (fz.z === -1 && r === "unten" && ansicht.modus === "eigen") { fz.z = 0; zeigeFokus(); return true; }
            F.fokus.bewege(fz, l, r, ansicht.modus);
            zeigeFokus();
            return true;
        };

        document.addEventListener("keydown", function (ev) {
            var aktiv = document.activeElement;
            if (aktiv && aktiv.tagName === "INPUT") {
                // TV-Bildschirmtastatur (IME) offen: Pfeile gehören der Tastatur; Fertig 65376, Abbrechen 65385, Zurück, Enter schließen sie
                if ([65376, 65385, 10009, 13, 27].indexOf(ev.keyCode) >= 0) { ev.preventDefault(); aktiv.blur(); if (ansicht && ansicht.imeFertig) ansicht.imeFertig(); }
                return;
            }
            if (app.taste(F.fokus.TASTEN[ev.keyCode], "down")) ev.preventDefault();
        });
        document.addEventListener("keyup", function (ev) {
            if (app.taste(F.fokus.TASTEN[ev.keyCode], "up")) ev.preventDefault();
        });
        setInterval(function () { var u = document.getElementById("uhr"); if (u) u.textContent = uhrzeit(); }, 20000);
        stapel = [{ name: optionen.startAnsicht || "start" }];
        zeichne();
        return app;
    }

    window.FATV.oberflaeche = oberflaeche;
}());
