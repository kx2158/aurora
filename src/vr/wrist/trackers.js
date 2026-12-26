/**
 * Tracker battery helpers for the wrist: names, ordering, colour, and a layout that adapts to however many
 * devices you have (3 trackers get big tiles, 8 get small ones). Pure, so it can be tested without VR.
 * A device row from OpenVR is [type, state, charging, percent, tracking, role].
 */

const ROLE_NAMES = [
    ['waist', 'Hip'],
    ['hip', 'Hip'],
    ['chest', 'Chest'],
    ['left_foot', 'L Foot'],
    ['right_foot', 'R Foot'],
    ['left_knee', 'L Knee'],
    ['right_knee', 'R Knee'],
    ['left_elbow', 'L Elbow'],
    ['right_elbow', 'R Elbow'],
    ['left_shoulder', 'L Shoulder'],
    ['right_shoulder', 'R Shoulder'],
    ['camera', 'Camera'],
    ['keyboard', 'Keyboard']
];
const ORDER = ROLE_NAMES.map((r) => r[1]).filter((n, i, a) => a.indexOf(n) === i);

/** A short name for a tracker from SteamVR's role string (vive_tracker_left_foot, ...), or "Tracker n". */
export function trackerName(role, n) {
    const r = String(role || '').toLowerCase();
    const hit = ROLE_NAMES.find((x) => r.includes(x[0]));
    return hit ? hit[1] : `Tracker ${n}`;
}

/** Green from 40, amber from 20, red below. */
export function batteryTone(pct) {
    return pct >= 40 ? '#4fe3a0' : pct >= 20 ? '#ffc86b' : '#ff6b7a';
}

const SHORT = { Headset: 'Head', 'Left controller': 'L Hand', 'Right controller': 'R Hand' };

/**
 * Splits OpenVR's device rows into { headset, controllers, trackers }. Only connected devices count.
 * Every entry is { name, short, pct, charging }; pct is -1 when the device does not report a battery (yet).
 * Trackers are in body order (hip, chest, feet, knees, ...). One that acts as a controller is still a tracker here.
 */
export function buildDevices(rows) {
    const out = { headset: null, controllers: [], trackers: [] };
    let spare = 0;
    for (const d of Array.isArray(rows) ? rows : []) {
        if (!Array.isArray(d) || d[1] !== 'connected') continue;
        const n = parseInt(d[3], 10);
        const pct = d[6] === 'nobattery' || !Number.isFinite(n) ? -1 : Math.max(0, Math.min(100, n));
        const charging = d[2] === 'charging';
        const make = (name) => ({ name, short: SHORT[name] || name.replace('Tracker ', 'T'), pct, charging });
        if (d[0] === 'headset') out.headset = make('Headset');
        else if (d[0] === 'leftController') out.controllers.push(make('Left controller'));
        else if (d[0] === 'rightController') out.controllers.push(make('Right controller'));
        else if (d[0] === 'tracker' || d[0] === 'controller') {
            const name = trackerName(d[5], spare + 1);
            if (name.startsWith('Tracker ')) spare++;
            out.trackers.push(make(name));
        }
    }
    out.controllers.sort((a, b) => a.name.localeCompare(b.name));
    out.trackers.sort((a, b) => {
        const ia = ORDER.indexOf(a.name);
        const ib = ORDER.indexOf(b.name);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.name.localeCompare(b.name);
    });
    return out;
}

/** Everything with a battery reading, in wearing order: headset, controllers, trackers. */
export function allDevices(devs) {
    return [...(devs.headset ? [devs.headset] : []), ...devs.controllers, ...devs.trackers];
}
export const withBattery = (list) => (list || []).filter((d) => d.pct >= 0);

/** One line of text for the watch faces that have no room for tiles, the emptiest first so it is never cut off. */
export function batteryLine(list) {
    return [...list]
        .sort((a, b) => a.pct - b.pct)
        .map((d) => `${d.short} ${d.pct}%`).join('  ');
}

/** The device with the least charge, or null. */
export function lowestOf(list) {
    let low = null;
    for (const d of list || []) if (!low || d.pct < low.pct) low = d;
    return low;
}

/**
 * Fits n cells into a w x h box. Tries 1..maxCols columns and keeps the one with the biggest cells
 * (cells are wanted about `ratio` times wider than tall). Returns { cols, rows, cw, ch, cells: [{ x, y }] }.
 */
