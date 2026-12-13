"use strict";
// P-010: Einlesen beschleunigen ohne Fingerabdruck – (1) gezieltes Lesen großer moov-Boxen (mp4.js) liefert dasselbe Ergebnis wie das ganze moov,
// (2) wiederverwendete Dateien werden nicht erneut gelesen, "audio" bleibt erhalten, Statuszeile zeigt "wiederverwendet X".
const test = require("node:test");
const assert = require("node:assert");
const mp4mod = require("../app/js/kern/mp4.js");
const katalog = require("../app/js/kern/katalog.js");
const speicher = require("../app/js/kern/speicher.js");
const tizenquelle = require("../app/js/kern/tizenquelle.js");
const { einlesen } = require("../app/js/kern/einlesen.js");
const mockfs = require("./hilfen/mockfs.js");
const { mp4: baue, zaehlend } = require("./hilfen/mp4gross.js");
const { mp4: einfach } = require("./hilfen/mp4bau.js");

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(40, 5)]);
const GROSSES_COVER = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300000, 3), Buffer.from([0xff, 0xd9])]);

function leser(buf) { return { groesse: buf.length, lies: (o, l) => new Uint8Array(buf.subarray(o, Math.min(buf.length, o + l))) }; }
function norm(r) {
    return JSON.stringify(Object.assign({}, r, { cover: r.cover ? { mime: r.cover.mime, hex: Buffer.from(r.cover.bytes).toString("hex") } : null }));
}
function beide(buf) {
    const alt = mp4mod.analysiere(leser(buf), { cover: true, vollBis: Infinity });   // bisheriges Verhalten: ganzes moov
    const neu = mp4mod.analysiere(leser(buf), { cover: true, vollBis: 0 });          // immer gezielt
    return { alt, neu };
}

const SPUREN = {
    film: [{ handler: "vide", codec: "jpeg", breite: 160, hoehe: 226 }, { handler: "vide", codec: "avc1", breite: 1280, hoehe: 720, dauer: 7166900, ts: 1000, pasp: [1, 1] }, { handler: "soun", codec: "mp4a" }, { handler: "soun", codec: "ac-3" }],
    hevc: [{ handler: "vide", codec: "hev1", breite: 1920, hoehe: 1080, dauer: 2500000, ts: 1000, pasp: [64, 45] }, { handler: "soun", codec: "mp4a" }],
    nurTon: [{ handler: "soun", codec: "mp4a" }],
    inaktiv: [{ handler: "vide", codec: "avc1", breite: 640, hoehe: 360, aktiv: false }, { handler: "vide", codec: "avc1", breite: 1280, hoehe: 720 }]
};

test("Vergleich ganzes moov gegen gezieltes Lesen: Matrix aus Boxanordnung, Kopfformen, meta-Varianten, Versionen und Tabellengrößen", () => {
    let n = 0;
    for (const spuren of Object.keys(SPUREN)) for (const moovAmEnde of [true, false]) for (const moovKopf of ["normal", "64", "null"])
        for (const meta of ["iso", "qt"]) for (const tabelle of [0, 5000, 200000]) for (const v1 of [false, true]) for (const cover of [null, JPEG, PNG, GROSSES_COVER]) {
            if (moovKopf === "null" && !moovAmEnde) continue;           // Größe 0 = bis Dateiende: nur als letzte Box sinnvoll
            const tabelleVorn = tabelle === 5000;
            const buf = baue({ spuren: SPUREN[spuren].map((s) => Object.assign({ tabelle, tabelleVorn }, s)), titel: "Ärger im Paradies", serie: "Serie X", staffel: 2, folge: 7,
                cover, coverArt: cover === PNG ? 14 : 13, moovAmEnde, moovKopf, meta, v1, dauer: 5400, vorUdta: tabelle ? 70000 : 0, udtaFuell: tabelle ? 100000 : 0 });
            const { alt, neu } = beide(buf);
            assert.strictEqual(norm(neu), norm(alt), [spuren, moovAmEnde, moovKopf, meta, tabelle, v1, cover && cover.length].join(" / "));
            if (spuren !== "nurTon") assert.ok(alt.video, "Testdatei enthält eine Hauptvideospur");
            n++;
        }
    assert.ok(n >= 500, "Matrix hat " + n + " Fälle");
});

