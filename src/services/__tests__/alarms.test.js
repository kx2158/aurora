import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const store = {};
vi.mock('../config', () => ({
    default: { getString: async (k, d) => store[k] ?? d, setString: async (k, v) => (store[k] = v) }
}));
const pushNews = vi.fn();
vi.mock('../auroraNews', () => ({ pushNews: (x) => pushNews(x) }));

let a;
beforeEach(async () => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 5, 10, 0, 50));
    pushNews.mockClear();
    delete store.Neon_alarms;
    a = await import('../auroraAlarms');
});
afterEach(() => vi.useRealTimers());

describe('timers', () => {
    it('ring after the full time, once, and leave the list', async () => {
        await a.initAlarms();
        a.addTimer(5);
        await vi.advanceTimersByTimeAsync(4 * 60000 + 50000);
        expect(pushNews).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(11000);
        expect(pushNews).toHaveBeenCalledTimes(1);
        expect(a.alarms.value).toEqual([]);
        await vi.advanceTimersByTimeAsync(120000);
        expect(pushNews).toHaveBeenCalledTimes(1);
    });
    it('that ran out while Neon was closed do not ring tomorrow, and old used ones do not fill the list', async () => {
        store.Neon_alarms = JSON.stringify([
            { id: 1, at: Date.now() - 3600000, time: '09:00', label: 'Timer 5 min', enabled: true, daily: false },
            { id: 2, time: '08:00', label: 'Timer 15 min', enabled: false, daily: false },
            { id: 3, time: '08:00', label: 'Work', enabled: false, daily: false }
        ]);
        await a.initAlarms();
        expect(a.alarms.value.map((x) => x.id)).toEqual([3]);
    });
    it('turn into an ordinary alarm when you change the time', async () => {
        await a.initAlarms();
        a.addTimer(5);
        a.alarms.value[0].time = '10:02';
        await vi.advanceTimersByTimeAsync(75000);
        expect(pushNews).toHaveBeenCalledTimes(1);
    });
});

describe('nextAlarmTime', () => {
    it('is the next one from now, not the earliest of the day', () => {
        const list = [{ time: '09:00', enabled: true }, { time: '23:00', enabled: true }, { time: '22:30', enabled: false }];
        expect(a.nextAlarmTime(list, new Date(2026, 0, 5, 22, 0))).toBe('23:00');
        expect(a.nextAlarmTime(list, new Date(2026, 0, 5, 23, 30))).toBe('09:00');
        expect(a.nextAlarmTime([], new Date())).toBe('');
    });
});
