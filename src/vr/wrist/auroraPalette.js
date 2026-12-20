/**
 * The neon rainbow that glows on a press, drifts across the wrist menu and ran in the start animation.
 * It follows the accent colour: the same four-colour sweep, turned around the accent's hue, so a different accent
 * gives the same effect in different colours. A grey accent (no hue to turn) gets the original cyan, magenta,
 * violet and mint.
 */
const DEFAULT = ['#19f5ff', '#ff2bd6', '#7b5cff', '#3dff9a'];

function toHsl(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    const r = ((n >> 16) & 255) / 255;
    const g = ((n >> 8) & 255) / 255;
    const b = (n & 255) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    if (d === 0) return { h: 0, s: 0, l };
    const s = d / (1 - Math.abs(2 * l - 1));
    let h;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return { h: (h * 60 + 360) % 360, s, l };
}

const hsl = (h, s, l) => `hsl(${Math.round(((h % 360) + 360) % 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;

/** Four colours for the aurora, in order. */
export function auroraPalette(accent) {
    const c = toHsl(accent);
    if (!c || c.s < 0.25) return DEFAULT.slice();
    // neon: strong colour at a lightness that glows on a dark ground, whatever the accent was
    return [hsl(c.h, 1, 0.6), hsl(c.h + 70, 1, 0.62), hsl(c.h + 150, 0.95, 0.64), hsl(c.h - 60, 1, 0.6)];
}

/** The rainbow theme: the whole spectrum at full strength, whatever the accent is. */
const RAINBOW = ['#ff2b6d', '#ffe600', '#2bff88', '#2b9bff'];

export function applyAurora(accent, el = document.documentElement, rainbow = false, custom = null) {
    (custom && custom.length === 4 ? custom : rainbow ? RAINBOW : auroraPalette(accent)).forEach((color, i) => el.style.setProperty(`--aur${i + 1}`, color));
}
