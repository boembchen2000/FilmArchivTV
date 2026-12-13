"use strict";
// Statische Prüfung der Stylesheets auf Konstrukte, die Chromium 69 (Tizen 5.5) nicht kennt oder die ganze Regeln/Selektorlisten verwerfen lassen.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const roh = fs.readFileSync(path.join(__dirname, "..", "app", "css", "app.css"), "utf8");
const css = roh.replace(/\/\*[\s\S]*?\*\//g, "");

test("CSS: keine Variablen, keine neuen Pseudoklassen, keine neuen Farb-/Funktionssyntaxen", () => {
    const verboten = [
        [/var\(/, "CSS-Variablen"], [/--[a-z]/i, "Custom Properties"], [/:focus-visible/, ":focus-visible"], [/:is\(/, ":is()"], [/:where\(/, ":where()"],
        [/:has\(/, ":has()"], [/:not\([^)]*,/, ":not() mit Selektorliste"], [/:focus-within/, ":focus-within"], [/:matches\(/, ":matches()"], [/@supports/, "@supports"], [/@container/, "@container"],
        [/\brgba?\(\s*\d+\s+\d+/, "rgb() mit Leerzeichen-Syntax"], [/\/\s*\.?\d+%?\s*\)/, "Schrägstrich-Alpha"], [/\bhsla?\(/, "hsl()"], [/color-mix\(/, "color-mix()"],
        [/\binset\s*:/, "inset"], [/aspect-ratio/, "aspect-ratio"], [/\bclamp\(|\bmin\(|\bmax\(/, "clamp/min/max"], [/(^|[;{\s])gap\s*:/, "gap außerhalb von column-gap/row-gap"],
        [/backdrop-filter/, "backdrop-filter"], [/\bplace-(items|content|self)/, "place-*"], [/accent-color|scroll-snap|overscroll|:focus-ring/, "neuere Eigenschaften"]
    ];
    for (const [re, name] of verboten) assert.ok(!re.test(css), "verboten: " + name);
});

test("CSS: Selektoren verwenden nur bekannte Pseudoklassen/-elemente; jede Regel hat eine Deklarationsliste", () => {
    const regeln = css.replace(/@font-face\s*\{[^}]*\}/g, "").replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, "");
    const erlaubt = new Set(["after", "before", "focus", "placeholder", "not"]);
    const sel = regeln.match(/[^{}]+(?=\{)/g) || [];
    assert.ok(sel.length > 100);
    for (const s of sel) {
        for (const m of s.matchAll(/::?([a-z-]+)/g)) assert.ok(erlaubt.has(m[1]), "unbekannte Pseudo-Angabe " + m[0] + " in " + s.trim());
        assert.ok(!/[>+~]\s*[>+~]/.test(s), "doppelte Kombinatoren in " + s.trim());
    }
    assert.strictEqual((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length, "Klammern ausgeglichen");
});

test("CSS: transition nur auf transform/opacity (nie auf background, color, all); !important nur im Player-Block", () => {
    for (const m of css.matchAll(/transition\s*:([^;}]*)/g)) assert.ok(!/background|color|\ball\b|border|box-shadow/.test(m[1]), "transition: " + m[1]);
    for (const m of css.matchAll(/[^{}]*\{[^}]*!important[^}]*\}/g)) assert.match(m[0], /player-aktiv|\.sichtbar-bis-fokus/, "!important nur im Player-Block: " + m[0].slice(0, 80));
});

test("CSS: Fokusregeln – Navigation bernstein/dunkel, Knöpfe weiß/dunkel; keine Regel setzt auf fokussierten Elementen helle Schrift auf heller Fläche", () => {
    assert.match(css, /\.nav span\.fn,\.nav span\.on\.fn\{color:#141414;-webkit-text-fill-color:#141414;background:#f2b33d/);
    assert.match(css, /\.btn\.f\{background:#fff;color:#0b0b0e;-webkit-text-fill-color:#0b0b0e;/);
    for (const m of css.matchAll(/([^{}]*\.(?:f|fn)\b[^{}]*)\{([^}]*)\}/g)) {
        const d = m[2], bg = /background(?:-color)?:\s*(#fff\b|#ffffff|#f2b33d)/i.test(d), fg = d.match(/(?:^|;)\s*color:\s*([^;]+)/);
        if (bg && fg) assert.match(fg[1].trim(), /^#(0b0b0e|141414|000)/i, "Fokusregel mit heller Fläche braucht dunkle Schrift: " + m[1].trim());
    }
});
