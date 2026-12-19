import { describe, expect, it } from 'vitest';

import { weekHours, weekPayload, weekStart } from '../weekHoursCore.js';

const local = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const row = (ms, hours) => ({ created_at: new Date(ms).toISOString(), time: hours * 3600000 });

describe('week hours', () => {
    it('starts the week on Monday', () => {
        // Saturday 19 Dec 2026
        expect(weekStart(local(2026, 12, 19, 12))).toBe(local(2026, 12, 14));
        expect(weekStart(local(2026, 12, 14, 0, 1))).toBe(local(2026, 12, 14));
        expect(weekStart(local(2026, 12, 20, 23, 59))).toBe(local(2026, 12, 14));
    });
    it('adds the stays of each day', () => {
        const now = local(2026, 12, 19, 12);
        const r = weekHours([row(local(2026, 12, 14, 20), 2), row(local(2026, 12, 14, 22), 1), row(local(2026, 12, 16, 10), 3)], now);
        expect(r.days.slice(0, 3)).toEqual([3, 0, 3]);
        expect(r.total).toBe(6);
    });
    it('splits a stay across midnight', () => {
        const now = local(2026, 12, 19, 12);
        const r = weekHours([row(local(2026, 12, 15, 22), 4)], now);
        expect(r.days[1]).toBe(2);
        expect(r.days[2]).toBe(2);
    });
    it('ignores last week and counts the stay you are in now', () => {
        const now = local(2026, 12, 19, 12);
        const r = weekHours([row(local(2026, 12, 10, 10), 5), { created_at: new Date(local(2026, 12, 19, 9)).toISOString(), time: 0 }], now);
        expect(r.days[5]).toBe(3);
        expect(r.total).toBe(3);
    });
    it('does not count an old stay with no time as still running', () => {
        const now = local(2026, 12, 19, 12);
        const r = weekHours([{ created_at: new Date(local(2026, 12, 15, 9)).toISOString(), time: 0 }, row(local(2026, 12, 19, 10), 1)], now);
        expect(r.total).toBe(1);
    });
    it('builds the file with last week for comparison', () => {
        const now = local(2026, 12, 19, 12);
        const p = weekPayload([row(local(2026, 12, 8, 10), 4), row(local(2026, 12, 16, 10), 2)], now);
        expect(p.total).toBe(2);
        expect(p.lastWeekTotal).toBe(4);
        expect(p.days).toHaveLength(7);
    });
});