test("Vergleich: Wert-Stichprobe (Codec, Maße, Bildformat, Dauer, Ton, Tags, Titelbild) stimmt mit den Erwartungen überein", () => {
    const buf = baue({ spuren: SPUREN.film.map((s) => Object.assign({ tabelle: 300000 }, s)), titel: "Das Vermächtnis", serie: "S", staffel: 3, folge: 9, cover: JPEG, dauer: 7166.9 });
    const { alt, neu } = beide(buf);
    for (const r of [alt, neu]) {
        assert.strictEqual(r.video.codec, "avc1"); assert.strictEqual(r.video.breite, 1280); assert.strictEqual(r.video.dar, "16:9");
        assert.deepStrictEqual(r.audio, ["mp4a", "ac-3"]);
        assert.deepStrictEqual(r.tags, { titel: "Das Vermächtnis", serie: "S", staffel: 3, folge: 9 });
        assert.deepStrictEqual(Buffer.from(r.cover.bytes), JPEG);
        assert.ok(Math.abs(r.video.dauer - 7166.9) < 0.1);
    }
});

test("fehlendes moov, abgeschnittene Datei und beschädigte Boxen: gezieltes und ganzes Lesen verhalten sich gleich (kein Absturz)", () => {
    const ohne = Buffer.concat([Buffer.from([0, 0, 0, 16, 102, 116, 121, 112, 0, 0, 0, 0, 0, 0, 0, 0])]);
    const a = beide(ohne); assert.strictEqual(a.neu.fehler, "kein moov"); assert.strictEqual(norm(a.neu), norm(a.alt));
    const voll = baue({ spuren: SPUREN.film.map((s) => Object.assign({ tabelle: 100000 }, s)), titel: "T", cover: JPEG });
    for (const teil of [0.3, 0.6, 0.9, 0.99]) {
        const abgeschnitten = voll.subarray(0, Math.floor(voll.length * teil));
        const b = beide(abgeschnitten);
        assert.strictEqual(norm(b.neu), norm(b.alt), "abgeschnitten bei " + teil);
    }
    // beschädigt: Box mit Größe kleiner als der Kopf mitten in moov
    const kaputt = Buffer.from(voll);
    const pos = kaputt.indexOf(Buffer.from("trak")) - 4;
    kaputt.writeUInt32BE(4, pos);
    const c = beide(kaputt); assert.strictEqual(norm(c.neu), norm(c.alt));
});

test("Zugriffe und Bytes: großes moov wird gezielt gelesen (wenige KB statt MB), kleines moov wie bisher in einem Zugriff", () => {
    const gross = baue({ spuren: SPUREN.film.map((s) => Object.assign({ tabelle: 1500000 }, s)), titel: "T", cover: JPEG, moovAmEnde: true });   // 4 Spuren x 5 Tabellen x 1,5 MB = 30 MB moov
    const sa = { zugriffe: 0, bytes: 0 }, sn = { zugriffe: 0, bytes: 0 };
    const alt = mp4mod.analysiere(zaehlend(gross, sa), { vollBis: Infinity });
    const neu = mp4mod.analysiere(zaehlend(gross, sn));            // Standardverhalten
    assert.strictEqual(norm(neu), norm(alt));
    assert.ok(sa.bytes > 25 * 1024 * 1024, "bisher: ganzes moov, " + sa.bytes);
    assert.ok(sn.bytes < 150 * 1024, "jetzt: " + sn.bytes + " Bytes");
    assert.ok(sn.zugriffe <= 25, "jetzt: " + sn.zugriffe + " Zugriffe");
    // kleines moov: identisches Zugriffsmuster wie bisher
    const klein = einfach({ spuren: [{ handler: "vide", codec: "avc1", breite: 1280, hoehe: 720 }, { handler: "soun", codec: "mp4a" }], titel: "x", cover: JPEG });
    const ka = { zugriffe: 0, bytes: 0 }, kn = { zugriffe: 0, bytes: 0 };
    mp4mod.analysiere(zaehlend(klein, ka), { vollBis: Infinity }); mp4mod.analysiere(zaehlend(klein, kn));
    assert.deepStrictEqual(kn, ka);
});

