import { describe, expect, it } from 'vitest';

import { CHATBOX_LIMIT, cleanHallucination, hasNewResult, holdForText, removeFillers, inferQuestion, pollDelay, splitForChatbox, sttPhase, toChatboxText } from '../auraSpeechCore.js';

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
    it('keeps short lines up for at least 4 seconds', () => {
        expect(holdForText('hi')).toBe(4000);
    });
    it('keeps longer lines up longer, up to 28 seconds', () => {
        expect(holdForText('x'.repeat(100))).toBeGreaterThan(holdForText('x'.repeat(40)));
        expect(holdForText('x'.repeat(1000))).toBe(28000);
    });
});

describe('splitForChatbox', () => {
    it('leaves short text alone', () => {
        expect(splitForChatbox('hello there')).toEqual(['hello there']);
    });
    it('numbers long text and keeps every chunk within the limit', () => {
        const text = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
        const chunks = splitForChatbox(text);
        expect(chunks.length).toBeGreaterThan(1);
        chunks.forEach((c, i) => {
            expect(c.startsWith(`${i + 1}/${chunks.length} `)).toBe(true);
            expect(c.length).toBeLessThanOrEqual(144);
        });
        expect(chunks.map((c) => c.replace(/^\d+\/\d+ /, '')).join(' ')).toBe(text);
    });
});

describe('inferQuestion', () => {
    it('turns a full stop into a question mark when it reads like a question', () => {
        expect(inferQuestion('Where are you going.')).toBe('Where are you going?');
        expect(inferQuestion('Do you want to join')).toBe('Do you want to join?');
        expect(inferQuestion("You're coming, right.")).toBe("You're coming, right?");
    });
    it('only looks at the last sentence', () => {
        expect(inferQuestion('I got home. Are you there.')).toBe('I got home. Are you there?');
        expect(inferQuestion('Are you there. I am home.')).toBe('Are you there. I am home.');
    });
    it('leaves statements and finished punctuation alone', () => {
        expect(inferQuestion('I am going home.')).toBe('I am going home.');
        expect(inferQuestion('What a day!')).toBe('What a day!');
        expect(inferQuestion('Is it?')).toBe('Is it?');
    });
});

describe('holdForText scale', () => {
    it('scales the time with the slider', () => {
        expect(holdForText('hi', 0.5)).toBe(2000);
        expect(holdForText('hi', 2)).toBe(8000);
    });
});

describe('cleanHallucination', () => {
    it('collapses a word that loops', () => {
        expect(cleanHallucination('the the the the end')).toBe('the the end');
    });
    it('drops lines that are only filler', () => {
        expect(cleanHallucination('Uh.')).toBe('');
        expect(cleanHallucination('you')).toBe('');
    });
    it('keeps normal text', () => {
        expect(cleanHallucination('I said no no, really.')).toBe('I said no no, really.');
    });
});

describe('removeFillers', () => {
    it('removes hesitation sounds', () => {
        expect(removeFillers('Um, I want to, uh, go home.')).toBe('I want to, go home.');
        expect(removeFillers('Hmm. Erm okay.')).toBe('Okay.');
        expect(removeFillers('Fine. Um. Okay.')).toBe('Fine. Okay.');
    });
    it('never touches real words', () => {
        expect(removeFillers('It was, like, really big, you know.')).toBe('It was, like, really big, you know.');
        expect(removeFillers('I like cats and the human is here.')).toBe('I like cats and the human is here.');
    });
    it('leaves normal text and empty text alone', () => {
        expect(removeFillers('Nothing to remove here.')).toBe('Nothing to remove here.');
        expect(removeFillers('')).toBe('');
    });
});

import { pickSttDevice } from '../auraSpeechCore.js';

describe('pickSttDevice', () => {
    const devices = [
        { index: 0, name: 'Microphone (Realtek)' },
        { index: 1, name: 'Microphone (Steam Streaming Microphone)' }
    ];
    it('uses the Steam microphone in VR and the Windows default on desktop', () => {
        expect(pickSttDevice({ auto: true, vr: true, devices, chosen: 'Microphone (Realtek)' })).toBe('Microphone (Steam Streaming Microphone)');
        expect(pickSttDevice({ auto: true, vr: false, devices, chosen: 'Microphone (Realtek)' })).toBe('');
    });
    it('falls back to the chosen microphone when Windows has no Steam one', () => {
        expect(pickSttDevice({ auto: true, vr: true, devices: [devices[0]], chosen: 'Microphone (Realtek)' })).toBe('Microphone (Realtek)');
        expect(pickSttDevice({ auto: true, vr: true, devices: null, chosen: '' })).toBe('');
    });
    it('keeps your pick with auto off', () => {
        expect(pickSttDevice({ auto: false, vr: true, devices, chosen: 'Microphone (Realtek)' })).toBe('Microphone (Realtek)');
    });
});
