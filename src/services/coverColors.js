/**
 * The two colours the ombre takes from a cover, softened so they never shout: no Vue and no DOM, so it can be tested.
 */
function toHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const hi = Math.max(r, g, b);
    const lo = Math.min(r, g, b);
    const l = (hi + lo) / 2;
    const d = hi - lo;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
}
function toHex(h, s, l) {
    const a = s * Math.min(l, 1 - l);
    const f = (n) => {
        const k = (n + h / 30) % 12;
        return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
            .toString(16)
            .padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
}
const apart = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/** @param {ArrayLike<number>} px RGBA pixels of the (small) cover. Returns five colours, the first two lead. */
export function coverPalette(px) {
    const bins = Array.from({ length: 24 }, () => ({ w: 0, x: 0, y: 0, s: 0 }));
    let all = 0;
    let colour = 0;
    for (let i = 0; i + 3 < px.length; i += 4) {
        const [h, s, l] = toHsl(px[i], px[i + 1], px[i + 2]);
        all++;
        // near black and near white have a hue on paper only
        const w = s * (1 - Math.abs(2 * l - 1));
        if (w < 0.08) continue;
        colour += w;
        const b = bins[Math.floor(h / 15) % 24];
        const a = (h * Math.PI) / 180;
        b.w += w;
        b.x += Math.cos(a) * w;
        b.y += Math.sin(a) * w;
        b.s += s * w;
    }
    // a black and white cover gives a black and white ombre
    if (!all || colour / all < 0.02) return ['#a8a8a8', '#7c7c7c', '#a8a8a8', '#7c7c7c', '#929292'];
    const hues = bins
        .filter((b) => b.w)
        .map((b) => ({ h: ((Math.atan2(b.y, b.x) * 180) / Math.PI + 360) % 360, w: b.w, s: b.s / b.w }))
        .sort((a, b) => b.w - a.w);
    const one = hues[0];
    // the second one has to be another colour, and more than a few stray pixels; else a close neighbour of the first
    const two = hues.find((x) => apart(x.h, one.h) >= 40 && x.w > one.w * 0.08) || { h: (one.h + 32) % 360, s: one.s };
    const soft = (c, l) => toHex(c.h, Math.min(0.62, Math.max(0.28, c.s)), l);
    return [soft(one, 0.62), soft(two, 0.62), soft(one, 0.72), soft(two, 0.72), soft(one, 0.56)];
}
