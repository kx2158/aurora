import { describe, expect, it } from 'vitest';

import { WRIST_BUTTONS, WRIST_MAX, WRIST_MENUS } from '../../../services/neonSetup';
import { blockSpans, menuLayout, twoLines } from '../menuLayouts';

const DEVICES = Array.from({ length: 11 }, (_, i) => ({ name: 'Tracker ' + i, short: 'T' + i, pct: 9 * i, charging: false }));
const hit = (a, b) => a.x < b.x + b.w - 2 && b.x < a.x + a.w - 2 && a.y < b.y + b.h - 2 && b.y < a.y + a.h - 2;

describe('wrist menu designs', () => {
    for (const { id } of WRIST_MENUS) {
        for (const devices of [null, DEVICES]) {
            it(`${id}: every button is on the menu, big enough and on its own (${devices ? 'with' : 'without'} batteries)`, () => {
                // from both ends of the list, so short and long names both come up
                for (const list of [WRIST_BUTTONS, [...WRIST_BUTTONS].reverse()]) {
                    for (let n = 1; n <= WRIST_MAX; n++) {
                        const { cells } = menuLayout({ design: id, batteries: true, items: list.slice(0, n) }, devices);
                        expect(cells.map((c) => c.cmd).sort()).toEqual(list.slice(0, n).map((b) => b.cmd).sort());
                        for (const c of cells) {
                            const at = `${id} ${n} ${c.cmd} ${c.x},${c.y} ${c.w}x${c.h}`;
                            expect(c.x >= 0 && c.y >= 0 && c.x + c.w <= 512 && c.y + c.h <= 512, at).toBe(true);
                            expect(Math.min(c.w, c.h), at).toBeGreaterThanOrEqual(24);
                        }
                        if (id === 'bubbles' || id === 'record') {
                            for (const a of cells) for (const b of cells) if (a.i < b.i) expect(Math.hypot(a.x + a.r - b.x - b.r, a.y + a.r - b.y - b.r), `${id} ${n}: ${a.i} and ${b.i}`).toBeGreaterThan(a.r + b.r - 4);
                        } else if (id !== 'halo') {
                            for (const a of cells) for (const b of cells) if (a.i < b.i) expect(hit(a, b), `${id} ${n}: ${a.cmd} and ${b.cmd}`).toBe(false);
                        }
                    }
                }
            });
        }
        it(`${id}: an empty menu does not break`, () => {
            expect(menuLayout({ design: id, batteries: true, items: [] }, DEVICES).cells).toEqual([]);
        });
    }
    it('blocks always fill the whole square', () => {
        for (let n = 1; n <= WRIST_MAX; n++) {
            const { rows, spans } = blockSpans(n);
            expect(spans).toHaveLength(n);
            expect(spans.reduce((a, [, , w, h]) => a + w * h, 0), String(n)).toBe(rows * 4);
        }
    });
    it('splits long names evenly', () => {
        expect(twoLines('Speech to text')).toEqual(['Speech', 'to text']);
        expect(twoLines('Mute')).toEqual(['Mute']);
    });
});
