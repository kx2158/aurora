/**
 * Where everything goes on the wrist menu, for each design. Pure maths on a 512 x 512 square, shared by the headset page,
 * the editor in the app and the tests. Every cell has the box the laser can hit: { ...item, i, x, y, w, h }.
 */
import { withBattery } from './trackers';

export const SIDE = 512;
const round = Math.round;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** A label in at most two lines, split where the lines are most even. */
export function twoLines(label) {
    const words = String(label).split(' ');
    if (words.length < 2) return [String(label)];
    let best = null;
    for (let i = 1; i < words.length; i++) {
        const a = words.slice(0, i).join(' ');
        const b = words.slice(i).join(' ');
        const score = Math.max(a.length, b.length);
        if (!best || score < best.score) best = { score, lines: [a, b] };
    }
    return best.lines;
}
/** Font size at which the label (in one or two lines) fits a width. */
export function fitText(label, width, max, min = 14, lines = 2) {
    const longest = lines === 2 ? Math.max(...twoLines(label).map((x) => x.length)) : String(label).length;
    return clamp(Math.floor(width / (longest * 0.55)), min, max);
}

const polar = (r, deg) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [256 + r * Math.cos(a), 256 + r * Math.sin(a)];
};
/** A slice of a ring with rounded corners. Angles in degrees, clockwise from the top. */
export function ringSlice(r0, r1, from, to, corner = 14) {
    const p = (r, d) => polar(r, d).map((v) => v.toFixed(1)).join(' ');
    const o = (corner / r1) * 57.3;
    const n = (corner / r0) * 57.3;
    const big = to - from > 180 ? 1 : 0;
    return `M${p(r1 - corner, from)}Q${p(r1, from)} ${p(r1, from + o)}A${r1} ${r1} 0 ${big} 1 ${p(r1, to - o)}Q${p(r1, to)} ${p(r1 - corner, to)}L${p(r0 + corner, to)}Q${p(r0, to)} ${p(r0, to - n)}A${r0} ${r0} 0 ${big} 0 ${p(r0, from + n)}Q${p(r0, from)} ${p(r0 + corner, from)}Z`;
}

/** Halo: the ring of the logo, cut into buttons. The opening of 54 degrees at the top stays and holds the close button. */
function halo(items) {
    const n = items.length;
    const two = n > 11;
    const outer = two ? Math.ceil(n * 0.62) : n;
    const rings = two ? [[172, 252, items.slice(0, outer)], [88, 166, items.slice(outer)]] : [[n > 7 ? 144 : 136, 252, items]];
    const cells = [];
    for (const [r0, r1, list] of rings) {
        const step = 306 / Math.max(1, list.length);
        const gap = (3.5 / ((r0 + r1) / 2)) * 57.3;
        const mid = (r0 + r1) / 2;
        const chord = 2 * mid * Math.sin((Math.min(step, 120) * Math.PI) / 360);
        list.forEach((it, k) => {
            const from = 27 + k * step + gap;
            const to = 27 + (k + 1) * step - gap;
            const [cx, cy] = polar(mid, (from + to) / 2);
            const size = Math.min(r1 - r0, chord - 8);
            // how wide a word can be: across the ring at the sides, along it at the top and bottom
            const lean = ((((from + to) / 2) % 180) * Math.PI) / 180;
            const text = Math.min((r1 - r0) / Math.max(0.01, Math.abs(Math.sin(lean))), chord / Math.max(0.01, Math.abs(Math.cos(lean)))) - 14;
            cells.push({ ...it, i: cells.length, d: ringSlice(r0, r1, from, to, 14), cx: round(cx), cy: round(cy), x: round(cx - size / 2), y: round(cy - size / 2), w: round(size), h: round(size), text: Math.min(text, 124) });
        });
    }
    return { cells, hole: rings[rings.length - 1][0] };
}

/** Record: the cover in the middle like a label, the buttons around it. The place at the top belongs to the close button. */
function record(items) {
    const slots = items.length + 1;
    const ring = slots > 12 ? 212 : 196;
    const r = Math.min(50, ring * Math.sin(Math.PI / Math.max(slots, 6)) - 3, 252 - ring);
    const cells = items.map((it, i) => {
        const [x, y] = polar(ring, ((i + 1) * 360) / slots);
        return { ...it, i, r, x: round(x - r), y: round(y - r), w: round(r * 2), h: round(r * 2) };
    });
    // no names once the buttons get too small to read them
    return { cells, small: r < 42, close: { y: round(256 - ring) }, hole: round(ring - r - 10) };
}

