import { describe, expect, it } from 'vitest';

import { nextDelay, pickTargets, shouldStop } from '../massAddCore';

describe('massAddCore', () => {
    const people = [
        { id: 'me', since: 1 },
        { id: 'a', since: 5 },
        { id: 'b', since: 2, friend: true },
        { id: 'c', since: 3, blocked: true },
        { id: 'd', since: 4 }
    ];
    it('skips you, friends, blocked and people already asked, longest staying first', () => {
        expect(pickTargets(people, 'me').map((p) => p.id)).toEqual(['d', 'a']);
        expect(pickTargets(people, 'me', new Set(['d'])).map((p) => p.id)).toEqual(['a']);
    });
    it('waits 4 to 7 seconds', () => {
        expect(nextDelay(() => 0)).toBe(4000);
        expect(nextDelay(() => 1)).toBe(7000);
    });
    it('stops on rate limits', () => {
        expect(shouldStop(new Error('429 Too Many Requests'))).toBe(true);
        expect(shouldStop(new Error('network'))).toBe(false);
    });
});
