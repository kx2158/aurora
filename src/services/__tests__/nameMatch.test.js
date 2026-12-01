import { describe, expect, it } from 'vitest';

import { matchNameWord } from '../nameMatch';

describe('matchNameWord', () => {
    it('matches part of a name without caring about case', () => {
        expect(matchNameWord('Little Foo Bar', ['foo'])).toBe('foo');
    });
    it('returns the first saved word that hits', () => {
        expect(matchNameWord('abcdef', ['zz', 'CD', 'ab'])).toBe('CD');
    });
    it('ignores blank words and empty names', () => {
        expect(matchNameWord('abc', ['', '  '])).toBe('');
        expect(matchNameWord('', ['a'])).toBe('');
        expect(matchNameWord('abc', null)).toBe('');
    });
});