/** Sleeve: the cover and its title on top, the buttons in rows below. */
function sleeve(items) {
    const n = items.length;
    const cols = n <= 4 ? Math.max(2, n) : n === 5 || n === 6 || n === 9 ? 3 : 4;
    const rows = Math.ceil(n / cols);
    const gap = 10;
    const top = !rows ? 472 : rows === 1 ? 330 : rows === 2 ? 224 : rows === 3 ? 158 : 116;
    const w = (472 - gap * (cols - 1)) / cols;
    const h = (492 - 20 - top - gap * rows) / Math.max(1, rows);
    return {
        card: { h: top },
        cells: items.map((it, i) => ({ ...it, i, x: round(20 + (i % cols) * (w + gap)), y: round(20 + top + gap + Math.floor(i / cols) * (h + gap)), w: Math.floor(w), h: Math.floor(h) }))
    };
}

/** Sign: every button is a bent glass tube. */
function sign(items, top) {
    const n = items.length;
    const cols = n <= 4 ? 2 : n <= 9 ? 3 : 4;
    const rows = Math.ceil(n / cols);
    const h = Math.min(150, (478 - top) / Math.max(1, rows));
    const start = top + (478 - top - h * rows) / 2;
    return {
        cells: items.map((it, i) => {
            const row = Math.floor(i / cols);
            const inRow = row === rows - 1 ? n - row * cols : cols;
            const w = 444 / cols;
            return { ...it, i, x: round(34 + ((cols - inRow) * w) / 2 + (i % cols) * w), y: round(start + row * h), w: round(w), h: Math.floor(h) };
        })
    };
}

const packed = new Map();
/** Bubbles: circles that push each other apart until they fit. The same number of buttons always gives the same picture. */
function pack(n, bottom) {
    const key = n + ':' + bottom;
    if (packed.has(key)) return packed.get(key);
    const area = 500 * (bottom - 6);
    const clock = n > 12 ? 74 : 86;
    const base = Math.min(92, Math.sqrt((area * (n > 5 ? 0.7 : 0.6) - Math.PI * clock * clock) / Math.max(1, n) / Math.PI));
    let best = null;
    for (let shrink = 1; shrink > 0.6 && !best; shrink -= 0.025) {
        const all = [
            { r: 27, x: 474, y: 38, still: true },
            { r: clock, x: 256, y: bottom / 2 },
            ...Array.from({ length: n }, (_, i) => {
                const a = i * 2.399 - 1.9;
                const d = 60 + 165 * Math.sqrt((i + 0.6) / n);
                return { r: base * shrink * (i === 0 ? 1.14 : [1, 0.93, 1.05, 0.97][i % 4]), x: 256 + d * Math.cos(a), y: bottom / 2 + d * 0.85 * Math.sin(a) };
            })
        ];
        for (let step = 0; step < 900; step++) {
            for (let a = 0; a < all.length; a++) {
                for (let b = a + 1; b < all.length; b++) {
                    const p = all[a];
                    const q = all[b];
                    const dx = q.x - p.x || 0.01;
                    const dy = q.y - p.y;
                    const dist = Math.hypot(dx, dy);
                    const over = p.r + q.r + 5 - dist;
                    if (over <= 0) continue;
                    const kp = p.still ? 0 : q.still ? 1 : 0.5;
                    p.x -= (dx / dist) * over * kp;
                    p.y -= (dy / dist) * over * kp;
                    q.x += (dx / dist) * over * (1 - kp);
                    q.y += (dy / dist) * over * (1 - kp);
                }
            }
            for (const p of all) {
                if (p.still) continue;
                p.x = clamp(p.x, p.r + 6, 506 - p.r);
                p.y = clamp(p.y, p.r + 6, bottom - p.r);
            }
        }
        const clean = all.every((p, a) => all.every((q, b) => b <= a || Math.hypot(p.x - q.x, p.y - q.y) >= p.r + q.r - 0.5));
        if (clean) best = all;
        else if (shrink <= 0.65) best = all;
    }
    const out = { clock: best[1], spots: best.slice(2) };
    packed.set(key, out);
    return out;
}
function bubbles(items, bottom) {
    const { clock, spots } = pack(items.length, bottom);
    return { clock, cells: items.map((it, i) => ({ ...it, i, r: spots[i].r, x: round(spots[i].x - spots[i].r), y: round(spots[i].y - spots[i].r), w: round(spots[i].r * 2), h: round(spots[i].r * 2) })) };
}

