"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const usbquelle = require("../../systemtest/m1-diagnose/js/usbquelle");
const protokoll = require("../../systemtest/m1-diagnose/js/protokoll");

function platte(label, name = "Filme", totalSize = 2 ** 41) {
    return { type: "EXTERNAL", state: "MOUNTED", label, name, totalSize };
}
const a = platte("removable_1");
const b = platte("removable_2", "SerienSSD");

function ordner(name, inhalt) {
    return { name, isDirectory: true, listFiles(ok, err) {
        if (inhalt instanceof Error) err(inhalt);
        else ok(inhalt);
    } };
}
function datei(name, fileSize = 1) {
    return { name, fileSize, isFile: true, fullPath: a.label + "/" + name,
        toURI: () => "file:///mnt/usb/" + encodeURIComponent(name) };
}

function simulation(platten = [a], inhalt = []) {
    const aufrufe = [];
    const hoerer = new Map();
    let id = 0;
    let zeit = 0;
    const filesystem = {
        listStorages(ok) { aufrufe.push(["listStorages"]); ok(platten); },
        resolve(label, ok, err, modus) {
            aufrufe.push(["resolve", label, modus]);
            ok(ordner("", inhalt));
        },
        addStorageStateChangeListener(fn) { hoerer.set(++id, fn); return id; },
        removeStorageStateChangeListener(n) { hoerer.delete(n); },
        openFile(pfad, modus) {
            aufrufe.push(["openFile", pfad, modus]);
            return {
                readData(n) { aufrufe.push(["readData", n]); return new Uint8Array(n); },
                close() { aufrufe.push(["close"]); }
            };
        }
    };
    const usb = usbquelle({ filesystem }, () => (zeit += 17));
    return { usb, filesystem, aufrufe, hoerer };
}

test("ES-Skripte ergänzen gemeinsam window.FATV", () => {
    const kontext = { window: {} };
    for (const name of ["usbquelle", "protokoll"]) {
        const pfad = require.resolve("../../systemtest/m1-diagnose/js/" + name);
        vm.runInNewContext(fs.readFileSync(pfad, "utf8"), kontext);
    }
    assert.equal(typeof kontext.window.FATV.usbquelle, "function");
    assert.equal(typeof kontext.window.FATV.protokoll, "function");
});

test("PC-01 Aufrufliste, nur r, Leseprobe auf 64 KiB begrenzt", async () => {
    const f = datei("Probe.mp4");
    const { usb, aufrufe } = simulation([a], [f]);
    const [ziel] = await usb.listen();
    await usb.scan(ziel);
    assert.equal(usb.leseprobe(f.fullPath, 999999).length, 65536);
    assert.deepEqual(aufrufe, [["listStorages"], ["resolve", a.label, "r"],
        ["openFile", f.fullPath, "r"], ["readData", 65536], ["close"]]);
    assert.equal(usb.leseprobe(f.fullPath, 7).length, 7);
    assert.throws(() => usb.leseprobe(f.fullPath, -1), RangeError);
});

test("PC-01 Lesefehler schließt Handle, keine Wiederholung", () => {
    const { usb, filesystem, aufrufe } = simulation();
    filesystem.openFile = (pfad, modus) => {
        aufrufe.push(modus);
        return { readData() { throw Error("entfernt"); }, close() { aufrufe.push("zu"); } };
    };
    assert.throws(() => usb.leseprobe("Probe"), /entfernt/);
    assert.deepEqual(aufrufe, ["r", "zu"]);
});

test("PC-01 Zugriffsfehler ohne zweiten Versuch", async () => {
    const { usb, filesystem, aufrufe } = simulation();
    filesystem.resolve = (label, ok, err, modus) => { aufrufe.push(modus); err(Error("gesperrt")); };
    filesystem.openFile = (pfad, modus) => { aufrufe.push(modus); throw Error("gesperrt"); };
    const r = await usb.scan(a);
    assert.equal(r.fehler, 1);
    assert.ok(r.teilscan);
    assert.throws(() => usb.leseprobe("Probe"), /gesperrt/);
    assert.deepEqual(aufrufe, ["r", "r"]);
});

