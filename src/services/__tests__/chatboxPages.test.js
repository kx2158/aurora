import { describe, expect, it } from 'vitest';

import { KEEPALIVE_MS, moveItem, needsKeepAlive, normalizeHidden, visibleIndexes } from '../chatboxPages.js';

describe('chatbox keep-alive', () => {
    it('resends unchanged text once the interval has passed', () => {
        expect(needsKeepAlive(1000 + KEEPALIVE_MS, 1000, 'hello')).toBe(true);
        expect(needsKeepAlive(1000 + KEEPALIVE_MS - 1, 1000, 'hello')).toBe(false);
    });
    it('never resends an empty or blank chatbox', () => {
        expect(needsKeepAlive(99999999, 0, '')).toBe(false);
        expect(needsKeepAlive(99999999, 0, ' ')).toBe(false);
        expect(needsKeepAlive(99999999, 0, null)).toBe(false);
    });
});

describe('chatbox page order and visibility', () => {
    it('moves an item and leaves the original alone', () => {
        const list = ['a', 'b', 'c'];
        expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a']);
        expect(moveItem(list, 2, 1)).toEqual(['a', 'c', 'b']);
        expect(list).toEqual(['a', 'b', 'c']);
    });
    it('ignores moves that fall off the list', () => {
        expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
        expect(moveItem(['a', 'b'], 1, 2)).toEqual(['a', 'b']);
        expect(moveItem(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
    });
    it('hidden flags follow their page when the order changes', () => {
        const pages = ['a', 'b', 'c'];
        const hidden = [false, true, false];
        const order = [2, 0, 1];
        const movedPages = order.map((i) => pages[i]);
        const movedHidden = order.map((i) => hidden[i]);
        expect(visibleIndexes(movedHidden, 3).map((i) => movedPages[i])).toEqual(['c', 'a']);
    });
    it('missing or junk flags count as shown', () => {
        expect(normalizeHidden(undefined, 2)).toEqual([false, false]);
        expect(normalizeHidden([true, 'x'], 3)).toEqual([true, false, false]);
        expect(visibleIndexes([true, true], 2)).toEqual([]);
    });
});
