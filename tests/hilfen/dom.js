"use strict";
// Minimaler Ersatz für document/window: reicht für ui/app.js (Dialog, Tasten, Zeichnen); HTML wird nicht geparst.
function neuesElement(tag, reg) {
    const e = {
        tagName: String(tag || "div").toUpperCase(), kinder: [], attr: {}, klassen: new Set(), style: { setProperty() {}, removeProperty() {} }, textContent: "", id: "", entfernt: false, eltern: null, cache: {},
        get className() { return [...this.klassen].join(" "); }, set className(v) { this.klassen = new Set(String(v).split(/\s+/).filter(Boolean)); },
        get innerHTML() { return this._html || ""; }, set innerHTML(v) { this._html = String(v); this.cache = {}; },
        classList: null,
        appendChild(k) { k.eltern = this; this.kinder.push(k); if (k.id) reg.ids[k.id] = k; return k; },
        remove() { this.entfernt = true; if (this.eltern) this.eltern.kinder = this.eltern.kinder.filter((x) => x !== this); if (this.id && reg.ids[this.id] === this) delete reg.ids[this.id]; },
        querySelector(sel) { return this.cache[sel] || (this.cache[sel] = neuesElement("div", reg)); },
        querySelectorAll() { return []; },
        getAttribute(n) { return n in this.attr ? this.attr[n] : null; }, setAttribute(n, v) { this.attr[n] = String(v); }, removeAttribute(n) { delete this.attr[n]; },
        addEventListener() {}, focus() {}, blur() {}
    };
    e.classList = {
        add: (...c) => c.forEach((x) => e.klassen.add(x)), remove: (...c) => c.forEach((x) => e.klassen.delete(x)),
        toggle: (c, f) => { const an = f === undefined ? !e.klassen.has(c) : !!f; an ? e.klassen.add(c) : e.klassen.delete(c); return an; }, contains: (c) => e.klassen.has(c)
    };
    return e;
}

/** umgebung() -> { document, window, wurzel, timer: { liste, lauf(), anzahl() } } */
function umgebung() {
    const reg = { ids: {} };
    const wartend = [];
    const document = {
        createElement: (t) => neuesElement(t, reg),
        getElementById: (id) => reg.ids[id] || (id === "dialog" ? null : neuesElement("div", reg)),
        addEventListener() {}, activeElement: null,
        querySelector: () => neuesElement("div", reg), querySelectorAll: () => [], body: neuesElement("body", reg)
    };
    const timer = {
        setTimeout: (f, ms) => { wartend.push({ f, ms }); return wartend.length; },
        setInterval: () => 0, clearTimeout() {},
        lauf() { let n = 0; while (wartend.length) { const t = wartend.shift(); t.f(); n++; } return n; },
        anzahl: () => wartend.length
    };
    return { document, timer, wurzel: neuesElement("div", reg), reg };
}
module.exports = { umgebung, neuesElement };
