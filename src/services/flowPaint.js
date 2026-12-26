/**
 * The moving colour behind the app: five colours that flow into each other, pastel most of the time, with one soft
 * ring of full neon running through every now and then (the logo's ripple, as light).
 *
 * It is painted into a tiny picture (72 x 45). Stretching that over the window is what makes it look blurred, so there
 * is no blur filter and no backdrop filter anywhere: one picture costs about a millisecond of one core and no GPU work
 * that would compete with VR.
 */
export const FLOW_W = 72;
export const FLOW_H = 45;

/**
 * The quiet one: a plain black or white page with two soft colours coming up from the bottom edge, drifting slowly.
 * A grain of half a step hides the bands that so weak a gradient would show.
 */
function paintSoft(d, time, colors, dark) {
    const t = time * 0.09;
    const spots = [
        { x: 0.76 + 0.1 * Math.sin(t), y: 1.02 + 0.06 * Math.cos(t * 1.3), c: colors[0], k: 0.92 },
        { x: 0.24 + 0.1 * Math.cos(t * 0.8), y: 1.06 + 0.06 * Math.sin(t * 1.1), c: colors[1], k: 1 }
    ];
    const base = dark ? 17 : 250;
    for (let y = 0, k = 0; y < FLOW_H; y++) {
        for (let x = 0; x < FLOW_W; x++, k += 4) {
            const out = [base, base, base];
            for (const s of spots) {
                const dx = (x / FLOW_W - s.x) / 0.36;
                const dy = (y / FLOW_H - s.y) / 0.4;
                const m = Math.exp(-(dx * dx + dy * dy)) * (dark ? 0.23 : 0.27) * s.k;
                for (let i = 0; i < 3; i++) out[i] += (s.c[i] - out[i]) * m;
            }
            const grain = ((x * 7 + y * 13 + ((x * y) % 5) * 3) % 16) / 16 - 0.5;
            for (let i = 0; i < 3; i++) d[k + i] = out[i] + grain;
            d[k + 3] = 255;
        }
    }
}

/**
 * @param {Uint8ClampedArray} d RGBA pixels, FLOW_W x FLOW_H
 * @param {number} time seconds
 * @param {number[][]} colors five [r, g, b]
 * @param {{ mood: 'soft'|'pastel'|'pulse'|'neon', dark: boolean }} opts
 */
export function paintFlow(d, time, colors, { mood = 'pulse', dark = false } = {}) {
    if (mood === 'soft') return paintSoft(d, time, colors, dark);
    const t = time * 0.16;
    const px = [];
    const py = [];
    for (let i = 0; i < 5; i++) {
        px.push(0.62 * Math.sin(t * (0.6 + i * 0.13) + i * 1.9));
        py.push(0.42 * Math.cos(t * (0.5 + i * 0.17) + i * 2.6));
    }
    // the flash: every 13 seconds a ring starts from a new place
    const beat = time / 13;
    const n = Math.floor(beat);
    const cx = 0.5 + 0.45 * Math.sin(n * 2.4);
    const cy = 0.5 + 0.4 * Math.cos(n * 1.7);
    const front = (beat - n) * 2.4 - 0.25;
    for (let y = 0, k = 0; y < FLOW_H; y++) {
        for (let x = 0; x < FLOW_W; x++, k += 4) {
            const u0 = (x / FLOW_W - 0.5) * 1.6;
            const v0 = y / FLOW_H - 0.5;
            const a = 0.9 * Math.sin(t * 0.7 + 2.2 * Math.sqrt(u0 * u0 + v0 * v0));
            const c = Math.cos(a);
            const s = Math.sin(a);
            const ru = u0 * c - v0 * s;
            const rv = u0 * s + v0 * c;
            const u = ru + 0.22 * Math.sin(3.1 * rv + t * 1.9);
            const v = rv + 0.22 * Math.sin(2.7 * ru - t * 1.5);
            let r = 0;
            let g = 0;
            let b = 0;
            let w = 0;
            for (let i = 0; i < 5; i++) {
                const dx = u - px[i];
                const dy = v - py[i];
                const q = 1 / (0.075 + dx * dx + dy * dy);
                const m = q * q;
                r += colors[i][0] * m;
                g += colors[i][1] * m;
                b += colors[i][2] * m;
                w += m;
            }
            let z = mood === 'neon' ? 1 : 0;
            if (mood === 'pulse') {
                const ex = (x / FLOW_W - cx) * 1.6;
                const ey = y / FLOW_H - cy;
                const e = (Math.sqrt(ex * ex + ey * ey) - front) / 0.34;
                z = Math.exp(-e * e);
            }
            if (dark) {
                const m = (0.2 + 0.3 * z) / w;
                d[k] = 13 + r * m;
                d[k + 1] = 11 + g * m;
                d[k + 2] = 20 + b * m;
            } else {
                const m = 0.42 + 0.5 * z;
                d[k] = 250 + (r / w - 250) * m;
                d[k + 1] = 247 + (g / w - 247) * m;
                d[k + 2] = 255 + (b / w - 255) * m;
            }
            d[k + 3] = 255;
        }
    }
}
