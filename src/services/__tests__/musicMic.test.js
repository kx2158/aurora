import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../config', () => ({ default: { getString: async (k, d) => d, setString: async () => {} } }));

let calls;
let mic;
beforeEach(async () => {
    vi.resetModules();
    vi.useFakeTimers();
    calls = [];
    globalThis.AppApi = {
        NeonMusicMicStart: (json) => {
            calls.push('start ' + JSON.parse(json).out);
            return new Promise((r) => setTimeout(() => r(true), 300));
        },
        NeonMusicMicStop: async () => calls.push('stop'),
        NeonMusicMicStatus: async () => '{}',
        GetNeonAudioDevices: async () => JSON.stringify({ render: [{ id: 'spk', name: 'Speakers' }, { id: 'cbl', name: 'CABLE Input (VB-Audio Virtual Cable)' }], capture: [] }),
        GetNeonAudioApps: async () => '["Spotify"]'
    };
    mic = await import('../auroraMusicMic');
});
afterEach(() => {
    vi.useRealTimers();
    delete globalThis.AppApi;
});

describe('mic mixer', () => {
    it('ends up off after on and off in quick succession', async () => {
        mic.toggleMusicMic();
        await vi.advanceTimersByTimeAsync(50);
        mic.toggleMusicMic();
        await vi.advanceTimersByTimeAsync(1000);
        expect(calls).toEqual(['start cbl', 'stop']);
        expect(mic.mm.value.running).toBe(false);
    });
    it('never starts by itself with nothing picked, or after VRChat closed again', async () => {
        let running = false;
        mic.watchGameForMic(() => running);
        running = true;
        await vi.advanceTimersByTimeAsync(10000);
        expect(calls).toEqual([]);
        running = false;
        await vi.advanceTimersByTimeAsync(3000);
        mic.mm.value.mic = 'm';
        running = true;
        await vi.advanceTimersByTimeAsync(2500);
        running = false;
        await vi.advanceTimersByTimeAsync(10000);
        expect(calls).toEqual([]);
        running = true;
        await vi.advanceTimersByTimeAsync(9000);
        expect(calls).toEqual(['start cbl']);
    });
});
