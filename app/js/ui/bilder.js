/* FilmArchiv TV – Titelbilder einmalig verkleinern (Canvas, JPEG) bevor sie in wgt-private gespeichert werden. */
(function () {
    "use strict";
    var MAX_B = 480, MAX_H = 640;
    function verkleinern(bytes, mime) {
        return new Promise(function (ok) {
            var fertig = false, url;
            function original() { if (!fertig) { fertig = true; if (url) URL.revokeObjectURL(url); ok({ bytes: bytes, mime: mime }); } }
            setTimeout(original, 8000);
            try {
                url = URL.createObjectURL(new Blob([bytes], { type: mime }));
                var bild = new Image();
                bild.onerror = original;
                bild.onload = function () {
                    var f = Math.min(1, MAX_B / bild.naturalWidth, MAX_H / bild.naturalHeight);
                    var c = document.createElement("canvas");
                    c.width = Math.max(1, Math.round(bild.naturalWidth * f)); c.height = Math.max(1, Math.round(bild.naturalHeight * f));
                    var g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(bild, 0, 0, c.width, c.height);
                    c.toBlob(function (blob) {
                        if (!blob) return original();
                        var r = new FileReader();
                        r.onload = function () { if (fertig) return; fertig = true; URL.revokeObjectURL(url); ok({ bytes: new Uint8Array(r.result), mime: "image/jpeg" }); };
                        r.onerror = original;
                        r.readAsArrayBuffer(blob);
                    }, "image/jpeg", 0.86);
                };
                bild.src = url;
            } catch (e) { original(); }
        });
    }
    window.FATV = window.FATV || {};
    window.FATV.bilder = { verkleinern: verkleinern };
}());
