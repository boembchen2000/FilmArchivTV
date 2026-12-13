// Baut kleine, gültige MP4-Strukturen für Tests (nur im Speicher).
"use strict";
function box(typ, ...teile) {
    const inhalt = Buffer.concat(teile.map(t => Buffer.isBuffer(t) ? t : Buffer.from(t)));
    const k = Buffer.alloc(8); k.writeUInt32BE(8 + inhalt.length, 0); k.write(typ, 4, "latin1");
    return Buffer.concat([k, inhalt]);
}
function u32(...z) { const b = Buffer.alloc(4 * z.length); z.forEach((v, i) => b.writeUInt32BE(v >>> 0, 4 * i)); return b; }
function u16(...z) { const b = Buffer.alloc(2 * z.length); z.forEach((v, i) => b.writeUInt16BE(v, 2 * i)); return b; }
function nullen(n) { return Buffer.alloc(n); }
function tkhd(breite, hoehe, aktiv) { return box("tkhd", u32(aktiv ? 1 : 0), nullen(72), u32(breite * 65536, hoehe * 65536)); }
function trak({ handler, codec, breite = 0, hoehe = 0, pasp, aktiv = true, ts = 25, dauer = 0 }) {
    const eintragKinder = pasp ? box("pasp", u32(pasp[0], pasp[1])) : Buffer.alloc(0);
    const eintrag = handler === "vide"
        ? box(codec, nullen(6), u16(1), nullen(16), u16(breite, hoehe), u32(0x00480000, 0x00480000, 0), u16(1), nullen(32), u16(24, 0xffff), eintragKinder)
        : box(codec, nullen(6), u16(1), nullen(20));
    return box("trak", tkhd(breite, hoehe, aktiv),
        box("mdia", box("mdhd", u32(0, 0, 0, ts, dauer), u32(0)),
            box("hdlr", u32(0, 0), Buffer.from(handler, "latin1"), nullen(12), Buffer.from("x\0")),
            box("minf", box("stbl", box("stsd", u32(0, 1), eintrag)))));
}
function datenBox(art, nutz) { return box("data", u32(art, 0), nutz); }
function mp4({ spuren, titel, cover, coverArt = 13, moovAmEnde = true, dauer = 100 }) {
    const tags = [];
    if (titel) tags.push(box("\u00a9nam", datenBox(1, Buffer.from(titel, "utf8"))));
    if (cover) tags.push(box("covr", datenBox(coverArt, cover)));
    const udta = tags.length ? box("udta", box("meta", u32(0), box("hdlr", u32(0, 0), Buffer.from("mdir"), nullen(12), Buffer.from("\0")), box("ilst", ...tags))) : Buffer.alloc(0);
    const moov = box("moov", box("mvhd", u32(0, 0, 0, 1000, dauer * 1000), nullen(80)), ...spuren.map(trak), udta);
    const ftyp = box("ftyp", Buffer.from("isom"), u32(512), Buffer.from("isomavc1"));
    const mdat = box("mdat", Buffer.alloc(5000, 7));
    return moovAmEnde ? Buffer.concat([ftyp, mdat, moov]) : Buffer.concat([ftyp, moov, mdat]);
}
function leserAus(buf) { return { groesse: buf.length, lies: (o, l) => new Uint8Array(buf.subarray(o, Math.min(buf.length, o + l))) }; }
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]);
module.exports = { mp4, leserAus, JPEG };