test("PC-03 null, eine oder zwei gemountete externe Platten", async () => {
    for (const ziele of [[], [a], [a, b]]) {
        const { usb } = simulation(ziele.concat([{ type: "INTERNAL", state: "MOUNTED" },
            { type: "EXTERNAL", state: "UNMOUNTED" }]));
        assert.deepEqual((await usb.listen()).map(p => p.label), ziele.map(p => p.label));
    }
});

test("PC-03 Merkmal nutzt Name und Größe unabhängig von Reihenfolge und Label", async () => {
    const [p, q] = await simulation([a, platte(b.label, a.name, 999)]).usb.listen();
    const [s, t] = await simulation([platte(a.label, a.name, 999), platte(b.label)]).usb.listen();
    assert.notEqual(p.merkmal, q.merkmal);
    assert.equal(p.merkmal, t.merkmal);
    assert.equal(q.merkmal, s.merkmal);
    const doppelt = await simulation([a, platte(b.label)]).usb.listen();
    assert.ok(doppelt.every(x => x.merkmal === null));
    const [unbekannt] = await simulation([platte(a.label, null)]).usb.listen();
    assert.equal(unbekannt.merkmal, null);
});

test("PC-03 ergänzt fehlende Speichermerkmale ohne Zuordnung nach Listenposition", async () => {
    const basis = { label: b.label, type: b.type, state: b.state };
    const { filesystem } = simulation([basis]);
    const usb = usbquelle({ filesystem }, Date.now, s => {
        assert.equal(s, basis);
        return { name: b.name, gesamtBytes: b.totalSize };
    });
    const [ziel] = await usb.listen();
    assert.equal(ziel.name, b.name);
    assert.equal(ziel.gesamtBytes, b.totalSize);
    assert.equal(ziel.merkmal, (await simulation([b]).usb.listen())[0].merkmal);
});

test("PC-03 identisches Label trotz unterschiedlicher Merkmale nicht auflösen", async () => {
    const { usb, aufrufe } = simulation([a, platte(a.label, b.name)]);
    const [p, q] = await usb.listen();
    assert.notEqual(p.merkmal, q.merkmal);
    for (const ziel of [p, q]) await assert.rejects(usb.scan(ziel), /nicht eindeutig/);
    assert.deepEqual(aufrufe, [["listStorages"]]);
});

test("PC-03 fehlende Berechtigung für Speicherüberwachung lässt Scan zu", async () => {
    const { filesystem, usb } = simulation([a], [datei("Film.mp4")]);
    filesystem.addStorageStateChangeListener = () => { throw Error("SecurityError"); };
    const r = await usb.scan(a);
    assert.deepEqual(r.meldungen, ["Speicherüberwachung nicht verfügbar"]);
    assert.deepEqual([r.mp4, r.fehler, r.teilscan], [1, 0, false]);
});

test("PC-03 Entzug beendet nur betroffenen Scan und verwirft späte Einträge", async () => {
    const { usb, filesystem, hoerer } = simulation([a, b]);
    let spaet;
    filesystem.resolve = (label, ok) => ok(label === a.label ?
        { listFiles(fn) { spaet = fn; } } : ordner("", [datei("b.mp4")]));
    const [p, q] = await usb.listen();
    const links = usb.scan(p);
    const rechts = usb.scan(q);
    await Promise.resolve();
    for (const fn of hoerer.values()) fn({ label: a.label, state: "REMOVED" });
    const r = await links;
    spaet([datei("spät.mp4")]);
    const s = await rechts;
    assert.equal(r.grund, "entfernt");
    assert.ok(r.teilscan && r.fehler === 1 && r.dateien === 0);
    assert.ok(!s.teilscan && s.mp4 === 1);
    assert.equal(hoerer.size, 0);
});