/** Blocks: tiles of different sizes that always fill the whole square. The first button is the biggest. */
export function blockSpans(n) {
    if (n <= 0) return { rows: 0, spans: [] };
    if (n === 1) return { rows: 2, spans: [[0, 0, 4, 2]] };
    if (n === 2) return { rows: 2, spans: [[0, 0, 2, 2], [2, 0, 2, 2]] };
    if (n === 3) return { rows: 2, spans: [[0, 0, 2, 2], [2, 0, 2, 1], [2, 1, 2, 1]] };
    const rows = Math.max(2, Math.ceil((n + 3) / 4));
    let wide = rows * 4 - n - 3;
    const free = Array.from({ length: rows }, () => [true, true, true, true]);
    const take = (c, r, w, h) => {
        for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) free[y][x] = false;
        return [c, r, w, h];
    };
    const spans = [take(0, 0, 2, 2)];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < 4; c++) {
            if (!free[r][c]) continue;
            // the wide ones alternate sides so they never stack into a column
            const w = wide > 0 && c < 3 && free[r][c + 1] && (r % 2 ? c >= 2 || wide > 1 : true) ? 2 : 1;
            if (w === 2) wide--;
            spans.push(take(c, r, w, 1));
        }
    }
    return { rows, spans };
}
function blocks(items, top, bottom) {
    const { rows, spans } = blockSpans(items.length);
    const gap = 8;
    const cw = (452 - gap * 3) / 4;
    const ch = (bottom - top - gap * (rows - 1)) / Math.max(1, rows);
    return {
        cells: spans.slice(0, items.length).map(([c, r, w, h], i) => ({
            ...items[i],
            i,
            x: round(30 + c * (cw + gap)),
            y: round(top + r * (ch + gap)),
            w: round(cw * w + gap * (w - 1)),
            h: round(ch * h + gap * (h - 1)),
            size: h === 2 ? 'big' : w === 2 ? 'wide' : 'small'
        }))
    };
}

const WIDTHS = { i: 0.27, l: 0.29, j: 0.3, t: 0.37, f: 0.36, r: 0.38, ' ': 0.25, m: 0.87, w: 0.8, M: 0.88, W: 0.95, 1: 0.56 };
const textWidth = (s) => [...String(s)].reduce((a, c) => a + (WIDTHS[c] ?? (/[A-Z]/.test(c) ? 0.67 : 0.57)), 0);
/** Poster: only words, every line set as large as the width allows, the way a gig poster is. */
function poster(items, top, bottom) {
    const n = items.length;
    if (!n) return { cells: [] };
    const width = 448;
    const room = bottom - top;
    const units = items.map((it) => textWidth(it.label));
    const SPACE = 0.62;
    const sizeOf = (a, b) => Math.min(96, width / (units.slice(a, b).reduce((x, y) => x + y, 0) + SPACE * (b - a - 1)));
    // for every number of lines the most even split (small dynamic programme), then the one that fills the room best
    let best = null;
    for (let k = 1; k <= n; k++) {
        const cost = Array.from({ length: k + 1 }, () => Array(n + 1).fill(Infinity));
        const from = Array.from({ length: k + 1 }, () => Array(n + 1).fill(0));
        const goal = units.reduce((x, y) => x + y, 0) / k;
        cost[0][0] = 0;
        for (let line = 1; line <= k; line++)
            for (let e = line; e <= n; e++)
                for (let s = line - 1; s < e; s++) {
                    const len = units.slice(s, e).reduce((x, y) => x + y, 0) + SPACE * (e - s - 1);
                    const c = cost[line - 1][s] + (len - goal) ** 2;
                    if (c < cost[line][e]) {
                        cost[line][e] = c;
                        from[line][e] = s;
                    }
                }
        const lines = [];
        for (let line = k, e = n; line > 0; line--) {
            lines.unshift([from[line][e], e]);
            e = from[line][e];
        }
        const sizes = lines.map(([a, b]) => sizeOf(a, b));
        const tall = sizes.reduce((x, y) => x + y * 1.16, 0);
        const scale = Math.min(1, room / tall);
        const fill = tall * scale * scale;
        if (!best || fill > best.fill) best = { fill, lines, sizes: sizes.map((s) => s * scale), tall: tall * scale };
    }
    const cells = [];
    let y = top + (room - best.tall) / 2;
    best.lines.forEach(([a, b], k) => {
        const f = best.sizes[k];
        const used = units.slice(a, b).reduce((p, q) => p + q, 0) * f;
        const space = b - a > 1 ? (width - used) / (b - a - 1) : 0;
        let x = 32;
        for (let i = a; i < b; i++) {
            const w = units[i] * f;
            const pad = Math.min(12, space ? space / 2 : 12);
            cells.push({ ...items[i], i, f, tx: x, tw: w, x: round(x - pad), y: round(y), w: round(w + pad * 2), h: round(f * 1.16) });
            x += w + space;
        }
        y += f * 1.16;
    });
    return { cells };
}

/** Everything a design needs to draw itself. `devices` are the rows with a battery, or null when they are switched off. */
export function menuLayout(cfg, devices) {
    const items = cfg.items || [];
    const bats = cfg.batteries ? withBattery(devices) : [];
    switch (cfg.design) {
        case 'record':
            return { bats, ...record(items) };
        case 'sleeve':
            return { bats, ...sleeve(items) };
        case 'sign':
            return { bats, ...sign(items, bats.length ? 174 : 108) };
        case 'bubbles':
            return { bats, ...bubbles(items, bats.length ? 428 : 506) };
        case 'blocks':
            return { bats, ...blocks(items, 100, bats.length ? 414 : 482) };
        case 'poster':
            return { bats, ...poster(items, 92, bats.length ? 418 : 480) };
        default:
            return { bats, ...halo(items) };
    }
}
