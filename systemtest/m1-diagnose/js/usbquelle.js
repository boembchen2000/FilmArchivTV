(function () {
    "use strict";

    /**
     * FATV.usbquelle(tizen, jetzt?, merkmale?) mit Uhr in ms.
     * merkmale(storage) kann {name, gesamtBytes} ergänzen, falls Tizen sie separat liefert.
     * await listen() liefert Platten. Nur eindeutige Merkmale zur Wiedererkennung nutzen.
     * await scan(platte, {limit, beiDatei(datei, relativ)}) zählt ohne Wurzel, Limit in Dateien.
     * abbrechen(label) beendet nur diesen Lauf. Ein Neustart desselben Labels ersetzt ihn.
     * uri(datei) liefert die absolute AVPlay-URI. leseprobe(datei.fullPath, anzahl?) liefert Daten.
     */
    function usbquelle(tizen, jetzt, merkmale) {
        const fs = tizen.filesystem;
        const uhr = jetzt || Date.now;
        const aktiv = new Map();
        let kennung = 0;

        async function listen() {
            const alle = await new Promise((ok, err) => fs.listStorages(ok, err));
            const platten = alle.filter(s => s.type === "EXTERNAL" && s.state === "MOUNTED")
                .map(s => {
                    const info = merkmale ? merkmale(s) : s;
                    const name = info.name || null;
                    const groesse = info.gesamtBytes || info.totalSize || info.capacity;
                    const gesamtBytes = Number.isSafeInteger(groesse) && groesse > 0 ? groesse : null;
                    const merkmal = name && gesamtBytes ? JSON.stringify([name, gesamtBytes]) : null;
                    return { label: s.label, name, gesamtBytes, merkmal };
                });
            return platten.map(p => {
                // resolve akzeptiert nur ein Label. Gleichnamige Ziele nie auf Verdacht öffnen.
                const mehrdeutig = !p.label || platten.some(q => q !== p && q.label === p.label);
                const doppelt = platten.some(q => q !== p && q.merkmal === p.merkmal);
                return Object.assign({}, p, { mehrdeutig, merkmal: doppelt ? null : p.merkmal });
            });
        }

        function abbrechen(label) {
            const lauf = aktiv.get(label);
            if (lauf) lauf.stoppen("abgebrochen");
        }

        async function scan(platte, optionen) {
            const { label } = platte;
            const { limit = Infinity, beiDatei } = optionen || {};
            if (platte.mehrdeutig || !label) throw new Error("Speicherlabel nicht eindeutig");
            if (limit !== Infinity && (!Number.isSafeInteger(limit) || limit < 0)) {
                throw new RangeError("Ungültiges Dateilimit");
            }
            abbrechen(label);
            const start = uhr();
            const ausgabe = {
                lauf: ++kennung, label, ordner: 0, dateien: 0, mp4: 0, bytes: 0,
                fehler: 0, meldungen: [], teilscan: false, grund: null, dauerMs: 0
            };
            let listener;
            let beenden;
            const ende = new Promise(ok => { beenden = ok; });

            function fehler(e) {
                ausgabe.fehler++;
                ausgabe.teilscan = true;
                ausgabe.meldungen.push(String(e));
            }

            function stoppen(grund) {
                if (aktiv.get(label) !== lauf) return;
                aktiv.delete(label);
                ausgabe.grund = grund;
                if (grund) ausgabe.teilscan = true;
                if (listener !== undefined) {
                    try { fs.removeStorageStateChangeListener(listener); }
                    catch (e) { fehler(e); }
                }
                ausgabe.dauerMs = uhr() - start;
                beenden(ausgabe);
            }

            const lauf = { stoppen };
            aktiv.set(label, lauf);
            const aktuell = () => aktiv.get(label) === lauf;

            async function durchlaufen() {
                if (limit === 0) return stoppen("Limit");
                const warnung = () => ausgabe.meldungen.push("Speicherüberwachung nicht verfügbar");
                try {
                    if (!fs.addStorageStateChangeListener || !fs.removeStorageStateChangeListener) {
                        warnung();
                    } else {
                        listener = fs.addStorageStateChangeListener(s => {
                            if (aktuell() && s.label === label && s.state !== "MOUNTED") {
                                fehler("Speicher entfernt");
                                stoppen("entfernt");
                            }
                        }, () => { if (aktuell()) warnung(); });
                    }
                } catch (e) {
                    warnung();
                }
                const wurzel = await new Promise((ok, err) => fs.resolve(label, ok, err, "r"));
                const offen = [{ ordner: wurzel, pfad: "" }];
                while (aktuell() && offen.length) {
                    const { ordner, pfad } = offen.pop();
                    let inhalt;
                    try {
                        inhalt = await new Promise((ok, err) => ordner.listFiles(ok, err));
                    } catch (e) {
                        if (aktuell()) fehler(e);
                        continue;
                    }
                    if (!aktuell()) return;
                    for (const datei of inhalt) {
                        if (!aktuell()) return;
                        if (ausgabe.dateien >= limit) return stoppen("Limit");
                        try {
                            const relativ = pfad + datei.name;
                            if (datei.isDirectory) {
                                ausgabe.ordner++;
                                offen.push({ ordner: datei, pfad: relativ + "/" });
                            } else if (datei.isFile) {
                                ausgabe.dateien++;
                                if (/\.mp4$/i.test(datei.name)) ausgabe.mp4++;
                                const bytes = datei.fileSize;
                                if (Number.isSafeInteger(bytes) && bytes >= 0) ausgabe.bytes += bytes;
                                else fehler("Dateigröße unbekannt");
                                if (beiDatei) beiDatei(datei, relativ);
                            }
                        } catch (e) {
                            if (aktuell()) fehler(e);
                        }
                    }
                    if (ausgabe.dateien >= limit && offen.length) return stoppen("Limit");
                }
                stoppen(null);
            }

            durchlaufen().catch(e => {
                if (aktuell()) {
                    fehler(e);
                    stoppen("Fehler");
                }
            });
            return ende;
        }

        function uri(datei) {
            const wert = datei.toURI();
            if (!/^file:\/\/\/[^/]/i.test(wert)) throw new Error("Keine absolute lokale Datei-URI");
            return wert;
        }

        function leseprobe(pfad, anzahl = 65536) {
            if (!Number.isSafeInteger(anzahl) || anzahl < 1) throw new RangeError("Ungültige Länge");
            const handle = fs.openFile(pfad, "r");
            try {
                return handle.readData(Math.min(anzahl, 65536));
            } finally {
                handle.close();
            }
        }

        return { listen, scan, abbrechen, uri, leseprobe };
    }

    if (typeof window !== "undefined") {
        window.FATV = window.FATV || {};
        window.FATV.usbquelle = usbquelle;
    }
    if (typeof module !== "undefined" && module.exports) module.exports = usbquelle;
}());