test("Schwelle: moov bis VOLL_BIS wird am Stück gelesen, größere gezielt", () => {
    assert.strictEqual(mp4mod.VOLL_BIS, 512 * 1024);
    const mk = (tab) => baue({ spuren: [{ handler: "vide", codec: "avc1", breite: 1280, hoehe: 720, tabelle: tab }], titel: "x" });
    for (const [tab, gezielt] of [[1000, false], [200000, true]]) {
        const buf = mk(tab), moov = mp4mod.obersteBoxen(leser(buf)).filter((b) => b.typ === "moov")[0];
        const s = { zugriffe: 0, bytes: 0 };
        mp4mod.analysiere(zaehlend(buf, s), {});
        assert.strictEqual(s.bytes < moov.groesse, gezielt, "moov " + moov.groesse + " Bytes, gelesen " + s.bytes);
    }
});

test("gezieltes Lesen mit 64-Bit-Kopf und Größe 0 liest ebenfalls nur wenig", () => {
    for (const moovKopf of ["64", "null"]) {
        const buf = baue({ spuren: SPUREN.film.map((s) => Object.assign({ tabelle: 800000 }, s)), titel: "T", cover: JPEG, moovKopf });
        const s = { zugriffe: 0, bytes: 0 };
        const r = mp4mod.analysiere(zaehlend(buf, s));
        assert.strictEqual(r.video.codec, "avc1"); assert.strictEqual(r.tags.titel, "T");
        assert.ok(s.bytes < 150 * 1024, moovKopf + ": " + s.bytes);
    }
});

// ---------------------------------------------------------------- Einlesen: Wiederverwendung
const GENRES = ["Abenteuer", "Action", "Drama", "Horror"];
function platte(m, namen, geaendert) {
    for (const o of GENRES) m.legeOrdner("removable_sda2/" + o);
    namen.forEach((n, i) => m.legeDatei("removable_sda2/" + n, einfach({ spuren: [{ handler: "vide", codec: "avc1", breite: 1280, hoehe: 720 }, { handler: "soun", codec: "mp4a" }], cover: JPEG, titel: n }),
        geaendert ? geaendert(i) : Number(n.match(/\d+/)[0])));
}
const NAMEN = Array.from({ length: 8 }, (_, i) => "Abenteuer/Film " + (i + 1) + ".mp4");
function zaehleOeffnen(m) {
    const z = { mp4: 0 };
    const echt = m.fs.openFile;
    m.fs.openFile = (p, modus) => { if (/^removable_/.test(p)) z.mp4++; return echt.call(m.fs, p, modus); };
    return z;
}
const lauf = (m, o) => einlesen(tizenquelle(m.fs), speicher(m.fs), Object.assign({ zwischenspeicher: true }, o));

test("zweiter Durchlauf ohne Änderung öffnet keine einzige MP4, audio und alle Felder bleiben erhalten, Statuszeile zeigt wiederverwendet", async () => {
    const m = mockfs(["removable_sda2"]); platte(m, NAMEN);
    const z = zaehleOeffnen(m);
    const t1 = [];
    const e1 = await lauf(m, { fortschritt: (t) => t1.push(t) });
    assert.strictEqual(z.mp4, 8);
    assert.match(t1.filter((x) => /Titelbilder/.test(x))[0], /wiederverwendet 0 \(gespeichert 0\)/);
    const d1 = Object.values(e1.cache.platten)[0].dateien;
    assert.ok(d1.every((x) => x.video && x.audio.length === 1 && x.audio[0] === "mp4a" && x.cover && x.tags.titel && x.dauer !== undefined));
    z.mp4 = 0;
    const t2 = [];
    const e2 = await lauf(m, { fortschritt: (t) => t2.push(t) });
    assert.strictEqual(z.mp4, 0, "keine MP4 geöffnet");
    assert.match(t2[t2.length - 1], /Videodaten 8 \/ 8/);
    assert.match(t2[t2.length - 1], /wiederverwendet 8 \(gespeichert 8\)/, t2[t2.length - 1]);
    const d2 = Object.values(e2.cache.platten)[0].dateien;
    assert.deepStrictEqual(d2.map((x) => [x.video, x.audio, x.cover, x.tags, x.dauer]), d1.map((x) => [x.video, x.audio, x.cover, x.tags, x.dauer]));
    // auch vom Datenträger neu geladen (so wie beim nächsten Start der App)
    const d3 = Object.values(katalog.laden(speicher(m.fs)).platten)[0].dateien;
    assert.deepStrictEqual(d3.map((x) => x.audio), d1.map((x) => x.audio));
});

