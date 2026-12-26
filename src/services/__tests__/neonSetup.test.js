import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { buildSetup, cleanHome, cleanWrist, DEFAULT_HOME, GOALS, moveItem, WIDGETS, WRIST_BUTTONS, WRIST_MAX } from '../neonSetup.js';

describe('home layout', () => {
    it('falls back to the default and drops what it does not know', () => {
        expect(cleanHome(null)).toEqual(DEFAULT_HOME);
        expect(cleanHome([['clock', 4, 3], ['nope', 2, 2], ['clock', 2, 2], ['week', 99, 0]])).toEqual([['clock', 4, 3], ['week', 6, 2]]);
        // the four sizes of older layouts
        expect(cleanHome([['song', 1], ['clock', 2]])).toEqual([['song', 2, 4], ['clock', 2, 2]]);
        expect(cleanHome([])).toEqual([]);
    });
});

describe('wrist menu', () => {
    it('keeps known buttons once and at most the limit', () => {
        const all = WRIST_BUTTONS.map((b) => b.cmd);
        expect(cleanWrist({ buttons: ['stt', 'stt', 'x'], design: 'x' })).toMatchObject({ buttons: ['stt'], design: 'record', batteries: true });
        expect(cleanWrist({ buttons: all }).buttons).toHaveLength(WRIST_MAX);
    });
    it('only offers buttons the app or the wrist page really handles', () => {
        const bridge = readFileSync('src/services/neonVrBridge.js', 'utf8');
        const page = readFileSync('src/vr/Vr.vue', 'utf8');
        for (const b of WRIST_BUTTONS) expect(bridge.includes(`case '${b.cmd}'`) || page.includes(`'${b.cmd}'`), b.cmd).toBe(true);
    });
});

describe('moveItem', () => {
    it('moves and refuses nonsense', () => {
        expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
        const l = ['a'];
        expect(moveItem(l, 0, 5)).toBe(l);
    });
});

describe('first start', () => {
    it('every goal points at real widgets and buttons', () => {
        for (const g of GOALS) {
            for (const w of g.home) expect(WIDGETS.some((x) => x.id === w), w).toBe(true);
            for (const b of g.wrist) expect(WRIST_BUTTONS.some((x) => x.cmd === b), b).toBe(true);
        }
    });
    it('fills whole rows on the wrist and always has the switches and batteries', () => {
        for (const g of GOALS) {
            const s = buildSetup([g.id]);
            expect(s.wrist.buttons.length % 3, g.id).toBe(0);
            expect(s.home.slice(0, 2).map((x) => x[0])).toEqual(['switches', 'battery']);
            expect(cleanHome(s.home)).toEqual(s.home);
        }
        expect(buildSetup(GOALS.map((g) => g.id)).wrist.buttons.length).toBeLessThanOrEqual(WRIST_MAX);
    });
});
