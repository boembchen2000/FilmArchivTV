// Baut MP4-Strukturen mit großen Sprungtabellen und allen Varianten der Boxanordnung (nur im Speicher) – für den Vergleich
// "ganzes moov lesen" gegen "gezielt lesen".
"use strict";
function u32(...z) { const b = Buffer.alloc(4 * z.length); z.forEach((v, i) => b.writeUInt32BE(v >>> 0, 4 * i)); return b; }
function u16(...z) { const b = Buffer.alloc(2 * z.length); z.forEach((v, i) => b.writeUInt16BE(v, 2 * i)); return b; }
const nullen = (n) => Buffer.alloc(n);
function cat(teile) { return Buffer.concat(teile.map((t) => (Buffer.isBuffer(t) ? t : Buffer.from(t)))); }
function box(typ, ...teile) { const i = cat(teile), k = Buffer.alloc(8); k.writeUInt32BE(8 + i.length, 0); k.write(typ, 4, "latin1"); return Buffer.concat([k, i]); }
function box64(typ, ...teile) { const i = cat(teile), k = Buffer.alloc(16); k.writeUInt32BE(1, 0); k.write(typ, 4, "latin1"); k.writeUInt32BE(0, 8); k.writeUInt32BE(16 + i.length, 12); return Buffer.concat([k, i]); }
function box0(typ, ...teile) { const i = cat(teile), k = Buffer.alloc(8); k.writeUInt32BE(0, 0); k.write(typ, 4, "latin1"); return Buffer.concat([k, i]); }

function tkhd(breite, hoehe, aktiv, v1) {
    if (!v1) return box("tkhd", u32(aktiv ? 1 : 0), nullen(72), u32(breite * 65536, hoehe * 65536));
    return box("tkhd", u32(0x01000000 | (aktiv ? 1 : 0)), nullen(84), u32(breite * 65536, hoehe * 65536));
}
function mdhd(ts, dauer, v1) {
    if (!v1) return box("mdhd", u32(0, 0, 0, ts, dauer), u32(0));
    return box("mdhd", u32(0x01000000, 0, 0, 0, 0, ts, Math.floor(dauer / 4294967296), dauer >>> 0), u32(0));
}
function mvhd(ts, dauer, v1) {
    if (!v1) return box("mvhd", u32(0, 0, 0, ts, dauer), nullen(80));
    return box("mvhd", u32(0x01000000, 0, 0, 0, 0, ts, 0, dauer), nullen(80));
}
/** tabelle: Anzahl Füllbytes je Sprungtabelle (stts, stsz, stco, ctts, stss), tabelleVorn: Tabellen vor stsd statt danach. */
function trak(o) {
    const pasp = o.pasp ? box("pasp", u32(o.pasp[0], o.pasp[1])) : Buffer.alloc(0);
    const eintrag = o.handler === "vide"
        ? box(o.codec, nullen(6), u16(1), nullen(16), u16(o.breite || 0, o.hoehe || 0), u32(0x00480000, 0x00480000, 0), u16(1), nullen(32), u16(24, 0xffff), pasp)
        : box(o.codec, nullen(6), u16(1), nullen(20));
    const stsd = box("stsd", u32(0, 1), eintrag);
    const tab = o.tabelle ? ["stts", "stsz", "stco", "ctts", "stss"].map((t) => box(t, u32(0, 0), Buffer.alloc(o.tabelle, 9))) : [];
    const stblKinder = o.tabelleVorn ? [...tab, stsd] : [stsd, ...tab];
    const dinf = box("dinf", box("dref", u32(0, 1), box("url ", u32(1))));
    return box("trak", tkhd(o.breite || 0, o.hoehe || 0, o.aktiv !== false, o.v1), box("edts", box("elst", u32(0, 0))),
        box("mdia", mdhd(o.ts || 25, o.dauer || 0, o.v1), box("hdlr", u32(0, 0), Buffer.from(o.handler, "latin1"), nullen(12), Buffer.from("x\0")),
            box("minf", box("vmhd", u32(1), nullen(8)), dinf, box("stbl", ...stblKinder))));
}
function daten(art, nutz) { return box("data", u32(art, 0), nutz); }
function ganz(n) { const b = Buffer.alloc(4); b.writeUInt32BE(n, 0); return b; }
/**
 * o: { spuren, titel, serie, staffel, folge, cover, coverArt, moovAmEnde, meta: "iso"|"qt", moovKopf: "normal"|"64"|"null" (null = Größe 0, nur wenn moov am Ende),
 *      dauer, v1, vorUdta: Füll-Box vor udta, udtaFuell: Bytes in udta vor meta, spurUdta }
 */
function mp4(o) {
    const tags = [];
    if (o.titel) tags.push(box("\u00a9nam", daten(1, Buffer.from(o.titel, "utf8"))));
    if (o.serie) tags.push(box("tvsh", daten(1, Buffer.from(o.serie, "utf8"))));
    if (o.staffel) tags.push(box("tvsn", daten(21, ganz(o.staffel))));
    if (o.folge) tags.push(box("tves", daten(21, ganz(o.folge))));
    if (o.cover) tags.push(box("covr", daten(o.coverArt || 13, o.cover)));
    const hd = box("hdlr", u32(0, 0), Buffer.from("mdir"), nullen(12), Buffer.from("\0"));
    const meta = tags.length ? box("meta", ...(o.meta === "qt" ? [] : [u32(0)]), hd, box("ilst", ...tags)) : null;
    const udta = meta ? box("udta", o.udtaFuell ? box("free", Buffer.alloc(o.udtaFuell, 1)) : Buffer.alloc(0), meta) : Buffer.alloc(0);
    const spuren = o.spuren.map((s) => trak(Object.assign({ v1: o.v1 }, s)));
    const kinder = [mvhd(1000, (o.dauer || 100) * 1000, o.v1), ...(o.vorUdta ? [box("free", Buffer.alloc(o.vorUdta, 2))] : []), ...spuren, udta];
    const k = o.moovKopf || "normal";
    const moov = (k === "64" ? box64 : k === "null" ? box0 : box)("moov", ...kinder);
    const ftyp = box("ftyp", Buffer.from("isom"), u32(512), Buffer.from("isomavc1"));
    const mdat = box("mdat", Buffer.alloc(5000, 7));
    return o.moovAmEnde === false ? Buffer.concat([ftyp, moov, mdat]) : Buffer.concat([ftyp, mdat, moov]);
}
/** Leser mit Zähler: stat.zugriffe, stat.bytes (tatsächlich gelieferte Bytes). */
function zaehlend(buf, stat) {
    return { groesse: buf.length, lies: (o, l) => { const s = buf.subarray(o, Math.min(buf.length, o + l)); stat.zugriffe++; stat.bytes += s.length; return new Uint8Array(s); } };
}
module.exports = { mp4, zaehlend, box, u32 };
