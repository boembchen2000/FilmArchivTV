// Echtpr\u00fcfung am PC gegen die Originalplatten \u2013 STRENG NUR LESEND (fs.openSync(..., "r"), readdir, stat).
// Aufruf: node tests/echt/echt-pruefung.js J:\ H:\ [Pfad zu SerienKatalog.json, nur gelesen]
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const pe = require("../../app/js/kern/plattenerkennung.js");
const se = require("../../app/js/kern/serienerkennung.js");
const mp4 = require("../../app/js/kern/mp4.js");
const { scanne } = require("../../app/js/kern/scanner.js");
const [filmWurzel, serienWurzel, referenz] = process.argv.slice(2);

function quelle(wurzel) {
    return {
        wurzel: async () => wurzel,
        liste: async (d) => fs.readdirSync(d, { withFileTypes: true }).filter(e => !/^(\$RECYCLE\.BIN|System Volume Information)$/i.test(e.name)).map(e => {
            const p = path.join(d, e.name); const st = fs.statSync(p);
            return { name: e.name, istOrdner: e.isDirectory(), bytes: st.size, geaendert: st.mtimeMs, griff: p };
        })
    };
}
function leser(p) {
    const fd = fs.openSync(p, "r"); const groesse = fs.fstatSync(fd).size;
    return { groesse, lies: (o, l) => { const b = Buffer.alloc(Math.max(0, Math.min(l, groesse - o))); fs.readSync(fd, b, 0, b.length, o); return new Uint8Array(b); }, schliessen: () => fs.closeSync(fd) };
}
(async () => {
    const t0 = Date.now(); const aus = {};
    const fehlt = [filmWurzel, serienWurzel].filter(w => !w || !fs.existsSync(w));
    if (fehlt.length) console.log("Platte nicht angeschlossen: " + fehlt.join(", ") + " – Platten-Teil wird übersprungen.");
    for (const [art, w] of [["filme", filmWurzel], ["serien", serienWurzel]]) {
        if (fehlt.includes(w)) continue;
        const ordner = fs.readdirSync(w, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
        const k = pe.klassifiziere(ordner);
        const s = await scanne(quelle(w));
        aus[art] = { erkannt: k.art, erwartet: art, mp4: s.dateien.length, fehler: s.fehler.length, dateien: s.dateien };
        console.log(art + ": erkannt als " + k.art + ", " + s.dateien.length + " mp4, " + s.fehler.length + " Lesefehler");
    }
    if (referenz) {
        const j = JSON.parse(fs.readFileSync(referenz, "utf8").replace(/^\uFEFF/, ""));
        let gleich = 0, n = 0;
        for (const f of j.Sources[0].Files) {
            n++; const a = f.Auto, r = se.erkenne(f.RelativePath);
            if (r.serie === (a.Show || "") && r.konflikt === !!a.Conflict && (a.Conflict || (r.staffel === (a.Season ?? null) && r.folge === (a.Episode ?? null)))) gleich++;
        }
        console.log("Serienerkennung gegen Windows-Katalog: " + gleich + " / " + n + " gleich");
    }
    if (fehlt.length) { console.log("ERGEBNIS: nur Referenzvergleich ausgeführt (Platten fehlen)"); return; }
    // Ziel-Datei Seitenverh\u00e4ltnis
    const verm = path.join(filmWurzel, "Abenteuer", "Das Verm\u00e4chtnis des geheimen Buches.mp4");
    let l = leser(verm); const v = mp4.analysiere(l); l.schliessen();
    console.log("Verm\u00e4chtnis: " + JSON.stringify(v.video) + " Dauer " + (v.dauer && v.dauer.toFixed(1)) + " Cover " + (v.cover ? v.cover.mime + " " + v.cover.bytes.length + " B" : "keins"));
    // Stichprobe Cover/Video aus beiden Platten (jede 40. Datei)
    let mitCover = 0, mitVideo = 0, n = 0, magischOk = 0, ms = 0; const fehl = [];
    for (const art of ["filme", "serien"]) for (const [i, d] of aus[art].dateien.entries()) {
        if (i % 40) continue;
        const p = path.join(art === "filme" ? filmWurzel : serienWurzel, d.pfad); const t = Date.now();
        try { l = leser(p); const r = mp4.analysiere(l); l.schliessen(); n++; ms += Date.now() - t;
            if (r.video) mitVideo++; else fehl.push(d.pfad + ": " + r.fehler);
            if (r.cover) { mitCover++; const b = r.cover.bytes; if ((b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[1] === 0x50)) magischOk++; }
        } catch (e) { fehl.push(d.pfad + ": " + e.message); }
    }
    console.log("Stichprobe " + n + " Dateien: Video-Info " + mitVideo + ", Cover " + mitCover + " (davon g\u00fcltige JPEG/PNG-Kennung " + magischOk + "), \u00d8 " + Math.round(ms / Math.max(1, n)) + " ms/Datei");
    if (fehl.length) console.log("Ohne Video-Info: " + fehl.slice(0, 5).join(" | "));
    const okErkennung = aus.filme.erkannt === "filme" && aus.serien.erkannt === "serien";
    const okVerm = v.video && v.video.breite === 512 && v.video.hoehe === 212 && v.video.dar === "128:53" && v.video.codec === "avc1";
    console.log("ERGEBNIS: Plattenerkennung " + (okErkennung ? "OK" : "FEHLER") + ", Verm\u00e4chtnis-Seitenverh\u00e4ltnis " + (okVerm ? "OK" : "FEHLER") + ", Dauer " + ((Date.now() - t0) / 1000).toFixed(1) + " s");
    process.exitCode = okErkennung && okVerm ? 0 : 1;
})();
