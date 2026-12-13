/* FilmArchiv TV – MP4-Parser, NUR LESEND.
 * leser: { groesse: Zahl, lies(offset, laenge) -> Uint8Array } (synchron; Tizen FileHandle bzw. Node fs im Modus "r").
 * Liefert Video-Info der HAUPTVIDEOSPUR (nie Titelbild/MJPEG), Dauer, Tags und eingebettetes Titelbild (covr). */
(function () {
    "use strict";
    var BILD_CODECS = ["jpeg", "mjpa", "mjpb", "png ", "mjp2"];
    var MAX_MOOV = 64 * 1024 * 1024;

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

    /** analysiere(leser, {cover: bool}) -> { video, dauer, tags, cover: {mime, bytes}|null, fehler } */
    function analysiere(leser, optionen) {
        optionen = optionen || {};
        var erg = { video: null, audio: [], dauer: null, tags: {}, cover: null, fehler: null };
        var boxen = obersteBoxen(leser);
        var m = null;
        for (var i = 0; i < boxen.length; i++) if (boxen[i].typ === "moov") m = boxen[i];
        if (!m) { erg.fehler = "kein moov"; return erg; }
        if (m.groesse > MAX_MOOV) { erg.fehler = "moov zu groß"; return erg; }
        var b = leser.lies(m.start, m.groesse);
        var moov = { inhalt: m.kopf, ende: b.length };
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

    var api = { analysiere: analysiere, obersteBoxen: obersteBoxen, hauptvideo: hauptvideo };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.mp4 = api; }
    if (typeof module !== "undefined" && module.exports) module.exports = api;
}());
