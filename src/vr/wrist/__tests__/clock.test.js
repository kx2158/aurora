import { describe, expect, it } from 'vitest';

import { clockTime } from '../clock.js';

describe('clockTime', () => {
    it('follows the 12 or 24 hour setting', () => {
        const at = (h, m) => new Date(2026, 0, 1, h, m);
        expect(clockTime(at(0, 5))).toBe('00:05');
        expect(clockTime(at(21, 5))).toBe('21:05');
        expect(clockTime(at(0, 5), true)).toBe('12:05');
        expect(clockTime(at(12, 0), true)).toBe('12:00');
        expect(clockTime(at(21, 5), true)).toBe('09:05');
    });
});
