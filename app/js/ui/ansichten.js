/* FilmArchiv TV – Ansichten (Startseite, Filme, Filmdetails, Serien A–Z, Serie/Staffeln, Folgen, Suche, Meine Liste).
 * Jede Ansicht liefert: html, laengen() (fokussierbare Elemente je Zeile), modus, aktion(z,s), optional nachFokus/taste/start. */
(function () {
    "use strict";
    var F = window.FATV, fm = F.format, h = fm.html;

    function bildTag(src, extraStil) {
        return src ? '<img data-src="' + h(src) + '" alt=""' + (extraStil ? ' style="' + extraStil + '"' : "") + ">" : "";
    }
    function poster(film, z, s) {
        var inhalt = film.bild ? bildTag(film.bild) :
            '<div class="ph" style="background:linear-gradient(160deg,' + fm.farbe(film.titel) + ')"><div class="t">' + h(film.titel) + '</div><div class="m">' + h(film.genre) + "</div></div>";
        return '<div class="poster" data-f="' + z + "-" + s + '">' + inhalt + (film.fortschritt ? '<div class="prog"><i style="width:' + film.fortschritt + '%"></i></div>' : "") + "</div>";
    }
    function kachel(titel, unter, bild, z, s, b, hh, fortschritt) {
        var inhalt = bild ? bildTag(bild) + '<div class="cap">' + h(titel) + "<small>" + h(unter) + "</small></div>" :
            '<div class="ph" style="background:linear-gradient(135deg,' + fm.farbe(titel) + ')"><div class="t">' + h(titel) + '</div><div class="m">' + h(unter) + "</div></div>";
        return '<div class="tile" data-f="' + z + "-" + s + '" style="width:' + b + "px;height:" + hh + 'px">' + inhalt +
            (fortschritt ? '<div class="prog"><i style="width:' + fortschritt + '%"></i></div>' : "") + "</div>";
    }
    function serienUnter(se) {
        var n = se.staffeln.length;
        return (n ? fm.mehrzahl(n, "Staffel", "Staffeln") + " · " : "") + fm.mehrzahl(se.anzahlFolgen, "Folge", "Folgen");
    }
    function prozent(v) { return v && v.dauer ? Math.max(2, Math.min(100, Math.round(v.position / v.dauer * 100))) : 0; }
    function verlaufFuer(app, schluessel) { return app.modell.verlauf.filter(function (v) { return v.schluessel === schluessel; })[0] || null; }
    function dateiText(d) { return d.titel || d.pfad.split("/").pop().replace(/\.mp4$/i, ""); }
    function folgenText(st, fo) { return "Staffel " + st.staffel + " · Folge " + fo.folge; }
    function zeilenScroll(ansicht, z, s, tileB, abstand) {
        var reihe = document.querySelector('[data-reihe="' + z + '"]');
        if (!reihe) return;
        ansicht.versatz = ansicht.versatz || {};
        var alt = ansicht.versatz[z] || 0;
        var neu = F.fokus.versatz(alt, s, tileB, abstand, 1920 - 96 - 96);
        ansicht.versatz[z] = neu;
        reihe.style.transform = "translateX(" + (-neu) + "px)";
    }
    /** Genre-Leiste: die Knöpfe sind unterschiedlich breit – die Verschiebung kommt aus den gemessenen Maßen (ohne Layout: Schätzung wie bei Kacheln). */
    function genreScroll(ansicht, s) {
        var reihe = document.querySelector('[data-reihe="0"]'), chip = document.querySelector('[data-f="0-' + s + '"]');
        if (!reihe || !chip) return;
        if (typeof chip.getBoundingClientRect !== "function" || typeof reihe.getBoundingClientRect !== "function") { zeilenScroll(ansicht, 0, s, 160, 14); return; }
        var rr = reihe.getBoundingClientRect(), cr = chip.getBoundingClientRect();
        var links = cr.left - rr.left, rechts = links + cr.width, sichtbar = 1920 - 96 - 96;
        ansicht.versatz = ansicht.versatz || {};
        var alt = ansicht.versatz[0] || 0, neu = alt;
        if (links - alt < 0) neu = links; else if (rechts - alt > sichtbar) neu = rechts - sichtbar;
        ansicht.versatz[0] = neu;
        reihe.style.transform = "translateX(" + (-neu) + "px)";
    }
    function senkrecht(container, zeile, anker, ab) {
        if (!container) return;
        var y = 0;
        if (zeile && zeile.offsetTop > ab) y = zeile.offsetTop - anker;
        container.style.transform = "translateY(" + (-Math.max(0, y)) + "px)";
    }
    function leer(titel, text) { return '<div class="leer"><h1>' + h(titel) + "</h1><p>" + h(text) + "</p></div>"; }

    var A = {};

    /* ---------- Startseite ---------- */
    A.start = function (app) {
        var m = app.modell, v = null, e = null;
        for (var i = 0; i < m.verlauf.length && !e; i++) { if ((!m.verlauf[i].dauer || m.verlauf[i].position / m.verlauf[i].dauer <= 0.95)) { e = F.modell.findeEintrag(m, m.verlauf[i].schluessel); if (e) v = m.verlauf[i]; } }
        var ansicht = { modus: "zeilen", nav: 0 };
        if (!m.platten.filme && !m.platten.serien) {
            var erkannt = m.erkannt || {};
            if (m.scanLaeuft || erkannt.filme || erkannt.serien) {
                var schonErkannt = !!(erkannt.filme || erkannt.serien);
                var titel, text;
                if (m.scanLaeuft && !schonErkannt) { titel = "Platten werden gesucht …"; text = "FilmArchiv TV sucht die angeschlossenen Platten. Die Titel erscheinen, sobald das Einlesen so weit ist."; }
                else if (m.scanLaeuft) { titel = "Platten werden eingelesen …"; text = "Die Platten wurden erkannt. Die Titel erscheinen, sobald das Einlesen so weit ist; die Titelbilder werden danach ergänzt."; }
                else { titel = "Platten erkannt, aber keine Titel gefunden"; text = "Die Platten sind angeschlossen, es wurden aber keine abspielbaren Titel gefunden."; }
                ansicht.html = leer(titel, text);
                ansicht.laengen = function () { return []; };
                return ansicht;
            }
            ansicht.html = leer("Keine Platte gefunden", "Bitte die Filmplatte und/oder die Serienplatte an der One Connect Box anschließen. FilmArchiv TV liest die Platten nur – es wird nichts darauf verändert.");
            ansicht.laengen = function () { return []; };
            return ansicht;
        }
        var heroHtml, knoepfe = [], bild;
        if (e) {
            var titel = e.art === "film" ? e.film.titel : fm.serienName(e.serie.name);
            var unter = e.art === "film" ? (e.film.genre ? "Film · " + e.film.genre : "Film") : e.art === "datei" ? dateiText(e.datei) : folgenText(e.staffel, e.folge) + (e.datei.titel ? " · „" + e.datei.titel + "“" : "");
            bild = e.art === "film" ? e.film.bild : (e.datei.bild || e.serie.bild);
            knoepfe = [{ t: '<span class="ico">▶</span>Fortsetzen', a: function () { app.abspielen(e, v.position); } },
                       { t: '<span class="ico">↺</span>Von vorn', a: function () { app.abspielen(e, 0); } },
                       e.art === "film" ? { t: "Details", a: function () { app.oeffne("filmdetails", { film: e.film }); } }
                                        : e.art === "datei" ? { t: "Zur Serie", a: function () { app.oeffne("serie", { serie: e.serie }); } }
                                        : { t: "Alle Folgen", a: function () { app.oeffne("folgen", { serie: e.serie, staffel: e.serie.staffeln.indexOf(e.staffel) }); } }];
            heroHtml = '<div class="eyebrow">Weiterschauen · zuletzt gesehen</div>' +
                '<div style="font-size:' + (titel.length > 24 ? 80 : 112) + 'px;font-weight:800;letter-spacing:-3px;line-height:1.05;margin-top:10px">' + h(titel) + "</div>" +
                '<div style="font-size:36px;font-weight:600;margin-top:6px">' + h(unter) + "</div>" +
                '<div class="fx-r" style="display:flex;align-items:center;margin-top:26px"><div class="bar" style="width:420px"><i style="width:' + prozent(v) + '%"></i></div><span style="font-size:24px;color:#d6d6dd">' +
                fm.zeit(v.position) + " von " + fm.zeit(v.dauer) + " · " + fm.restMin(v.position, v.dauer) + "</span></div>";
        } else {
            var neu = m.zuletzt[0];
            if (neu) {
                bild = neu.bild;
                knoepfe = [{ t: '<span class="ico">▶</span>Abspielen', a: function () { app.abspielen({ art: "film", film: neu }, 0); } },
                           { t: "Details", a: function () { app.oeffne("filmdetails", { film: neu }); } }];
                heroHtml = '<div class="eyebrow">Neu auf der Filmplatte</div><div style="font-size:' + (neu.titel.length > 24 ? 80 : 104) + 'px;font-weight:800;letter-spacing:-3px;line-height:1.05;margin-top:10px">' + h(neu.titel) + "</div>" +
                    '<div class="meta" style="margin-top:18px">' + [neu.genre, fm.dauer(neu.dauer), fm.datum(neu.geaendert) && "hinzugefügt " + fm.datum(neu.geaendert)].filter(Boolean).map(h).join('<span class="sep">·</span>') + "</div>";
            } else { heroHtml = '<div style="font-size:96px;font-weight:800">FilmArchiv TV</div>'; }
        }
        var reihen = [], aktionen = [knoepfe.map(function (k) { return k.a; })];
        if (m.verlauf.length) {
            var weiter = [];
            m.verlauf.forEach(function (vv) { if (vv.dauer && vv.position / vv.dauer > 0.95) return; /* gesehen */ var x = F.modell.findeEintrag(m, vv.schluessel); if (x) weiter.push({ v: vv, e: x }); });
            if (weiter.length) {
                reihen.push({ titel: "Weiterschauen", klein: fm.mehrzahl(weiter.length, "Titel", "Titel"), b: 384, html: weiter.map(function (w, s) {
                    var x = w.e, t = x.art === "film" ? x.film.titel : fm.serienName(x.serie.name);
                    var u = x.art === "film" ? "Film · " + fm.restMin(w.v.position, w.v.dauer) : (x.art === "datei" ? dateiText(x.datei) : "S" + x.staffel.staffel + " · F" + x.folge.folge + (x.datei.titel ? " „" + x.datei.titel + "“" : "")) + " · " + fm.restMin(w.v.position, w.v.dauer);
                    return kachel(t, u, x.art === "film" ? x.film.bild : (x.datei.bild || x.serie.bild), reihen.length + 1, s, 384, 216, prozent(w.v));
                }).join(""), aktionen: weiter.map(function (w) { return function () { app.abspielen(w.e, w.v.position); }; }) });
            }
        }
        if (m.zuletzt.length) reihen.push({ titel: "Zuletzt hinzugefügt", klein: "Filme", b: 210, html: m.zuletzt.map(function (f, s) { return poster(f, reihen.length + 1, s); }).join(""),
            aktionen: m.zuletzt.map(function (f) { return function () { app.oeffne("filmdetails", { film: f }); }; }) });
        if (m.serien.length) {
            var ss = m.serien.slice(0, 20);
            reihen.push({ titel: "Serien A–Z", klein: fm.mehrzahl(m.serien.length, "Serie", "Serien"), b: 384, html: ss.map(function (se, s) { return kachel(fm.serienName(se.name), serienUnter(se), se.bild, reihen.length + 1, s, 384, 216); }).join(""),
                aktionen: ss.map(function (se) { return function () { app.oeffne("serie", { serie: se }); }; }) });
        }
        reihen.forEach(function (r) { aktionen.push(r.aktionen); });
        ansicht.html = (bild ? '<img class="hero-bild" data-src="' + h(bild) + '" alt="">' : "") + '<div class="hero-verlauf"></div>' +
            '<div id="hero" style="position:absolute;left:96px;top:190px;width:1100px;transition:opacity .2s">' + heroHtml +
            '<div class="btns" style="margin-top:38px">' + knoepfe.map(function (k, s) { return '<div class="btn" data-f="0-' + s + '">' + k.t + "</div>"; }).join("") + "</div>" +
            (e ? '<div class="hint" style="margin-top:28px"><span class="key">OK</span>Vorausgewählt – startet erst, wenn du OK drückst.</div>' : "") + "</div>" +
            '<div class="zeilen" id="zeilen" style="top:700px">' + reihen.map(function (r, i) {
                return '<div class="zeile" data-zeile="' + (i + 1) + '"><div class="rowlabel">' + h(r.titel) + " <small>" + h(r.klein) + '</small></div><div class="reihe" data-reihe="' + (i + 1) + '">' + r.html + "</div></div>";
            }).join("") + "</div>";
        ansicht.laengen = function () { return aktionen.map(function (a) { return a.length; }); };
        ansicht.aktion = function (z, s) { aktionen[z][s](); };
        ansicht.nachFokus = function (z, s) {
            var hero = document.getElementById("hero"), zeilen = document.getElementById("zeilen");
            if (hero) hero.style.opacity = z >= 2 ? "0" : "1";
            if (z >= 1) zeilenScroll(ansicht, z, s, reihen[z - 1].b, 24);
            var zl = document.querySelector('[data-zeile="' + z + '"]'), sc = document.querySelector(".screen");
            if (sc) sc.classList.toggle("gescrollt", z >= 2);
            var alle = document.querySelectorAll("#zeilen .zeile");
            for (var k = 0; k < alle.length; k++) alle[k].style.opacity = z >= 2 && +alle[k].getAttribute("data-zeile") < z ? "0" : "1";
            if (zeilen) zeilen.style.transform = "translateY(" + (z >= 2 && zl ? -(700 + zl.offsetTop - 200) : 0) + "px)";
        };
        return ansicht;
    };

    /* ---------- Filmübersicht ---------- */
    A.filme = function (app) {
        var m = app.modell, ansicht = { modus: "zeilen", nav: 1 };
        if (!m.platten.filme) { ansicht.html = leer("Filmplatte nicht angeschlossen", "Bitte die Filmplatte an der One Connect Box anschließen. Sobald sie erkannt ist, erscheinen hier alle Filme."); ansicht.laengen = function () { return []; }; return ansicht; }
        var gs = m.genres.filter(function (g) { return g.filme.length; });
        ansicht.html = '<div class="fx-r16" style="position:absolute;left:96px;top:150px;right:96px;display:flex;align-items:center;"><div style="font-size:52px;font-weight:800;margin-right:20px">Filme</div>' +
            '<span class="chip">Genre-Ordner · Plattenreihenfolge</span><span style="font-size:23px;color:#a9a9b3;margin-left:auto">' + fm.mehrzahl(m.anzahlFilme, "Video", "Videos") + " · " + fm.mehrzahl(gs.length, "Genre", "Genres") + "</span></div>" +
            '<div style="position:absolute;left:96px;top:234px;right:0;overflow:hidden;height:64px"><div class="reihe fx-r14" data-reihe="0">' +
            gs.map(function (g, s) { return '<span class="chip" data-f="0-' + s + '">' + h(g.genre || "Ohne Genre") + "</span>"; }).join("") + "</div></div>" +
            '<div style="position:absolute;left:0;right:0;top:318px;bottom:0;overflow:hidden"><div class="zeilen" id="zeilen" style="top:0">' + gs.map(function (g, i) {
                return '<div class="zeile" data-zeile="' + (i + 1) + '"><div class="rowlabel" style="display:flex">' + h(g.genre || "Ohne Genre") + " <small>" + fm.mehrzahl(g.filme.length, "Film", "Filme") +
                    '</small><span class="fokusinfo" id="info' + (i + 1) + '"></span></div><div class="reihe" data-reihe="' + (i + 1) + '">' + g.filme.map(function (f, s) { return poster(f, i + 1, s); }).join("") + "</div></div>";
            }).join("") + "</div></div>";
        ansicht.laengen = function () { return [gs.length].concat(gs.map(function (g) { return g.filme.length; })); };
        ansicht.aktion = function (z, s) {
            if (z === 0) { app.setzeFokus(s + 1, 0); return; }
            app.oeffne("filmdetails", { film: gs[z - 1].filme[s] });
        };
        ansicht.nachFokus = function (z, s) {
            if (z === 0) {
                document.querySelectorAll(".fokusinfo").forEach(function (x) { x.innerHTML = ""; });   // Infozeile der Reihe darüber nicht stehen lassen
                genreScroll(ansicht, s);
                return;
            }
            zeilenScroll(ansicht, z, s, 210, 24);
            var f = gs[z - 1].filme[s], info = document.getElementById("info" + z);
            document.querySelectorAll(".fokusinfo").forEach(function (x) { x.innerHTML = ""; });
            if (info) info.innerHTML = "<b>" + h(f.titel) + "</b>" + [fm.dauer(f.dauer), fm.format(f.video)].filter(Boolean).map(function (x) { return " · " + h(x); }).join("");
            senkrecht(document.getElementById("zeilen"), document.querySelector('[data-zeile="' + z + '"]'), 0, 0);
        };
        return ansicht;
    };

    /* ---------- Filmdetails ---------- */
    A.filmdetails = function (app, p) {
        var m = app.modell, f = p.film, v = verlaufFuer(app, f.schluessel), ansicht = { modus: "zeilen", nav: 1 };
        var genre = m.genres.filter(function (g) { return g.genre === f.genre; })[0];
        var mehr = genre ? genre.filme.filter(function (x) { return x !== f; }).slice(0, 30) : [];
        var knoepfe = v ? [{ t: '<span class="ico">▶</span>Fortsetzen ab ' + fm.zeit(v.position), a: function () { app.abspielen({ art: "film", film: f }, v.position); } },
                           { t: '<span class="ico">↺</span>Von vorn', a: function () { app.abspielen({ art: "film", film: f }, 0); } }]
                        : [{ t: '<span class="ico">▶</span>Abspielen', a: function () { app.abspielen({ art: "film", film: f }, 0); } }];
        knoepfe.push(listenKnopf(app, { schluessel: f.schluessel, art: "film", titel: f.titel }, knoepfe.length));
        knoepfe.push({ t: '<span class="ico">ⓘ</span>Technik', a: function () { var t = document.getElementById("technik"); t.style.display = t.style.display === "none" ? "block" : "none"; } });
        var vid = f.video || {};
        var tags = [fm.dauer(f.dauer), fm.format(f.video) && '<span class="tag">' + h(fm.format(f.video)) + (vid.seitenverhaeltnis >= 2.2 ? " Kinoformat" : "") + "</span>",
            fm.qualitaet(f.video) && '<span class="tag">' + h(fm.qualitaet(f.video)) + (fm.qualitaet(f.video) === "SD" ? " " + vid.breite + "×" + vid.hoehe : "") + "</span>",
            f.geaendert && "hinzugefügt " + fm.datum(f.geaendert)].filter(Boolean);
        ansicht.html = (f.bild ? '<div style="position:absolute;right:0;top:0;width:1300px;height:760px;overflow:hidden"><img data-src="' + h(f.bild) + '" style="width:100%;height:100%;object-fit:cover;filter:blur(14px) brightness(.6);transform:scale(1.1)"></div>' : "") +
            '<div style="position:absolute;left:0;top:0;right:0;bottom:0;background:linear-gradient(90deg,#0b0b0e 0%,#0b0b0e 30%,rgba(11,11,14,.8) 48%,rgba(11,11,14,.05) 80%),linear-gradient(0deg,#0b0b0e 30%,rgba(11,11,14,0) 55%)"></div>' +
            '<div class="fx-r48" style="position:absolute;left:96px;top:170px;display:flex;"><div class="poster" style="width:280px;height:420px;box-shadow:0 20px 60px rgba(0,0,0,.7)">' +
            (f.bild ? bildTag(f.bild) : '<div class="ph" style="background:linear-gradient(160deg,' + fm.farbe(f.titel) + ')"><div class="t">' + h(f.titel) + "</div></div>") + "</div>" +
            '<div style="width:1400px"><div class="eyebrow">Film' + (f.genre ? " · " + h(f.genre) : "") + '</div><div style="font-size:' + (f.titel.length > 34 ? 60 : 72) + 'px;font-weight:800;letter-spacing:-1.5px;line-height:1.05;margin-top:10px;max-width:1100px">' + h(f.titel) + "</div>" +
            '<div class="meta" style="margin-top:22px">' + tags.join('<span class="sep">·</span>') + "</div>" +
            (v ? '<div class="fx-r18" style="display:flex;align-items:center;margin-top:24px"><div class="bar" style="width:360px"><i style="width:' + prozent(v) + '%"></i></div><span style="font-size:24px;color:#d6d6dd">' + fm.zeit(v.position) + " von " + fm.zeit(v.dauer) + "</span></div>" : "") +
            '<div class="btns" style="margin-top:34px">' + knoepfe.map(function (k, s) { return '<div class="btn" data-f="0-' + s + '">' + k.t + "</div>"; }).join("") + "</div>" +
            '<div style="font-size:22px;color:#8f8f99;margin-top:28px">' + h("Filme › " + f.pfad.split("/").join(" › ")) + " · " + h(fm.bytes(f.bytes)) + "</div>" +
            '<div id="technik" style="display:none;font-size:22px;color:#c4c4cc;margin-top:12px">' + (f.video ? h("Video " + vid.codec + " " + vid.breite + "×" + vid.hoehe + ", Bildpunkte " + vid.par + ", Bildformat " + vid.dar + " (wird seitenrichtig mit schwarzen Balken gezeigt)") : "Videodaten noch nicht gelesen") + "</div>" +
            "</div></div>" +
            (mehr.length ? '<div class="zeilen" style="top:735px"><div class="zeile"><div class="rowlabel">Mehr aus ' + h(f.genre) + '</div><div class="reihe" data-reihe="1">' + mehr.map(function (x, s) { return poster(x, 1, s); }).join("") + "</div></div></div>" : "");
        ansicht.laengen = function () { return mehr.length ? [knoepfe.length, mehr.length] : [knoepfe.length]; };
        ansicht.aktion = function (z, s) { if (z === 0) knoepfe[s].a(); else app.oeffne("filmdetails", { film: mehr[s] }); };
        ansicht.nachFokus = function (z, s) { if (z === 1) zeilenScroll(ansicht, 1, s, 210, 24); };
        return ansicht;
    };

    /* ---------- Serien A–Z ---------- */
    A.serien = function (app) {
        var m = app.modell, ansicht = { modus: "raster", nav: 2 }, SP = 4;
        if (!m.platten.serien) { ansicht.html = leer("Serienplatte nicht angeschlossen", "Bitte die Serienplatte an der One Connect Box anschließen. Sobald sie erkannt ist, erscheinen hier alle Serien von A bis Z."); ansicht.laengen = function () { return []; }; return ansicht; }
        var ss = m.serien;
        var erster = function (se) { var c = fm.serienName(se.name).charAt(0).toUpperCase(); c = c.normalize ? c.normalize("NFD").charAt(0) : c; return /[A-Z]/.test(c) ? c : "#"; };
        var buchstaben = []; ss.forEach(function (se) { var b = erster(se); if (buchstaben.indexOf(b) < 0) buchstaben.push(b); });
        ansicht.html = '<div class="fx-r16" style="position:absolute;left:96px;top:150px;right:96px;display:flex;align-items:center;"><div style="font-size:52px;font-weight:800;margin-right:20px">Serien</div><span class="chip">Sortierung: A–Z</span>' +
            '<span style="font-size:23px;color:#a9a9b3;margin-left:auto">' + fm.mehrzahl(ss.length, "Serie", "Serien") + " · " + fm.mehrzahl(m.anzahlFolgen, "Folge", "Folgen") + "</span></div>" +
            '<div class="buchstaben">' + buchstaben.map(function (b) { return '<div data-b="' + b + '">' + b + "</div>"; }).join("") + "</div>" +
            '<div style="position:absolute;left:200px;right:0;top:250px;bottom:0;overflow:hidden"><div class="zeilen" id="zeilen" style="left:0;top:12px"><div class="raster">' +
            ss.map(function (se, i) { return kachel(fm.serienName(se.name), serienUnter(se), se.bild, Math.floor(i / SP), i % SP, 384, 216).replace('class="tile"', 'class="tile" data-zeile="' + Math.floor(i / SP) + '"'); }).join("") + "</div></div></div>";
        ansicht.laengen = function () { var l = []; for (var i = 0; i < ss.length; i += SP) l.push(Math.min(SP, ss.length - i)); return l; };
        ansicht.aktion = function (z, s) { app.oeffne("serie", { serie: ss[z * SP + s] }); };
        ansicht.nachFokus = function (z, s) {
            var b = erster(ss[z * SP + s]);
            document.querySelectorAll(".buchstaben div").forEach(function (x) { x.className = x.getAttribute("data-b") === b ? "on" : ""; });
            var c = document.getElementById("zeilen");
            if (c) c.style.transform = "translateY(" + (-Math.max(0, (z - 1) * 256)) + "px)";
        };
        return ansicht;
    };

    /* ---------- Serie mit Staffeln ---------- */
    A.serie = function (app, p) {
        var se = p.serie, m = app.modell, ansicht = { modus: "zeilen", nav: 2 };
        var letzte = null;
        m.verlauf.forEach(function (v) { if (letzte) return; var e = F.modell.findeEintrag(m, v.schluessel); if (e && (e.art === "folge" || e.art === "datei") && e.serie === se) letzte = { v: v, e: e }; });
        var erste = se.staffeln.length ? { art: "folge", serie: se, staffel: se.staffeln[0], folge: se.staffeln[0].folgen[0], datei: se.staffeln[0].folgen[0].dateien[0] } : null;
        var knoepfe = [];
        if (letzte) knoepfe.push({ t: '<span class="ico">▶</span>Fortsetzen: ' +  (letzte.e.art === "datei" ? h(dateiText(letzte.e.datei)) : "S" + letzte.e.staffel.staffel + " · F" + letzte.e.folge.folge), a: function () { app.abspielen(letzte.e, letzte.v.position); } });
        else if (erste) knoepfe.push({ t: '<span class="ico">▶</span>Abspielen: S' + erste.staffel.staffel + " · F" + erste.folge.folge, a: function () { app.abspielen(erste, 0); } });
        knoepfe.push(listenKnopf(app, { schluessel: serienSchluessel(se), art: "serie", titel: se.name }, knoepfe.length));
        var karten = se.staffeln.map(function (st, i) {
            var nums = st.folgen.map(function (f) { return f.folge; });
            var luecke = nums.length && nums[nums.length - 1] !== nums.length;
            var weiter = letzte && letzte.e.staffel === st ? " · weiter bei Folge " + letzte.e.folge.folge : "";
            return { titel: "Staffel " + st.staffel, unter: fm.mehrzahl(st.folgen.length, "Folge", "Folgen") + weiter, bild: st.bild,
                     info: luecke ? "Vorhanden: Folgen " + nums.join(", ") : "Folgen " + nums[0] + "–" + nums[nums.length - 1], staffel: i };
        });
        if (se.ohne && se.ohne.length) karten.push({ titel: "Weitere Folgen", unter: fm.mehrzahl(se.ohne.length, "Datei", "Dateien") + " ohne Staffelangabe", bild: se.ohne[0].bild, info: "Staffel/Folge nicht eindeutig im Dateinamen", staffel: se.staffeln.length });
        var q = fm.qualitaet(se.video), fo = fm.format(se.video);
        ansicht.html = (se.bild ? '<img class="hero-bild" data-src="' + h(se.bild) + '" style="width:1300px;height:731px" alt="">' : "") +
            '<div style="position:absolute;left:0;top:0;right:0;bottom:0;background:linear-gradient(90deg,#0b0b0e 0%,#0b0b0e 28%,rgba(11,11,14,.75) 50%,rgba(11,11,14,.1) 85%),linear-gradient(0deg,#0b0b0e 38%,rgba(11,11,14,0) 66%)"></div>' +
            '<div style="position:absolute;left:96px;top:170px;width:1100px"><div class="eyebrow">Serie</div><div style="font-size:' + (se.name.length > 22 ? 76 : 104) + 'px;font-weight:800;letter-spacing:-3px;line-height:1.05;margin-top:8px">' + h(fm.serienName(se.name)) + "</div>" +
            '<div class="meta" style="margin-top:18px">' + [se.staffeln.length ? fm.mehrzahl(se.staffeln.length, "Staffel", "Staffeln") : "", fm.mehrzahl(se.anzahlFolgen, "Folge", "Folgen") + " auf der Platte",
                q && '<span class="tag">' + h(q) + "</span>", fo && '<span class="tag">' + h(fo) + "</span>", '<span class="tag" style="border-color:#8f8f99;color:#d6d6dd">Vollständigkeit unbekannt</span>'].filter(Boolean).join('<span class="sep">·</span>') + "</div>" +
            '<div class="btns" style="margin-top:34px">' + knoepfe.map(function (k, s) { return '<div class="btn" data-f="0-' + s + '">' + k.t + "</div>"; }).join("") + "</div></div>" +
            '<div class="zeilen" style="top:600px"><div class="rowlabel">Staffeln</div><div class="reihe fx-r40" data-reihe="1">' + karten.map(function (k, s) {
                return '<div style="width:500px">' + kachel(k.titel, k.unter, k.bild, 1, s, 500, 281) + '<div style="font-size:23px;color:#b9b9c2;margin-top:28px;padding-left:4px">' + h(k.info) + "</div></div>";
            }).join("") + "</div></div>";
        ansicht.laengen = function () { return [knoepfe.length, karten.length]; };
        ansicht.aktion = function (z, s) { if (z === 0) knoepfe[s].a(); else app.oeffne("folgen", { serie: se, staffel: karten[s].staffel }); };
        ansicht.start = { z: 1, s: letzte && letzte.e.staffel ? Math.max(0, se.staffeln.indexOf(letzte.e.staffel)) : 0 };
        ansicht.nachFokus = function (z, s) { if (z === 1) zeilenScroll(ansicht, 1, s, 500, 40); };
        return ansicht;
    };

    /* ---------- Folgenauswahl ---------- */
    A.folgen = function (app, p) {
        var se = p.serie, ansicht = { modus: "eigen", nav: 2 };
        var gruppen = se.staffeln.map(function (st) { return { name: "Staffel " + st.staffel, staffel: st, eintraege: st.folgen.map(function (f) { return { nr: f.folge, datei: f.dateien[0], folge: f }; }) }; });
        if (se.ohne && se.ohne.length) gruppen.push({ name: "Weitere Folgen", staffel: null, eintraege: se.ohne.map(function (d) { return { nr: null, datei: d }; }) });
        var zustand = { seite: "rechts", g: Math.min(p.staffel || 0, gruppen.length - 1), i: 0 };
        function eintragE(g, x) { return g.staffel ? { art: "folge", serie: se, staffel: g.staffel, folge: x.folge, datei: x.datei } : { art: "datei", serie: se, datei: x.datei }; }
        var mVerlauf = app.modell.verlauf;
        // Vorauswahl: zuletzt angesehene Folge dieser Staffel (Verlauf ist neueste zuerst); ist sie fertig gesehen, die nächste Folge
        (function () {
            var es = gruppen[zustand.g].eintraege;
            for (var k = 0; k < mVerlauf.length; k++) {
                var v = mVerlauf[k];
                for (var i = 0; i < es.length; i++) if (es[i].datei.schluessel === v.schluessel) {
                    var fertig = v.dauer && v.position / v.dauer > 0.95;
                    zustand.i = fertig ? Math.min(i + 1, es.length - 1) : i;
                    return;
                }
            }
        }());
        function liste() {
            var g = gruppen[zustand.g];
            return g.eintraege.map(function (x, i) {
                var v = verlaufFuer(app, x.datei.schluessel), d = x.datei;
                var titel = (x.nr !== null ? x.nr + ". " : "") + (d.titel || (x.nr !== null ? "Folge " + x.nr : d.pfad.split("/").pop().replace(/\.mp4$/i, "")));
                var status = v ? (v.dauer && v.position / v.dauer > 0.95 ? '<span style="color:#46c46e;font-weight:700">✓ Gesehen</span>' : '<span style="color:#f2b33d;font-weight:700">Weiter ab ' + fm.zeit(v.position) + " · " + fm.restMin(v.position, v.dauer) + "</span>") : "";
                return '<div class="liste-eintrag" data-i="' + i + '"><div class="tile" style="width:288px;height:162px">' + (d.bild ? bildTag(d.bild) : '<div class="ph" style="background:linear-gradient(135deg,' + fm.farbe(se.name) + ')"></div>') +
                    (v ? '<div class="prog"><i style="width:' + prozent(v) + '%"></i></div>' : "") + '</div><div style="flex:1;min-width:0"><div style="font-size:30px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + h(titel) +
                    '</div><div style="font-size:23px;color:#b9b9c2;margin-top:10px;display:flex;" class="fx-r22"><span>' + h(fm.dauer(d.dauer)) + "</span>" + status + "</div></div></div>";
            }).join("");
        }
        ansicht.html = '<div style="position:absolute;left:96px;top:160px;width:420px"><div style="font-size:' + (se.name.length > 14 ? 44 : 64) + 'px;font-weight:800;letter-spacing:-1.5px;line-height:1.1">' + h(fm.serienName(se.name)) + "</div>" +
            '<div style="font-size:23px;color:#a9a9b3;margin-top:6px">' + h(serienUnter(se)) + '</div><div id="staffelliste" style="margin-top:40px;display:flex;flex-direction:column;" class="fx-c12">' +
            gruppen.map(function (g, i) { return '<div class="staffel-knopf" data-g="' + i + '">' + h(g.name) + "<span>" + fm.mehrzahl(g.eintraege.length, "Folge", "Folgen") + "</span></div>"; }).join("") + "</div></div>" +
            '<div style="position:absolute;left:600px;top:150px;width:1224px;bottom:0;overflow:hidden"><div id="folgenliste" class="fx-c6" style="display:flex;flex-direction:column;transition:transform .18s;padding:6px"></div></div>' +
            '<div class="keys"><span><span class="key">◀</span>Staffeln</span><span><span class="key">OK</span>Abspielen</span><span><span class="key">↩</span>Zurück</span></div>';
        function zeichne(neuListe) {
            var fl = document.getElementById("folgenliste");
            if (neuListe) { fl.innerHTML = liste(); app.bilderLaden(fl); }
            document.querySelectorAll(".staffel-knopf").forEach(function (k) {
                var gi = +k.getAttribute("data-g");
                k.className = "staffel-knopf" + (gi === zustand.g ? (zustand.seite === "links" ? " f" : " on") : "");
            });
            fl.querySelectorAll(".liste-eintrag").forEach(function (e) { e.className = "liste-eintrag" + (zustand.seite === "rechts" && +e.getAttribute("data-i") === zustand.i ? " f" : ""); });
            fl.style.transform = "translateY(" + (-Math.max(0, zustand.i - 1) * 196) + "px)";
        }
        ansicht.start = { z: 0, s: 0 };
        ansicht.laengen = function () { return [1]; };
        ansicht.fokusAnzeigen = function () { zeichne(!document.getElementById("folgenliste").children.length); };
        ansicht.taste = function (r) {
            var g = gruppen[zustand.g];
            if (r === "oben") {
                if (zustand.seite === "links") { if (zustand.g > 0) { zustand.g--; zustand.i = 0; zeichne(true); } else return "nav"; }
                else if (zustand.i > 0) zustand.i--; else return "nav";
            } else if (r === "unten") {
                if (zustand.seite === "links") { if (zustand.g < gruppen.length - 1) { zustand.g++; zustand.i = 0; zeichne(true); } }
                else if (zustand.i < g.eintraege.length - 1) zustand.i++;
            } else if (r === "links") zustand.seite = "links";
            else if (r === "rechts") zustand.seite = "rechts";
            else if (r === "ok") {
                if (zustand.seite === "links") zustand.seite = "rechts";
                else { var x = g.eintraege[zustand.i], v = verlaufFuer(app, x.datei.schluessel); app.abspielen(eintragE(g, x), v && v.dauer && v.position / v.dauer < 0.95 ? v.position : 0); }
            } else return false;
            zeichne(false);
            return true;
        };
        return ansicht;
    };


    /* ---------- Meine Liste: Knopf und Schlüssel ---------- */
    function serienSchluessel(se) { return "serie|" + se.platte + "|" + se.name; }
    function listenText(drin) { return drin ? '<span class="ico">✓</span>In Meiner Liste' : '<span class="ico">＋</span>Meine Liste'; }
    function listenKnopf(app, e, s) {
        return { t: listenText(app.inListe(e.schluessel)), a: function () {
            var drin = app.umschalteListe(e);
            var el = document.querySelector('[data-f="0-' + s + '"]');
            if (el) el.innerHTML = listenText(drin);
        } };
    }

    /* ---------- Suche (eigene Bildschirmtastatur + TV-Tastatur/IME) ---------- */
    var TASTEN = ["ABCDEFG", "HIJKLMN", "OPQRSTU", "VWXYZÄÖ", "Üß01234", "56789-'"].map(function (z) {
        return z.split("").map(function (c, i) { return { t: c, wert: c.toLowerCase(), c0: i, w: 1 }; });
    }).concat([[{ t: "␣ Leerzeichen", wert: " ", c0: 0, w: 3 }, { t: "⌫ Löschen", aktion: "loeschen", c0: 3, w: 2 }, { t: "⌨ TV-Tastatur", aktion: "ime", c0: 5, w: 2 }]]);
    var KB = 96, KH = 74, KA = 10;

    A.suche = function (app) {
        var m = app.modell, ansicht = { modus: "eigen", nav: 3 };
        if (!app._suchIndex || app._suchModell !== m) { app._suchIndex = F.suche.index(m); app._suchModell = m; }
        var z = { bereich: "tasten", r: 0, c: 0, er: 0, ei: 0 }, reihen = [], versatz = {};
        ansicht.html = '<div style="position:absolute;left:96px;top:150px;font-size:52px;font-weight:800">Suche</div>' +
            '<div style="position:absolute;left:96px;top:236px;width:' + (7 * (KB + KA) - KA) + 'px"><input id="suchfeld" class="suchfeld" type="text" autocomplete="off" spellcheck="false" placeholder="Titel eingeben …"></div>' +
            '<div id="tastatur" style="position:absolute;left:96px;top:340px">' + TASTEN.map(function (zeile, r) {
                return zeile.map(function (k, c) {
                    return '<div class="taste' + (k.w > 1 ? " breit" : "") + '" data-t="' + r + "-" + c + '" style="left:' + k.c0 * (KB + KA) + "px;top:" + r * (KH + KA) + "px;width:" + (k.w * (KB + KA) - KA) + 'px">' + h(k.t) + "</div>";
                }).join("");
            }).join("") + "</div>" +
            '<div style="position:absolute;left:96px;top:' + (340 + 7 * (KH + KA) + 14) + 'px;width:732px;font-size:21px;color:#8f8f99">Groß/klein und Umlaute egal: „Vermächtnis“ = „vermaechtnis“ = „vermachtnis“.</div>' +
            '<div id="ergebnisse" style="position:absolute;left:882px;top:230px;right:0;bottom:0;overflow:hidden"></div>';
        function feld() { return document.getElementById("suchfeld"); }
        function ergebnisse() {
            var e = document.getElementById("ergebnisse");
            var text = app.sucheText.trim();
            versatz = {};
            if (!text) { reihen = []; e.innerHTML = '<div class="such-hinweis">Titel mit der Bildschirmtastatur eingeben – die Treffer erscheinen sofort.<br>Für Spracheingabe oder die Tastatur des Fernsehers „⌨ TV-Tastatur“ wählen.</div>'; return; }
            var t = F.suche.suche(app._suchIndex, text, 40);
            reihen = [];
            if (t.filme.length) reihen.push({ art: "film", titel: "Filme", items: t.filme });
            if (t.serien.length) reihen.push({ art: "serie", titel: "Serien", items: t.serien });
            if (!reihen.length) { e.innerHTML = '<div class="such-hinweis">Keine Treffer für „' + h(text) + "“.</div>"; return; }
            e.innerHTML = reihen.map(function (rh, i) {
                return '<div class="such-reihe"><div class="rowlabel">' + h(rh.titel) + " <small>" + fm.mehrzahl(rh.items.length, "Treffer", "Treffer") + '</small></div><div class="reihe" data-sreihe="' + i + '">' +
                    rh.items.map(function (x, s) {
                        if (rh.art === "film") return poster(x, "s" + i, s).replace('class="poster"', 'class="poster" data-s="' + i + "-" + s + '"');
                        return kachel(fm.serienName(x.name), serienUnter(x), x.bild, "s" + i, s, 352, 198).replace('class="tile"', 'class="tile" data-s="' + i + "-" + s + '"');
                    }).join("") + "</div></div>";
            }).join("");
            app.bilderLaden(e);
        }
        function zeichneFokus() {
            document.querySelectorAll("#tastatur .taste.f, #ergebnisse .f").forEach(function (x) { x.classList.remove("f"); });
            var f = feld();
            if (f && f.value !== app.sucheText) f.value = app.sucheText;
            if (z.bereich === "tasten") { var k = document.querySelector('[data-t="' + z.r + "-" + z.c + '"]'); if (k) k.classList.add("f"); }
            else {
                var el = document.querySelector('[data-s="' + z.er + "-" + z.ei + '"]');
                if (el) el.classList.add("f");
                var rh = document.querySelector('[data-sreihe="' + z.er + '"]'), b = reihen[z.er].art === "film" ? 210 : 352;
                versatz[z.er] = F.fokus.versatz(versatz[z.er] || 0, z.ei, b, 24, 1920 - 900 - 96);
                if (rh) rh.style.transform = "translateX(" + (-versatz[z.er]) + "px)";
            }
        }
        function spalteNach(r, alt) {
            var c0 = TASTEN[z.r][alt].c0, zeile = TASTEN[r];
            for (var i = 0; i < zeile.length; i++) if (c0 >= zeile[i].c0 && c0 < zeile[i].c0 + zeile[i].w) return i;
            return zeile.length - 1;
        }
        function druecke(k) {
            if (k.aktion === "loeschen") app.sucheText = app.sucheText.slice(0, -1);
            else if (k.aktion === "ime") { var f = feld(); f.value = app.sucheText; f.focus(); return; }
            else if (app.sucheText.length < 60) app.sucheText += k.wert;
            ergebnisse();
        }
        ansicht.fokusAnzeigen = function () {
            if (!document.getElementById("ergebnisse").children.length) {
                ergebnisse();
                feld().addEventListener("input", function () { app.sucheText = feld().value; ergebnisse(); });
            }
            zeichneFokus();
        };
        ansicht.imeFertig = function () { app.sucheText = feld().value; ergebnisse(); z.bereich = "tasten"; zeichneFokus(); };
        ansicht.laengen = function () { return [1]; };
        ansicht.taste = function (r) {
            if (z.bereich === "tasten") {
                if (r === "oben") { if (z.r === 0) return "nav"; z.c = spalteNach(z.r - 1, z.c); z.r--; }
                else if (r === "unten") { if (z.r < TASTEN.length - 1) { z.c = spalteNach(z.r + 1, z.c); z.r++; } }
                else if (r === "links") { if (z.c > 0) z.c--; }
                else if (r === "rechts") { if (z.c < TASTEN[z.r].length - 1) z.c++; else if (reihen.length) { z.bereich = "ergebnisse"; z.er = 0; z.ei = 0; } }
                else if (r === "ok") druecke(TASTEN[z.r][z.c]);
                else return false;
            } else {
                var rh = reihen[z.er];
                if (r === "links") { if (z.ei > 0) z.ei--; else z.bereich = "tasten"; }
                else if (r === "rechts") { if (z.ei < rh.items.length - 1) z.ei++; }
                else if (r === "oben") { if (z.er > 0) { z.er--; z.ei = Math.min(z.ei, reihen[z.er].items.length - 1); } else return "nav"; }
                else if (r === "unten") { if (z.er < reihen.length - 1) { z.er++; z.ei = Math.min(z.ei, reihen[z.er].items.length - 1); } }
                else if (r === "ok") {
                    var x = rh.items[z.ei];
                    if (rh.art === "film") app.oeffne("filmdetails", { film: x }); else app.oeffne("serie", { serie: x });
                    return true;
                } else return false;
            }
            if (z.bereich === "ergebnisse" && !reihen.length) z.bereich = "tasten";
            zeichneFokus();
            return true;
        };
        return ansicht;
    };

    /* ---------- Meine Liste ---------- */
    A.liste = function (app) {
        var m = app.modell, ansicht = { modus: "zeilen", nav: 4 };
        var filme = [], serien = [], fehlen = 0;
        app.meineListe.forEach(function (e) {
            if (e.art === "film") { var x = F.modell.findeEintrag(m, e.schluessel); if (x && x.art === "film") filme.push(x.film); else fehlen++; }
            else { var se = m.serien.filter(function (s) { return serienSchluessel(s) === e.schluessel; })[0]; if (se) serien.push(se); else fehlen++; }
        });
        var kopf = '<div class="fx-r16" style="position:absolute;left:96px;top:150px;right:96px;display:flex;align-items:center;"><div style="font-size:52px;font-weight:800;margin-right:20px">Meine Liste</div>' +
            '<span class="chip">Zuletzt gemerkt zuerst</span><span style="font-size:23px;color:#a9a9b3;margin-left:auto">' + fm.mehrzahl(filme.length, "Film", "Filme") + " · " + fm.mehrzahl(serien.length, "Serie", "Serien") +
            (fehlen ? " · " + fehlen + " auf nicht angeschlossener Platte" : "") + "</span></div>";
        if (!filme.length && !serien.length) {
            ansicht.html = kopf + leer(app.meineListe.length ? "Gemerkte Titel sind gerade nicht verfügbar" : "Noch nichts gemerkt",
                app.meineListe.length ? "Die gemerkten Titel liegen auf einer Platte, die gerade nicht angeschlossen ist." : "In den Details eines Films oder einer Serie „＋ Meine Liste“ wählen – der Titel erscheint dann hier.").replace('class="leer"', 'class="leer" style="top:300px"');
            ansicht.laengen = function () { return []; };
            return ansicht;
        }
        var reihen = [];
        if (filme.length) reihen.push({ titel: "Filme", art: "film", items: filme });
        if (serien.length) reihen.push({ titel: "Serien", art: "serie", items: serien });
        ansicht.html = kopf + '<div class="zeilen" id="zeilen" style="top:250px">' + reihen.map(function (rh, i) {
            return '<div class="zeile" data-zeile="' + i + '"><div class="rowlabel">' + h(rh.titel) + " <small>" + rh.items.length + '</small></div><div class="reihe" data-reihe="' + i + '">' +
                rh.items.map(function (x, s) {
                    if (rh.art === "film") { var v = verlaufFuer(app, x.schluessel); return poster(Object.assign({}, x, { fortschritt: v && !(v.dauer && v.position / v.dauer > 0.95) ? prozent(v) : 0 }), i, s); }
                    return kachel(fm.serienName(x.name), serienUnter(x), x.bild, i, s, 384, 216);
                }).join("") + "</div></div>";
        }).join("") + "</div>" +
            '<div class="keys"><span><span class="key">OK</span>Öffnen</span><span>Entfernen: in den Details „✓ In Meiner Liste“ wählen</span></div>';
        ansicht.laengen = function () { return reihen.map(function (r) { return r.items.length; }); };
        ansicht.aktion = function (z, s) { var x = reihen[z].items[s]; if (reihen[z].art === "film") app.oeffne("filmdetails", { film: x }); else app.oeffne("serie", { serie: x }); };
        ansicht.nachFokus = function (z, s) { zeilenScroll(ansicht, z, s, reihen[z].art === "film" ? 210 : 408, 24); };
        return ansicht;
    };

    window.FATV.ansichten = A;
}());
