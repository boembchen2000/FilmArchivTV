"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const wurzel = path.resolve(__dirname, "../../systemtest/m1-diagnose");
const erlaubt = [
    'xmlns="http://www.w3.org/ns/widgets"',
    'xmlns:tizen="http://tizen.org/ns/widgets"',
    '<tizen:privilege name="http://tizen.org/privilege/filesystem.read"/>',
    '<tizen:privilege name="http://tizen.org/privilege/externalstorage"/>'
];
const verboten = /\b(?:deleteFile|deleteDirectory|moveTo|copyTo|rename|createFile|createDirectory|writeData|writeString|writeBytes|writeBase64|mediastorage)\b|\bwrite\s*\(|\btizen\s*\.\s*content\b|\bfilesystem\s*\.\s*write\b|https?:\/\//i;

function pruefen(name, text) {
    if (name === "config.xml") {
        for (const eintrag of erlaubt) {
            assert.ok(text.includes(eintrag), eintrag);
            text = text.replace(eintrag, "");
        }
        assert.doesNotMatch(text, /<(?:access|tizen:privilege)\b/i);
    }
    const code = text.replace(/\[\s*["'](\w+)["']\s*\]/g, ".$1")
        .replace(/\/\*[\s\S]*?\*\//g, " ");
    for (const quelle of [text, code]) {
        const fund = quelle.match(verboten);
        if (fund) assert.fail(name + " enthält " + fund[0]);
    }
    // Klammern verschachtelter Aufrufe und mehrzeilige Callbacks berücksichtigen.
    const aufruf = /\b(?:open|resolve|openFile|openStream)\s*\(/gi;
    const token = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|[()]/g;
    while (aufruf.exec(code)) {
        token.lastIndex = aufruf.lastIndex;
        let tiefe = 1;
        let teil;
        while (tiefe && (teil = token.exec(code))) {
            const wert = teil[0];
            if (wert === "(") tiefe++;
            else if (wert === ")") tiefe--;
            else if (/^(w|a|rw|rwo|wa)$/i.test(wert.slice(1, -1))) {
                assert.fail(name + " enthält verbotenen Modus " + wert);
            }
        }
    }
}

test("PC-01 Schutzprüfung aller App-Dateien einschließlich Unterordner", () => {
    const dateien = fs.readdirSync(wurzel, { recursive: true });
    assert.ok(dateien.includes("config.xml"));
    for (const name of dateien) {
        const pfad = path.join(wurzel, name);
        const status = fs.lstatSync(pfad);
        if (status.isDirectory()) continue;
        assert.ok(status.isFile(), name);
        pruefen(name, fs.readFileSync(pfad, "utf8"));
    }
});

test("Schutzprüfung erkennt alle gesperrten Aufrufe, Modi und URLs", () => {
    for (const fn of ["open", "resolve", "openFile", "openStream"]) {
        for (const modus of ["w", "a", "rw", "rwo", "wa"]) {
            assert.throws(() => pruefen("Test", "fs." + fn + "(pfad(), ok, err,\n'" + modus + "')"));
        }
    }
    for (const muster of ["deleteFile", "deleteDirectory", "moveTo", "copyTo", "rename",
        "createFile", "createDirectory", "write (", "writeData", "writeString", "writeBytes",
        "writeBase64", "tizen.content", "filesystem.write", "mediastorage", "http://", "https://",
        "fs['openFile'](pfad, /* Modus */ \"w\")", "open(pfad, ('rw'))", ...erlaubt]) {
        assert.throws(() => pruefen("Test", muster), muster);
    }
});
