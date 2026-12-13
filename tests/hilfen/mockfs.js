// In-Memory-Ersatz für tizen.filesystem; protokolliert jeden Zugriff (op, pfad, modus).
"use strict";
function mockfs(storages) {
    const dateien = new Map(), ordner = new Set(["wgt-private"]), log = [];
    const reihenfolge = new Map();
    function eltern(p) { return p.slice(0, p.lastIndexOf("/")); }
    function merke(p) { const e = eltern(p); if (!reihenfolge.has(e)) reihenfolge.set(e, []); if (!reihenfolge.get(e).includes(p)) reihenfolge.get(e).push(p); }
    function legeOrdner(p) { const t = p.split("/"); for (let i = 1; i <= t.length; i++) { const q = t.slice(0, i).join("/"); if (!ordner.has(q)) { ordner.add(q); if (i > 1) merke(q); } } }
    function legeDatei(p, bytes, geaendert) { legeOrdner(eltern(p)); dateien.set(p, { bytes: Buffer.from(bytes), geaendert: geaendert || 0 }); merke(p); }
    function knoten(p) {
        const istOrdner = ordner.has(p);
        const d = dateien.get(p);
        return {
            name: p.split("/").pop(), fullPath: p, isDirectory: istOrdner, isFile: !istOrdner,
            fileSize: d ? d.bytes.length : 0, modified: new Date(d ? d.geaendert : 0),
            listFiles(ok) { log.push({ op: "listFiles", pfad: p }); ok((reihenfolge.get(p) || []).map(knoten)); },
            toURI() { return "file:///opt/" + p; }
        };
    }
    const fs = {
        listStorages(ok) { ok(storages.map(l => ({ label: l, type: "EXTERNAL", state: "MOUNTED" }))); },
        resolve(p, ok, err, modus) { log.push({ op: "resolve", pfad: p, modus }); ordner.has(p) ? ok(knoten(p)) : err(new Error("NotFound " + p)); },
        openFile(p, modus) {
            log.push({ op: "openFile", pfad: p, modus });
            if (modus === "r") {
                const d = dateien.get(p); if (!d) throw new Error("NotFound " + p);
                let pos = 0;
                return { seek(o) { pos = o; }, readData(n) { const s = d.bytes.subarray(pos, n === undefined ? d.bytes.length : pos + n); pos += s.length; return new Uint8Array(s); }, close() {} };
            }
            const teile = [];
            return { writeData(b) { log.push({ op: "writeData", pfad: p }); teile.push(Buffer.from(b)); }, close() { legeDatei(p, Buffer.concat(teile)); } };
        },
        createDirectory(p, eltern, ok) { log.push({ op: "createDirectory", pfad: p }); legeOrdner(p); ok(); },
        rename(p, neuerName, ok, err) {
            const ziel = eltern(p) + "/" + neuerName;
            log.push({ op: "rename", pfad: p, ziel: ziel });
            if (typeof neuerName !== "string" || /[\/]/.test(neuerName)) return err(new Error("InvalidValuesError"));
            if (!dateien.has(p)) return err(new Error("NotFoundError"));
            if (dateien.has(ziel)) return err(new Error("IOError: conflicting name"));       // wie Tizen: rename überschreibt nicht
            dateien.set(ziel, dateien.get(p)); dateien.delete(p); merke(ziel); ok(ziel);
        },
        deleteFile(p, ok, err) { log.push({ op: "deleteFile", pfad: p }); if (!dateien.has(p)) return err(new Error("NotFoundError")); dateien.delete(p); ok(p); },
        moveFile(a, b, ueber, ok, err) {
            // Tizen >= 5.0: Ziel von moveFile ist ein ORDNER
            if (!ordner.has(b)) return err ? err(new Error("Given path does not point to directory.")) : undefined; log.push({ op: "moveFile", pfad: a, ziel: b }); dateien.set(b, dateien.get(a)); dateien.delete(a); merke(b); ok(); },
        pathExists(p) { return ordner.has(p) || dateien.has(p); }
    };
    return { fs, log, dateien, legeDatei, legeOrdner };
}
module.exports = mockfs;
