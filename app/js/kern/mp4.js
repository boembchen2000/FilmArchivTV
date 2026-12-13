/* FilmArchiv TV – MP4-Parser, NUR LESEND.
 * leser: { groesse: Zahl, lies(offset, laenge) -> Uint8Array } (synchron; Tizen FileHandle bzw. Node fs im Modus "r").
 * Liefert Video-Info der HAUPTVIDEOSPUR (nie Titelbild/MJPEG), Dauer, Tags und eingebettetes Titelbild (covr). */
(function () {
    "use strict";
    var BILD_CODECS = ["jpeg", "mjpa", "mjpb", "png ", "mjp2"];
    var MAX_MOOV = 64 * 1024 * 1024;
    var VOLL_BIS = 512 * 1024;          // moov bis zu dieser Größe wird am Stück gelesen (wenige Zugriffe), größere nur gezielt
    var FENSTER = 16 * 1024;            // Vorauslesen beim gezielten Lesen: Kopfzeilen benachbarter Boxen kommen aus einem Zugriff
    var MAX_BLATT = 4 * 1024 * 1024;    // Obergrenze für eine einzelne Detailbox (tkhd, mdhd, hdlr, stsd) beim gezielten Lesen

    function u32(b, o) { return ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3]; }
    function u16(b, o) { return (b[o] << 8) + b[o + 1]; }
    function typ(b, o) { return String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]); }

    /** Oberste Boxen per Sprung über Kopfzeilen finden (moov liegt bei vielen Dateien am Ende). */
    function obersteBoxen(leser) {
        var liste = [], pos = 0, n = 0;
        while (pos + 8 <= leser.groesse && n++ < 10000) {
            var k = leser.lies(pos, 16);
            if (k.length < 8) break;
            var groesse = u32(k, 0), t = typ(k, 4), kopf = 8;
            if (groesse === 1) { groesse = u32(k, 8) * 4294967296 + u32(k, 12); kopf = 16; }
            else if (groesse === 0) groesse = leser.groesse - pos;
            if (groesse < kopf) break;
            liste.push({ typ: t, start: pos, groesse: groesse, kopf: kopf });
            pos += groesse;
        }
        return liste;
    }

    function kinder(b, start, ende) {
        var out = [], p = start;
        while (p + 8 <= ende) {
            var g = u32(b, p), t = typ(b, p + 4), kopf = 8;
            if (g === 1) { g = u32(b, p + 8) * 4294967296 + u32(b, p + 12); kopf = 16; }
            else if (g === 0) g = ende - p;
            if (g < kopf || p + g > ende) break;
            out.push({ typ: t, start: p, inhalt: p + kopf, ende: p + g });
            p += g;
        }
        return out;
    }
    function finde(b, box, t) { var k = kinder(b, box.inhalt, box.ende); for (var i = 0; i < k.length; i++) if (k[i].typ === t) return k[i]; return null; }
    function pfad(b, box, teile) { var x = box; for (var i = 0; x && i < teile.length; i++) x = finde(b, x, teile[i]); return x; }

    function spur(b, trak) {
        var info = { handler: null, codec: null, breite: 0, hoehe: 0, parH: 1, parV: 1, dauer: null, aktiv: true, anzeigeBreite: 0, anzeigeHoehe: 0 };
        var tkhd = finde(b, trak, "tkhd");
        if (tkhd) {
            var v = b[tkhd.inhalt], fl = b[tkhd.inhalt + 3];
            info.aktiv = (fl & 1) === 1;
            var wo = tkhd.inhalt + (v === 1 ? 88 : 76);
            info.anzeigeBreite = u32(b, wo) / 65536; info.anzeigeHoehe = u32(b, wo + 4) / 65536;
        }
        var mdia = finde(b, trak, "mdia");
        if (!mdia) return info;
        var mdhd = finde(b, mdia, "mdhd");
        if (mdhd) {
            var mv = b[mdhd.inhalt];
            var ts = mv === 1 ? u32(b, mdhd.inhalt + 20) : u32(b, mdhd.inhalt + 12);
            var d = mv === 1 ? u32(b, mdhd.inhalt + 24) * 4294967296 + u32(b, mdhd.inhalt + 28) : u32(b, mdhd.inhalt + 16);
            if (ts) info.dauer = d / ts;
        }
        var hdlr = finde(b, mdia, "hdlr");
        if (hdlr) info.handler = typ(b, hdlr.inhalt + 8);
        var stsd = pfad(b, mdia, ["minf", "stbl", "stsd"]);
        if (stsd && u32(b, stsd.inhalt + 4) > 0) {
            var e = stsd.inhalt + 8, eg = u32(b, e);
            info.codec = typ(b, e + 4);
            if (info.handler === "vide" && eg >= 86) {
                info.breite = u16(b, e + 32); info.hoehe = u16(b, e + 34);
                var unter = kinder(b, e + 86, e + eg);
                for (var i = 0; i < unter.length; i++) if (unter[i].typ === "pasp") {
                    info.parH = u32(b, unter[i].inhalt) || 1; info.parV = u32(b, unter[i].inhalt + 4) || 1;
                }
            }
        }
        return info;
    }

    function ggt(a, b) { while (b) { var t = b; b = a % b; a = t; } return a; }

    /** Hauptvideospur: Handler "vide", kein Bild-Codec, aktiv bevorzugt, größte Fläche. */
    function hauptvideo(spuren) {
        var kand = spuren.filter(function (s) { return s.handler === "vide" && BILD_CODECS.indexOf(s.codec) < 0 && s.breite > 0; });
        kand.sort(function (a, b) { return (b.aktiv - a.aktiv) || (b.breite * b.hoehe - a.breite * a.hoehe); });
        var s = kand[0];
        if (!s) return null;
        var bw = s.breite * s.parH, bh = s.hoehe * s.parV, g = ggt(bw, bh) || 1;
        return { codec: s.codec, breite: s.breite, hoehe: s.hoehe, par: s.parH + ":" + s.parV,
                 dar: (bw / g) + ":" + (bh / g), seitenverhaeltnis: bw / bh, dauer: s.dauer };
    }

    function tagText(b, box) {
        var d = finde(b, box, "data");
        if (!d) return null;
        var art = u32(b, d.inhalt) & 0xffffff, roh = b.subarray(d.inhalt + 8, d.ende);
        if (art === 1) return new TextDecoder("utf-8").decode(roh);
        if (art === 21 || art === 0) return roh.length >= 4 ? u32(roh, 0) : (roh.length ? roh[roh.length - 1] : null);
        return null;
    }

    function ilst(b, moov) {
        var udta = finde(b, moov, "udta");
        if (!udta) return null;
        var meta = finde(b, udta, "meta");
        if (!meta) return null;
        // meta ist im ISO-Format eine FullBox (4 Byte Version/Flags), bei QuickTime nicht
        var start = (u32(b, meta.inhalt) === 0) ? meta.inhalt + 4 : meta.inhalt;
        var k = kinder(b, start, meta.ende);
        for (var i = 0; i < k.length; i++) if (k[i].typ === "ilst") return k[i];
        return null;
    }


    // ---- Gezieltes Lesen großer moov-Boxen -------------------------------------------------------------------------------------------
    // Die Sprungtabellen (stts, stsz, stco, co64, ctts, stss …) machen moov bei langen Filmen bis zu mehreren MB groß, werden aber für
    // Codec, Auflösung, Bildformat, Dauer, Tags und Titelbild nicht gebraucht. Statt sie zu lesen, werden nur die Boxköpfe gelesen
    // (Sprung über die Tabellen) und die benötigten Boxen (mvhd, tkhd, mdhd, hdlr, stsd, udta/meta/ilst) in ein schlankes
    // Ersatz-moov kopiert. Dieses wird von demselben Code ausgewertet wie ein ganz gelesenes moov: gleiches Ergebnis.

    /** Lesefenster: liest mindestens FENSTER Bytes im Voraus und beantwortet nahe Folgezugriffe aus dem Speicher. */
    function fenster(leser) {
        var start = 0, puffer = null, bisDateiende = false;
        return {
            lies: function (o, l) {
                if (puffer && o >= start && (o + l <= start + puffer.length || (bisDateiende && o <= start + puffer.length))) {
                    return puffer.subarray(o - start, Math.min(o - start + l, puffer.length));
                }
                if (l > FENSTER) { puffer = null; return leser.lies(o, l); }   // große Zugriffe (z. B. Titelbild) werden nicht zwischengespeichert
                var will = Math.max(0, Math.min(FENSTER, leser.groesse - o));
                var b = leser.lies(o, Math.max(l, will));
                start = o; puffer = b; bisDateiende = o + Math.max(l, will) >= leser.groesse || b.length < Math.max(l, will);
                return b.subarray(0, Math.min(l, b.length));
            }
        };
    }

    /** Kopf der Box an Position pos innerhalb von [pos, ende): wie kinder(), aber mit absoluten Dateipositionen. */
    function kopfBei(w, pos, ende) {
        if (pos + 8 > ende) return null;
        var k = w.lies(pos, 16);
        if (k.length < 8) return null;
        var g = u32(k, 0), t = typ(k, 4), kopf = 8;
        if (g === 1) { if (k.length < 16) return null; g = u32(k, 8) * 4294967296 + u32(k, 12); kopf = 16; }
        else if (g === 0) g = ende - pos;
        if (g < kopf || pos + g > ende) return null;
        return { typ: t, start: pos, inhalt: pos + kopf, ende: pos + g };
    }
    /** Erste Box vom Typ t ab Position p bis ende (wie finde()). */
    function findeAb(w, p, ende, t) {
        var n = 0, k;
        while (n++ < 10000 && (k = kopfBei(w, p, ende))) { if (k.typ === t) return k; p = k.ende; }
        return null;
    }
    function inhaltKopie(w, box, max) {
        var l = box.ende - box.inhalt;
        if (l > max) return null;
        return l > 0 ? w.lies(box.inhalt, l).slice() : new Uint8Array(0);
    }
    function kasten(t, teile) {
        var n = 8, i, o = 8;
        for (i = 0; i < teile.length; i++) n += teile[i].length;
        var r = new Uint8Array(n);
        r[0] = (n >>> 24) & 255; r[1] = (n >>> 16) & 255; r[2] = (n >>> 8) & 255; r[3] = n & 255;
        for (i = 0; i < 4; i++) r[4 + i] = t.charCodeAt(i);
        for (i = 0; i < teile.length; i++) { r.set(teile[i], o); o += teile[i].length; }
        return r;
    }
    function blatt(w, box, t, max) {
        var c = inhaltKopie(w, box, max);
        return c ? kasten(t, [c]) : null;
    }
    function schlankTrak(w, trak) {
        var teile = [], tkhd = findeAb(w, trak.inhalt, trak.ende, "tkhd"), mdia = findeAb(w, trak.inhalt, trak.ende, "mdia"), x;
        if (tkhd && (x = blatt(w, tkhd, "tkhd", MAX_BLATT))) teile.push(x);
        if (mdia) {
            var m = [], mdhd = findeAb(w, mdia.inhalt, mdia.ende, "mdhd"), hdlr = findeAb(w, mdia.inhalt, mdia.ende, "hdlr"),
                minf = findeAb(w, mdia.inhalt, mdia.ende, "minf");
            if (mdhd && (x = blatt(w, mdhd, "mdhd", MAX_BLATT))) m.push(x);
            if (hdlr && (x = blatt(w, hdlr, "hdlr", MAX_BLATT))) m.push(x);
            var stbl = minf && findeAb(w, minf.inhalt, minf.ende, "stbl");
            var stsd = stbl && findeAb(w, stbl.inhalt, stbl.ende, "stsd");
            if (stsd && (x = blatt(w, stsd, "stsd", MAX_BLATT))) m.push(kasten("minf", [kasten("stbl", [x])]));
            teile.push(kasten("mdia", m));
        }
        return kasten("trak", teile);
    }
    /** udta/meta/ilst vollständig (inkl. covr); meta mit oder ohne Versionsfeld wie in ilst(). */
    function schlankUdta(w, udta) {
        var meta = findeAb(w, udta.inhalt, udta.ende, "meta");
        if (!meta) return null;
        var v = w.lies(meta.inhalt, 4), mitVersion = v.length >= 4 && u32(v, 0) === 0;
        var il = findeAb(w, mitVersion ? meta.inhalt + 4 : meta.inhalt, meta.ende, "ilst");
        if (!il) return null;
        var c = inhaltKopie(w, il, 1024 * 1024 * 1024);
        if (!c) return null;
        return kasten("udta", [kasten("meta", [mitVersion ? new Uint8Array(4) : new Uint8Array(0), kasten("ilst", [c])])]);
    }
    /** Ersatz-moov mit nur den benötigten Boxen (Boxköpfe 8 Byte, Inhalte unverändert). m: oberste moov-Box aus obersteBoxen(). */
    function schlankesMoov(leser, m) {
        var w = fenster(leser), ende = Math.min(m.start + m.groesse, leser.groesse);
        var teile = [], p = m.start + m.kopf, n = 0, k, x, mvhdDa = false, udtaDa = false;
        while (n++ < 10000 && (k = kopfBei(w, p, ende))) {
            p = k.ende;
            if (k.typ === "mvhd" && !mvhdDa) { mvhdDa = true; if ((x = blatt(w, k, "mvhd", MAX_BLATT))) teile.push(x); }
            else if (k.typ === "trak") teile.push(schlankTrak(w, k));
            else if (k.typ === "udta" && !udtaDa) { udtaDa = true; if ((x = schlankUdta(w, k))) teile.push(x); }
        }
        return kasten("moov", teile);
    }

    /** analysiere(leser, {cover: bool, vollBis: Bytes}) -> { video, dauer, tags, cover: {mime, bytes}|null, fehler } */
    function analysiere(leser, optionen) {
        optionen = optionen || {};
        var erg = { video: null, audio: [], dauer: null, tags: {}, cover: null, fehler: null };
        var boxen = obersteBoxen(leser);
        var m = null;
        for (var i = 0; i < boxen.length; i++) if (boxen[i].typ === "moov") m = boxen[i];
        if (!m) { erg.fehler = "kein moov"; return erg; }
        var b, moov;
        if (m.groesse <= (optionen.vollBis >= 0 ? optionen.vollBis : VOLL_BIS)) {      // kleines moov: ein Zugriff, wie bisher
            if (m.groesse > MAX_MOOV) { erg.fehler = "moov zu groß"; return erg; }
            b = leser.lies(m.start, m.groesse);
            moov = { inhalt: m.kopf, ende: b.length };
        } else {                                                                     // großes moov: nur die benötigten Boxen lesen
            b = schlankesMoov(leser, m);
            moov = { inhalt: 8, ende: b.length };
        }
        var spuren = kinder(b, moov.inhalt, moov.ende).filter(function (x) { return x.typ === "trak"; }).map(function (t) { return spur(b, t); });
        erg.video = hauptvideo(spuren);
        erg.audio = spuren.filter(function (x) { return x.handler === "soun" && x.codec; }).map(function (x) { return x.codec; });
        var mvhd = finde(b, moov, "mvhd");
        if (mvhd) {
            var v = b[mvhd.inhalt];
            var ts = v === 1 ? u32(b, mvhd.inhalt + 20) : u32(b, mvhd.inhalt + 12);
            var d = v === 1 ? u32(b, mvhd.inhalt + 24) * 4294967296 + u32(b, mvhd.inhalt + 28) : u32(b, mvhd.inhalt + 16);
            if (ts) erg.dauer = d / ts;
        }
        var liste = ilst(b, moov);
        if (liste) {
            kinder(b, liste.inhalt, liste.ende).forEach(function (t) {
                if (t.typ === "\u00a9nam") erg.tags.titel = tagText(b, t);
                else if (t.typ === "tvsh") erg.tags.serie = tagText(b, t);
                else if (t.typ === "tvsn") erg.tags.staffel = tagText(b, t);
                else if (t.typ === "tves") erg.tags.folge = tagText(b, t);
                else if (t.typ === "covr" && optionen.cover !== false && !erg.cover) {
                    var d2 = finde(b, t, "data");
                    if (d2) {
                        var art = u32(b, d2.inhalt) & 0xffffff;
                        var bytes = b.slice(d2.inhalt + 8, d2.ende);
                        var mime = art === 14 || (bytes[0] === 0x89 && bytes[1] === 0x50) ? "image/png" : "image/jpeg";
                        erg.cover = { mime: mime, bytes: bytes };
                    }
                }
            });
        }
        return erg;
    }

    var api = { analysiere: analysiere, obersteBoxen: obersteBoxen, hauptvideo: hauptvideo, VOLL_BIS: VOLL_BIS };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.mp4 = api; }
    if (typeof module !== "undefined" && module.exports) module.exports = api;
}());
