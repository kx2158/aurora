import { describe, expect, it } from 'vitest';

import { coverPalette } from '../coverColors';
import { FLOW_H, FLOW_W, paintFlow } from '../flowPaint';
import { cleanLook, LOOK_DEFAULT, lookColors, songColors } from '../neonLook';

const pixels = (list) => Uint8ClampedArray.from(list.flatMap(([rgb, n]) => Array.from({ length: n }, () => [...rgb, 255]).flat()));
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

describe('look', () => {
    it('calms a look saved before the quiet style, and leaves newer ones alone', () => {
        expect(cleanLook({ palette: 'neon', mood: 'neon', corners: 'round' })).toMatchObject({ style: 'tiles', palette: 'song', mood: 'soft', corners: 'round' });
        const own = ['#111111', '#222222', '#333333', '#444444', '#555555'];
        expect(cleanLook({ palette: 'own', own })).toMatchObject({ palette: 'own', own, mood: 'soft' });
        expect(cleanLook({ style: 'lines', palette: 'neon', mood: 'neon' })).toMatchObject({ style: 'lines', palette: 'neon', mood: 'neon' });
        expect(cleanLook({ style: 'nope' }).style).toBe(LOOK_DEFAULT.style);
    });
    it('always has five colours, with and without a song', () => {
        expect(lookColors(LOOK_DEFAULT)).toHaveLength(5);
        songColors.value = ['#010101', '#020202', '#030303', '#040404', '#050505'];
        expect(lookColors(LOOK_DEFAULT)[0]).toBe('#010101');
        songColors.value = null;
    });
});

describe('colours of a cover', () => {
    it('takes the two that stand out', () => {
        const [a, b] = coverPalette(pixels([[[30, 60, 190], 600], [[240, 110, 60], 300], [[5, 5, 5], 200]])).map(rgb);
        expect(a[2]).toBeGreaterThan(a[0]);
        expect(b[0]).toBeGreaterThan(b[2]);
    });
    it('stays grey for a grey cover and survives an empty one', () => {
        for (const px of [pixels([[[120, 120, 120], 50], [[255, 255, 255], 50]]), new Uint8ClampedArray(0)]) {
            const out = coverPalette(px);
            expect(out).toHaveLength(5);
            for (const [r, g, b] of out.map(rgb)) expect(r === g && g === b).toBe(true);
        }
    });
});

describe('the soft ombre', () => {
    it('is plain at the top and only a little coloured at the bottom', () => {
        const colors = [[255, 0, 0], [0, 0, 255], [255, 0, 0], [0, 0, 255], [255, 0, 0]];
        for (const dark of [true, false]) {
            for (const time of [0, 40, 300]) {
                const d = new Uint8ClampedArray(FLOW_W * FLOW_H * 4);
                paintFlow(d, time, colors, { mood: 'soft', dark });
                const spread = (y) => Math.max(...Array.from({ length: FLOW_W }, (_, x) => (y * FLOW_W + x) * 4).map((k) => Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2])));
                expect(spread(0)).toBeLessThanOrEqual(3);
                expect(spread(FLOW_H - 1)).toBeGreaterThan(20);
                expect(spread(FLOW_H - 1)).toBeLessThan(120);
            }
        }
    });
});
