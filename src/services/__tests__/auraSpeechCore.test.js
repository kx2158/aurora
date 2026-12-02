import { describe, expect, it } from 'vitest';

import { CHATBOX_LIMIT, hasNewResult, holdForText, pollDelay, sttPhase, toChatboxText } from '../auraSpeechCore.js';

describe('sttPhase', () => {
    it('tells what the card should show', () => {
        expect(sttPhase(null)).toBe('unavailable');
        expect(sttPhase({})).toBe('unavailable');
        expect(sttPhase({ modelReady: false })).toBe('download');
        expect(sttPhase({ modelReady: false, downloading: true })).toBe('downloading');
        expect(sttPhase({ modelReady: true, state: 'idle' })).toBe('idle');
        expect(sttPhase({ modelReady: true, state: 'listening' })).toBe('listening');
        expect(sttPhase({ modelReady: true, state: 'transcribing' })).toBe('busy');
    });
});

describe('hasNewResult', () => {
    it('only a higher id with some text is new', () => {
        expect(hasNewResult(0, { resultId: 1, text: 'hello' })).toBe(true);
        expect(hasNewResult(1, { resultId: 1, text: 'hello' })).toBe(false);
        expect(hasNewResult(0, { resultId: 1, text: '   ' })).toBe(false);
        expect(hasNewResult(0, null)).toBe(false);
    });
});

describe('toChatboxText', () => {
    it('trims and squeezes spaces', () => {
        expect(toChatboxText('  hello   there \n')).toBe('hello there');
    });
    it('cuts at the chatbox limit, on a word when it can', () => {
        const long = 'word '.repeat(60);
        const out = toChatboxText(long);
        expect(out.length).toBeLessThanOrEqual(CHATBOX_LIMIT);
        expect(out.endsWith('word')).toBe(true);
        expect(toChatboxText('x'.repeat(300)).length).toBe(CHATBOX_LIMIT);
    });
    it('is empty for nothing', () => {
        expect(toChatboxText(undefined)).toBe('');
    });
});

describe('pollDelay', () => {
    it('polls while busy and not at all when idle', () => {
        expect(pollDelay('listening')).toBeGreaterThan(0);
        expect(pollDelay('downloading')).toBeGreaterThan(0);
        expect(pollDelay('idle')).toBe(0);
        expect(pollDelay('download')).toBe(0);
    });
});

describe('holdForText', () => {
    it('keeps short lines up for at least 6 seconds', () => {
        expect(holdForText('hi')).toBe(6000);
    });
    it('keeps longer lines up longer, up to 30 seconds', () => {
        expect(holdForText('x'.repeat(100))).toBeGreaterThan(holdForText('x'.repeat(40)));
        expect(holdForText('x'.repeat(1000))).toBe(30000);
    });
});