test("katalog.wiederverwenden: audio wird übernommen, fehler nicht; geänderte Größe oder Datum -> neu lesen", () => {
    const alt = { dateien: [
        { pfad: "a.mp4", bytes: 5, geaendert: 9, cover: "c", vorab: "filme/x.jpg", video: { breite: 1 }, audio: ["mp4a"], tags: { titel: "A" }, dauer: 7, fehler: "alt" },
        { pfad: "b.mp4", bytes: 5, geaendert: 9, video: null, audio: [] },
        { pfad: "c.mp4", bytes: 5, geaendert: 9, video: { breite: 1 }, audio: ["mp4a"] },
        { pfad: "d.mp4", bytes: 5, geaendert: 9, video: { breite: 1 }, audio: ["mp4a"] }] };
    const neu = [{ pfad: "a.mp4", bytes: 5, geaendert: 9 }, { pfad: "b.mp4", bytes: 5, geaendert: 9 }, { pfad: "c.mp4", bytes: 6, geaendert: 9 }, { pfad: "d.mp4", bytes: 5, geaendert: 10 }];
    assert.strictEqual(katalog.wiederverwenden(neu, alt), 2);
    assert.deepStrictEqual(neu[0].audio, ["mp4a"]); assert.strictEqual(neu[0].fehler, undefined); assert.strictEqual(neu[0].vorab, "filme/x.jpg");
    assert.strictEqual(neu[1].video, null); assert.deepStrictEqual(neu[1].audio, []);
    assert.strictEqual(neu[2].video, undefined); assert.strictEqual(neu[3].video, undefined);
});

test("Abbruch nach 3 Dateien: der nächste Lauf liest nur die übrigen 5; geänderte Datei wird allein neu gelesen", async () => {
    const m = mockfs(["removable_sda2"]); platte(m, NAMEN);
    const z = zaehleOeffnen(m);
    await lauf(m, { abbruch: () => z.mp4 >= 3 });
    assert.strictEqual(z.mp4, 3);
    const unvollstaendig = Object.values(katalog.laden(speicher(m.fs)).platten)[0].dateien;
    assert.strictEqual(unvollstaendig.filter((x) => x.video !== undefined).length, 3, "Zwischenstand mit 3 gelesenen Dateien gesichert");
    z.mp4 = 0;
    const texte = [];
    const e = await lauf(m, { fortschritt: (t) => texte.push(t) });
    assert.strictEqual(z.mp4, 5, "nur der Rest");
    assert.match(texte.filter((x) => /Titelbilder/.test(x))[0], /wiederverwendet 3 \(gespeichert 3\)/);
    assert.ok(Object.values(e.cache.platten)[0].dateien.every((x) => x.video && x.audio.length === 1));
    // eine Datei ändert sich (neues Datum): nur diese wird gelesen
    z.mp4 = 0;
    const meta = m.dateien.get("removable_sda2/Abenteuer/Film 4.mp4"); meta.geaendert = 999;
    await lauf(m, {});
    assert.strictEqual(z.mp4, 1);
    // Datei fehlt auf der Platte: nichts wird gelesen, der Eintrag entfällt
    const m4 = mockfs(["removable_sda2"]); platte(m4, NAMEN.filter((n) => !/Film 2\.mp4/.test(n)), (i) => (i === 2 ? 999 : [1, 3, 4, 5, 6, 7, 8][i]));   // Film 4 trägt noch das geänderte Datum
    for (const [pf, v] of m.dateien) if (/^wgt-private\//.test(pf)) m4.legeDatei(pf, v.bytes);
    const z4 = zaehleOeffnen(m4);
    const e4 = await lauf(m4, {});
    assert.strictEqual(z4.mp4, 0); assert.strictEqual(Object.values(e4.cache.platten)[0].dateien.length, 7);
});

test("keine Platte angesteckt: gespeicherter Index bleibt unverändert", async () => {
    const m = mockfs(["removable_sda2"]); platte(m, NAMEN);
    await lauf(m, {});
    const vorher = m.dateien.get("wgt-private/katalog/index-v1.json").bytes.toString();
    const m2 = mockfs([]); for (const [k, v] of m.dateien) if (/^wgt-private\//.test(k)) m2.legeDatei(k, v.bytes);
    const z = zaehleOeffnen(m2);
    await lauf(m2, {});
    assert.strictEqual(z.mp4, 0);
    assert.strictEqual(m2.dateien.get("wgt-private/katalog/index-v1.json").bytes.toString(), vorher);
});