test("PC-03 Neustart und Abbruch vor verspäteter Auflösung", async () => {
    const { usb, filesystem } = simulation();
    const wartend = [];
    filesystem.resolve = (label, ok, err) => wartend.push({ ok, err });
    const alt = usb.scan(a);
    const neu = usb.scan(a);
    usb.abbrechen(a.label);
    const [p, q] = await Promise.all([alt, neu]);
    assert.notEqual(p.lauf, q.lauf);
    wartend[0].ok(ordner("", [datei("alt.mp4")]));
    wartend[1].err(Error("zu spät"));
    await new Promise(ok => setImmediate(ok));
    for (const r of [p, q]) {
        assert.ok(r.teilscan && r.grund === "abgebrochen");
        assert.equal(r.fehler + r.dateien, 0);
    }
});

test("PC-04 verschachtelt, leer, unlesbar, gemischte Endungen, über 4 GiB", async () => {
    const { usb } = simulation([a], [ordner("leer", []), ordner("gesperrt", Error("Zugriff")),
        ordner("A", [ordner("B", [datei("Groß.MP4", 2 ** 33), datei("Film.mp4.avi", 5)])])]);
    const pfade = [];
    const r = await usb.scan(a, { beiDatei: (f, pfad) => pfade.push(pfad) });
    assert.deepEqual(pfade, ["A/B/Groß.MP4", "A/B/Film.mp4.avi"]);
    assert.deepEqual([r.ordner, r.dateien, r.mp4, r.bytes, r.fehler, r.dauerMs, r.teilscan],
        [4, 2, 1, 2 ** 33 + 5, 1, 17, true]);
});

test("PC-04 Sonderzeichen und absolute URI unverändert aus toURI", async () => {
    const name = "• ä ß ! , # % &.mp4";
    const f = datei(name);
    const { usb } = simulation([a], [f]);
    let fund;
    await usb.scan(a, { beiDatei: (d, relativ) => { fund = [relativ, usb.uri(d)]; } });
    assert.deepEqual(fund, [name, f.toURI()]);
    assert.throws(() => usb.uri({ toURI: () => "unterordner/a.mp4" }), /absolute/);
});

test("PC-04 leere Wurzel und Dateilimit", async () => {
    const leer = await simulation().usb.scan(a);
    assert.ok(!leer.teilscan && leer.dateien === 0 && leer.ordner === 0);
    const { usb } = simulation([a], [datei("1"), datei("2")]);
    for (const limit of [0, 1, 2]) {
        const r = await usb.scan(a, { limit });
        assert.equal(r.dateien, limit);
        assert.equal(r.teilscan, limit < 2);
    }
});

function speicher() {
    const daten = new Map();
    return { getItem: k => daten.has(k) ? daten.get(k) : null, setItem: (k, v) => daten.set(k, v) };
}

test("PC-06 nur Prüfwert überlebt simulierten Neustart", () => {
    const lokal = speicher();
    const p = protokoll(lokal, () => 23);
    p.melden("Info", "läuft");
    assert.deepEqual(p.eintraege, [{ zeit: 23, stufe: "Info", text: "läuft" }]);
    assert.equal(p.lesen(), null);
    assert.equal(p.vergleichen(null), false);
    assert.equal(p.speichern("M1-ß"), true);
    const q = protokoll(lokal);
    assert.deepEqual(q.eintraege, []);
    assert.equal(q.lesen(), "M1-ß");
    assert.equal(q.vergleichen("M1-ß"), true);
    assert.equal(q.vergleichen("anders"), false);
});

test("PC-06 gesperrter oder fehlerhafter Speicher meldet keinen Erfolg", () => {
    const lokal = speicher();
    lokal.setItem = () => {};
    assert.equal(protokoll(lokal).speichern("M1"), false);
    lokal.setItem = () => { throw Error("gesperrt"); };
    assert.throws(() => protokoll(lokal).speichern("M1"), /gesperrt/);
});
