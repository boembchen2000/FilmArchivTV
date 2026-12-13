"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const player = require("../../systemtest/m1-diagnose/js/player");
const uri = "file:///mnt/film.mp4";

function simulation(optionen) {
    const folge = [], aufrufe = [];
    let zeit = 100;
    const av = {
        open(pfad) { aufrufe.push(pfad); },
        setListener(listener) { this.listener = listener; aufrufe.push("Listener"); },
        setDisplayRect(...rect) { aufrufe.push(rect); },
        prepareAsync(ok, err) { this.ok = ok; this.err = err; aufrufe.push("prepare"); },
        getDuration() { return 60000; },
        play() { aufrufe.push("play"); },
        pause() { aufrufe.push("pause"); },
        seekTo(ziel, ok) { aufrufe.push(ziel); ok(); },
        setSpeed(tempo) { aufrufe.push(tempo); },
        stop() { aufrufe.push("stop"); },
        close() { aufrufe.push("close"); }
    };
    const p = player({ avplay: av }, Object.assign({
        melden: s => folge.push(s.zustand), jetzt: () => (zeit += 80)
    }, optionen));
    assert.equal(p.status().zustand, "leer");
    p.oeffnen(uri);
    return { p, av, aufrufe, folge };
}

test("PC-05 Start, Puffern, Messung, Pause und Fortsetzen, Ende schließt einmal", () => {
    const { p, av, aufrufe, folge } = simulation();
    assert.deepEqual(aufrufe, [uri, "Listener", [0, 0, 1920, 1080], "prepare"]);
    av.ok();
    p.pause();
    p.fortsetzen();
    assert.deepEqual(folge, ["öffnet", "bereit", "spielt", "pausiert", "spielt"]);
    assert.deepEqual(aufrufe.slice(-3), ["play", "pause", "play"]);
    av.listener.onbufferingstart();
    assert.ok(p.status().puffert);
    av.listener.onbufferingcomplete();
    assert.equal(p.status().puffert, false);
    av.listener.oncurrentplaytime(0);
    av.listener.oncurrentplaytime(250);
    assert.equal(p.status().erstePositionMs, 80);
    assert.equal(p.status().position, 250);
    assert.equal(p.status().dauer, 60000);
    av.listener.onstreamcompleted();
    av.listener.onerror("spät");
    assert.equal(p.status().zustand, "beendet");
    p.stopp();
    assert.deepEqual(aufrufe.slice(-3), ["play", "stop", "close"]);
});

test("PC-05 Sprünge bleiben im Film, Spulen in beide Richtungen", () => {
    const { p, av, aufrufe } = simulation();
    av.ok();
    p.springen(-10);
    p.springen(30);
    p.springen(-10);
    av.listener.oncurrentplaytime(57000);
    p.springen(30);
    av.listener.oncurrentplaytime(4000);
    p.springen(-10);
    assert.deepEqual(aufrufe.slice(5), [30000, 20000, 59000, 1000]);
    for (const tempo of [2, 4, -2, -4]) {
        p.spulen(tempo);
        assert.equal(p.status().zustand, "spult");
        p.fortsetzen();
        assert.deepEqual(aufrufe.slice(-2), [tempo, 1]);
    }
    p.stopp();
    assert.deepEqual(aufrufe.slice(-2), ["stop", "close"]);
});

test("PC-05 Ersatzsprünge wiederholen sich bis Pause oder Stopp", t => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { p, av, aufrufe } = simulation();
    av.ok();
    av.setSpeed = () => { throw Error("nicht verfügbar"); };
    av.listener.oncurrentplaytime(50000);
    p.spulen(-2);
    assert.match(p.status().hinweis, /nicht unterstützt/);
    t.mock.timers.tick(1000);
    assert.deepEqual(aufrufe.slice(-2), [40000, 30000]);
    p.pause();
    t.mock.timers.tick(2000);
    assert.equal(aufrufe.at(-1), "pause");
    p.spulen(4);
    p.stopp();
    t.mock.timers.tick(2000);
    assert.deepEqual(aufrufe.slice(-3), [59000, "stop", "close"]);
});

test("PC-05 Lade- und Laufzeitfehler, close trotz stop-Fehler", () => {
    for (const fail of [av => av.err("Ladefehler"), av => { av.ok(); av.listener.onerror("Codec"); }]) {
        const { p, av, aufrufe } = simulation();
        av.stop = () => { throw Error("stop"); };
        fail(av);
        assert.equal(p.status().zustand, "fehler");
        assert.match(p.status().hinweis, /Ladefehler|Codec/);
        assert.equal(aufrufe.at(-1), "close");
    }
});

test("PC-05 Ladefrist, verspätete Rückrufe und erneutes Öffnen", t => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    for (const timeoutMs of [15000, 90]) {
        const { p, av, aufrufe } = simulation(timeoutMs === 90 ? { timeoutMs } : {});
        const alt = av.ok;
        t.mock.timers.tick(timeoutMs - 1);
        assert.equal(p.status().zustand, "öffnet");
        t.mock.timers.tick(1);
        assert.equal(p.status().zustand, "fehler");
        assert.deepEqual(aufrufe.slice(-2), ["stop", "close"]);
        p.oeffnen(uri);
        alt();
        assert.equal(p.status().zustand, "öffnet");
        p.stopp();
        av.ok();
        assert.equal(p.status().zustand, "leer");
        assert.deepEqual(aufrufe.slice(-2), ["stop", "close"]);
    }
});