export function layoutGrid(n, w, h, opts = {}) {
    const { gap = 8, maxCols = 4, ratio = 1.6, minW = 0, maxH = Infinity } = opts;
    if (n <= 0) return { cols: 0, rows: 0, cw: 0, ch: 0, cells: [] };
    let best = null;
    for (let cols = 1; cols <= Math.min(maxCols, n); cols++) {
        const rows = Math.ceil(n / cols);
        const cw = (w - gap * (cols - 1)) / cols;
        const ch = Math.min(maxH, (h - gap * (rows - 1)) / rows);
        if (cw < minW || ch <= 0) continue;
        const score = Math.min(cw / ratio, ch);
        if (!best || score > best.score + 0.01) best = { cols, rows, cw, ch, score };
    }
    if (!best) {
        const cols = Math.min(maxCols, n);
        const rows = Math.ceil(n / cols);
        best = { cols, rows, cw: (w - gap * (cols - 1)) / cols, ch: Math.max(1, Math.min(maxH, (h - gap * (rows - 1)) / rows)) };
    }
    const cells = [];
    for (let i = 0; i < n; i++) {
        const col = i % best.cols;
        const row = Math.floor(i / best.cols);
        // a short last row is centred, so 5 tiles in 3 columns do not leave a hole on the right
        const inRow = row === best.rows - 1 ? n - row * best.cols : best.cols;
        const shift = ((best.cols - inRow) * (best.cw + gap)) / 2;
        cells.push({ x: Math.round(col * (best.cw + gap) + shift), y: Math.round(row * (best.ch + gap)) });
    }
    return { cols: best.cols, rows: best.rows, cw: Math.round(best.cw), ch: Math.round(best.ch), cells };
}

/** Tiles for the watch strip: the lowest `max` trackers when there are too many, plus how many were left out. */
export function stripTiles(trackers, max = 8) {
    const list = trackers || [];
    if (list.length <= max) return { shown: list, more: 0 };
    const keep = list
        .map((d, i) => ({ d, i }))
        .sort((a, b) => a.d.pct - b.d.pct || a.i - b.i)
        .slice(0, max)
        .sort((a, b) => a.i - b.i)
        .map((x) => x.d);
    return { shown: keep, more: list.length - max };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Tiles for the watch strip (one row, sized to the count): [{ name, pct, charging, tone, x, y, w, h, pf, nf }]. */
export function watchStrip(trackers, w = 440, h = 62, max = 8) {
    const { shown, more } = stripTiles(trackers, max);
    const g = layoutGrid(shown.length, w, h, { gap: 8, maxCols: 8, ratio: 1.3, minW: 44 });
    const tiles = shown.map((d, i) => ({
        ...d,
        tone: batteryTone(d.pct),
        x: g.cells[i].x,
        y: g.cells[i].y,
        w: g.cw,
        h: g.ch,
        pf: clamp(Math.round(Math.min(g.cw * 0.4, g.ch * 0.44)), 16, 30),
        nf: clamp(Math.round(g.cw * 0.23), 12, 16)
    }));
    return { tiles, more, low: lowestOf(trackers) };
}

/** Rows for the full list page: one column for a few devices, two when there are many; rows shrink to fit. */
export function pageRows(devices, w = 440, h = 372) {
    const n = devices.length;
    const g = layoutGrid(n, w, h, { gap: 16, maxCols: n > 6 ? 2 : 1, ratio: 4, maxH: 84 });
    return devices.map((d, i) => ({
        ...d,
        name: g.cols > 1 && d.short ? d.short : d.name,
        tone: d.pct < 0 ? '#9a9b99' : batteryTone(d.pct),
        x: g.cells[i].x,
        y: g.cells[i].y,
        w: g.cw,
        h: g.ch,
        nf: clamp(Math.round(g.ch * 0.34), 14, 24),
        pf: clamp(Math.round(g.ch * 0.42), 16, 30)
    }));
}

/** Battery colours for Neon's glass faces: nothing special while it is fine, amber from 40 down, red under 20. */
export function faceTones(dark) {
    return (pct) => (pct >= 40 ? '' : pct >= 20 ? (dark ? '#ffcf7a' : '#8a4300') : dark ? '#ff9aae' : '#b00036');
}

/** Places the buttons of your own wrist menu: `cols` per row, as tall as the room allows, a short last row fills its width. */
export function mineGrid(items, cols, top, { left = 34, width = 444, bottom = 482, gap = 10 } = {}) {
    const rows = Math.ceil(items.length / cols);
    if (!rows) return [];
    const h = Math.min(104, Math.floor((bottom - top - gap * (rows - 1)) / rows));
    return items.map((it, i) => {
        const row = Math.floor(i / cols);
        const n = row === rows - 1 ? items.length - row * cols : cols;
        const w = (width - gap * (n - 1)) / n;
        const longest = Math.max(...String(it.label).split(' ').map((x) => x.length));
        const lines = h >= 58 ? 2 : 1;
        const perLine = lines === 2 ? Math.max(longest, String(it.label).length / 2) : String(it.label).length;
        return {
            ...it,
            x: Math.round(left + (i % cols) * (w + gap)),
            y: Math.round(top + row * (h + gap)),
            w: Math.round(w),
            h,
            f: Math.max(15, Math.min(24, Math.floor((w - 18) / (perLine * 0.56))))
        };
    });
}
