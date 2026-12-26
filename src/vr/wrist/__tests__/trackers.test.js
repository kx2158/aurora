import { describe, expect, it } from 'vitest';

import { allDevices, batteryLine, batteryTone, buildDevices, layoutGrid, lowestOf, pageRows, stripTiles, trackerName, watchStrip, withBattery } from '../trackers.js';

const row = (type, pct, role, st = 'connected', ch = 'discharging') => [type, st, ch, String(pct), 'Running_OK', role];

describe('trackerName', () => {
    it('reads the SteamVR role', () => {
        expect(trackerName('vive_tracker_waist', 1)).toBe('Hip');
        expect(trackerName('vive_tracker_left_foot', 1)).toBe('L Foot');
        expect(trackerName('', 3)).toBe('Tracker 3');
    });
});

describe('batteryTone', () => {
    it('is green, amber, red', () => {
        expect(batteryTone(80)).toBe('#4fe3a0');
        expect(batteryTone(25)).toBe('#ffc86b');
        expect(batteryTone(5)).toBe('#ff6b7a');
    });
});

describe('buildDevices', () => {
    it('keeps connected devices, orders trackers by body part and numbers unknown ones', () => {
        const d = buildDevices([
            row('tracker', 40, 'vive_tracker_right_foot'),
            row('tracker', 90, 'vive_tracker_waist'),
            row('tracker', 10, ''),
            row('tracker', 55, 'vive_tracker_chest', 'disconnected'),
            row('rightController', 70),
            row('leftController', 80),
            row('headset', 64),
            row('base', 100)
        ]);
        expect(d.trackers.map((t) => t.name)).toEqual(['Hip', 'R Foot', 'Tracker 1']);
        expect(d.controllers.map((c) => c.name)).toEqual(['Left controller', 'Right controller']);
        expect(d.headset.pct).toBe(64);
        expect(lowestOf(d.trackers).name).toBe('Tracker 1');
    });
    it('keeps a tracker that acts as a controller, and one with no reading is not 0%', () => {
        const d = buildDevices([
            row('headset', 71),
            row('controller', 33, 'vive_tracker_left_foot'),
            [...row('tracker', 100, 'vive_tracker_waist'), 'nobattery']
        ]);
        expect(d.trackers.map((t) => [t.name, t.pct])).toEqual([['Hip', -1], ['L Foot', 33]]);
        const shown = withBattery(allDevices(d));
        expect(batteryLine(shown)).toBe('L Foot 33%  Head 71%');
        expect(lowestOf(shown).name).toBe('L Foot');
    });
    it('survives junk', () => {
        expect(buildDevices(null).trackers).toEqual([]);
        expect(buildDevices([null, ['tracker']]).trackers).toEqual([]);
    });
});

describe('layoutGrid', () => {
    it('gives 3 trackers one big row and 8 a compact grid', () => {
        const a = layoutGrid(3, 440, 66, { minW: 62, ratio: 1.3 });
        const b = layoutGrid(8, 440, 66, { minW: 62, ratio: 1.3 });
        expect(a.cols).toBe(3);
        expect(a.cw).toBeGreaterThan(b.cw);
        expect(a.cells).toHaveLength(3);
        expect(b.cells).toHaveLength(8);
    });
    it('keeps every cell inside the box and centres a short last row', () => {
        const g = layoutGrid(5, 440, 200, { maxCols: 3, ratio: 1.6 });
        for (const c of g.cells) {
            expect(c.x).toBeGreaterThanOrEqual(0);
            expect(c.x + g.cw).toBeLessThanOrEqual(441);
            expect(c.y + g.ch).toBeLessThanOrEqual(201);
        }
        expect(g.cells[3].x).toBeGreaterThan(0);
    });
    it('handles none', () => {
        expect(layoutGrid(0, 100, 100).cells).toEqual([]);
    });
});

describe('stripTiles', () => {
    it('shows the lowest ones when there are too many', () => {
        const list = Array.from({ length: 10 }, (_, i) => ({ name: 'T' + i, pct: 100 - i * 10 }));
        const s = stripTiles(list, 8);
        expect(s.shown).toHaveLength(8);
        expect(s.more).toBe(2);
        expect(s.shown.some((d) => d.pct === 10)).toBe(true);
        expect(s.shown.some((d) => d.pct === 100)).toBe(false);
    });
});

describe('watchStrip and pageRows', () => {
    const mk = (n) => Array.from({ length: n }, (_, i) => ({ name: 'T' + i, pct: 90 - i * 10, charging: false }));
    it('makes bigger tiles for fewer trackers and keeps them inside the strip', () => {
        const three = watchStrip(mk(3));
        const eight = watchStrip(mk(8));
        expect(three.tiles[0].w).toBeGreaterThan(eight.tiles[0].w);
        for (const t of eight.tiles) expect(t.x + t.w).toBeLessThanOrEqual(441);
        expect(watchStrip(mk(10)).more).toBe(2);
        expect(watchStrip([]).tiles).toEqual([]);
    });
    it('switches to two columns for many devices', () => {
        expect(new Set(pageRows(mk(4)).map((r) => r.x)).size).toBe(1);
        const nine = pageRows(mk(9));
        expect(nine[1].x).toBeGreaterThan(nine[0].x);
        expect(nine[1].y).toBe(nine[0].y);
        for (const r of pageRows(mk(12))) expect(r.y + r.h).toBeLessThanOrEqual(373);
    });
});
