import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const game = { isGameRunning: true, isGameNoVR: false };
vi.mock('../config', () => ({
    default: {
        getString: async (k, d) => d,
        getBool: async (k, d) => (k === 'Neon_chatboxEnabled' ? true : d),
        getInt: async (k, d) => d,
        setString: async () => {},
        setBool: async () => {},
        setInt: async () => {}
    }
}));
vi.mock('../../stores', () => ({
    useGameStore: () => game,
    useFriendStore: () => ({ onlineFriendCount: 3 }),
    useLocationStore: () => ({ lastLocation: null })
}));

let sent;
let box;
let line;
beforeEach(async () => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
    sent = [];
    line = 'song';
    globalThis.AppApi = {
        SendOscChatbox: (text) => sent.push(text),
        SendOscTyping: () => {},
        GetNeonSystemInfo: async () => '{}'
    };
    box = await import('../auroraChatbox');
    box.registerComposer(() => line);
    await box.initChatbox();
});
afterEach(() => {
    vi.useRealTimers();
    delete globalThis.AppApi;
});

describe('chatbox loop', () => {
    it('keeps the text up, and takes it away when there is nothing left to show', async () => {
        await vi.advanceTimersByTimeAsync(6000);
        expect(sent.length).toBeGreaterThan(1);
        expect(new Set(sent)).toEqual(new Set(['song']));
        line = '';
        await vi.advanceTimersByTimeAsync(5000);
        expect(sent.at(-1)).toBe(' ');
        const n = sent.length;
        await vi.advanceTimersByTimeAsync(20000);
        expect(sent.length).toBe(n);
    });

    it('live typing is kept alive with what you typed, not with an older message', async () => {
        box.sendChatboxNow('older message');
        await vi.advanceTimersByTimeAsync(9000);
        box.liveTypeSend('new text');
        await vi.advanceTimersByTimeAsync(1300);
        sent.length = 0;
        await vi.advanceTimersByTimeAsync(4000);
        expect(new Set(sent)).toEqual(new Set(['new text']));
    });

    it('a second message still goes out at the slowest speed', async () => {
        box.setChatboxAnimMs(5000);
        await vi.advanceTimersByTimeAsync(6000);
        box.sendChatboxNow('one');
        await vi.advanceTimersByTimeAsync(5500);
        box.sendChatboxNow('two');
        await vi.advanceTimersByTimeAsync(5500);
        expect(sent).toContain('two');
    });

    it('clears the line when it is switched off, and never cuts an emoji in half', async () => {
        await vi.advanceTimersByTimeAsync(3000);
        box.setChatboxEnabled(false);
        await vi.advanceTimersByTimeAsync(100);
        expect(sent.at(-1)).toBe(' ');
        expect(box.withBackgroundSetting('x'.repeat(143) + '\u{1F600}', false)).toBe('x'.repeat(143));
    });
});
