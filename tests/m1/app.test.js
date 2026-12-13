"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const basis = path.resolve(__dirname, "../../systemtest/m1-diagnose");
const fatv = {};
for (const name of ["app", "player", "protokoll", "usbquelle", "testdateien"]) {
    fatv[name] = require(path.join(basis, "js", name));
}

function start(tizen, webapis) {
    const dom = {};
    let taste;
    const document = {
        body: {},
        getElementById(id) { return dom[id] || (dom[id] = { appendChild() {} }); },
        createElement() { return { focus() { dom.fokus = this.textContent; } }; },
        addEventListener(name, fn) { if (name === "keydown") taste = fn; }
    };
    const lauf = fatv.app(fatv, { document, tizen, webapis });
    async function tasten(...codes) {
        for (const keyCode of codes) {
            // Wie im DOM blockiert ein laufender Scan die nächste Taste nicht.
            taste({ keyCode, preventDefault() {} });
            await new Promise(ok => setImmediate(ok));
        }
    }
    return { dom, tasten, lauf };
}
const platte = (label, name) => ({ label, name, type: "EXTERNAL", state: "MOUNTED" });
const film = { isFile: true, name: "Test.mp4", fileSize: 2 ** 33, toURI: () => "file:///mnt/Test.mp4" };
const ordner = (name, inhalt) => ({ name, isDirectory: true, listFiles(ok) { ok(inhalt); } });

test("PC-02 fehlende APIs, Return, Fokus und Seitenwechsel", async () => {
    const { dom, tasten, lauf } = start();
    assert.equal(dom.fokus, "System");
    await tasten(13);
    assert.match(dom.fokus, /unbekannt/);
    await tasten(10009, 40, 13);
    assert.match(dom.detail.textContent, /nicht verfügbar/);
    await tasten(10009, 40, 40, 39, ...Array(25).fill(40));
    assert.match(dom.fokus, /^T26/);
    await tasten(10009);
    assert.equal(dom.fokus, "Testdateien");
    await tasten(40, 40, 13);
    assert.match(dom.detail.textContent, /Speicher nicht verfügbar/);
    lauf.spieler.oeffnen(film.toURI());
    assert.match(lauf.spieler.status().hinweis, /AVPlay nicht verfügbar/);
});

test("PC-02 einzelne Tastensperre, Browser, Größen, Rückkehr aus Player und Unterordner", async () => {
    const registriert = [];
    const { dom, tasten } = start({
        tvinputdevice: { registerKey(k) {
            registriert.push(k);
            if (k === "MediaPlay") throw Error("gesperrt");
        } },
        filesystem: {
            listStorages(ok) { ok([platte("usb1"), platte("usb2")]); },
            resolve(pfad, ok, err, modus) {
                assert.equal(modus, "r");
                assert.equal(pfad, "usb2");
                ok(ordner("", [ordner("A", [film])]));
            }
        }
    });
    assert.equal(registriert.length, 6);
    await tasten(40, 40, 13, 40, 13, 13);
    assert.match(dom.detail.textContent, /8589934592 Byte/);
    await tasten(13);
    assert.match(dom.detail.textContent, /AVPlay nicht verfügbar/);
    await tasten(413);
    assert.equal(dom.fokus, film.name);
    await tasten(10009);
    assert.match(dom.fokus, /▸  A/);
    await tasten(10009);
    assert.match(dom.fokus, /usb2/);
});

test("PC-04 T01–T26, Namenszuordnung und manuelle Wahl bei unbekannten Platten", async () => {
    const quelle = JSON.parse(fs.readFileSync(path.resolve(basis, "../../coord/verlauf/V/m1-testdateien.json"), "utf8"));
    assert.deepEqual(fatv.testdateien, quelle.map(({ id, zweck, platte, relativ }) => ({ id, zweck, platte, relativ })));
    assert.equal(quelle.length, 26);
    for (const name of ["SerienSSD", null]) {
        const zugriffe = [];
        const { dom, tasten } = start({ filesystem: {
            listStorages(ok) { ok([platte("eins"), platte("zwei", name)]); },
            resolve(pfad, ok, err, modus) { zugriffe.push([pfad, modus]); ok(film); }
        } });
        await tasten(40, 40, 40, 13, 13);
        if (!name) {
            assert.equal(zugriffe.length, 0);
            await tasten(40, 13);
        }
        assert.deepEqual(zugriffe, [["zwei/" + quelle[0].relativ, "r"]]);
        await tasten(10009);
        if (!name) {
            assert.match(dom.fokus, /zwei/);
            await tasten(10009);
        }
        assert.match(dom.fokus, /^T01/);
    }
});

test("PC-04 Scan nacheinander, Abbruch verhindert zweiten Lauf", async () => {
    for (const abbrechen of [false, true]) {
        const ziele = [];
        const { dom, tasten } = start({ filesystem: {
            listStorages(ok) { ok([platte("eins"), platte("zwei")]); },
            resolve(label, ok) {
                ziele.push(label);
                if (!abbrechen) ok(ordner("", [film]));
            }
        } });
        await tasten(40, 40, 40, 40, 13);
        if (abbrechen) await tasten(13);
        assert.deepEqual(ziele, abbrechen ? ["eins"] : ["eins", "zwei"]);
        assert.match(dom.detail.textContent, abbrechen ? /abgebrochen/ : /1 MP4/);
    }
});

test("PC-07 lokale Ressourcen, Skripte laden in HTML-Reihenfolge", () => {
    const html = fs.readFileSync(path.join(basis, "index.html"), "utf8");
    const window = { addEventListener(name, fn) { window[name] = fn; } };
    for (const datei of fs.readdirSync(basis, { recursive: true })) {
        if (/\.(html|css|js)$/.test(datei)) {
            assert.doesNotMatch(fs.readFileSync(path.join(basis, datei), "utf8"), /https?:\/\//i);
        }
    }
    for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
        if (url === "$WEBAPIS/webapis/webapis.js") continue;
        assert.match(url, /^(js|css)\/[a-z]+\.(js|css)$/);
        const text = fs.readFileSync(path.join(basis, url), "utf8");
        if (url.endsWith(".js")) vm.runInNewContext(text, { window });
    }
    assert.deepEqual(Object.keys(window.FATV).sort(), Object.keys(fatv).sort());
    assert.equal(typeof window.DOMContentLoaded, "function");
});
