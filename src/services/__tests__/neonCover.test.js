import { beforeEach, describe, expect, it, vi } from 'vitest';

import { isAppleMusic, pickCover, splitArtist } from '../appleCover';

const row = (trackName, artistName, collectionName, id) => ({ trackName, artistName, collectionName, artworkUrl100: `https://is1-ssl.mzstatic.com/image/${id}/100x100bb.jpg` });

describe('Apple song search', () => {
    it('knows Apple Music and takes its artist line apart', () => {
        expect(isAppleMusic('AppleInc.AppleMusicWin_nzyj5cx40ttqa!App')).toBe(true);
        expect(isAppleMusic('Spotify.exe')).toBe(false);
        expect(splitArtist('Night Ferry \u2014 Harbour Lights')).toEqual({ artist: 'Night Ferry', album: 'Harbour Lights' });
    });
    it('prefers the right album and never takes another song', () => {
        const answer = JSON.stringify({ results: [row('Kerosene Moon (Live)', 'Other Band', 'X', 1), row('Kerosene Moon', 'Night Ferry', 'Best Of', 2), row('Kerosene Moon (feat. Halden)', 'Night Ferry', 'Harbour Lights - EP', 3)] });
        expect(pickCover(answer, { song: 'Kerosene Moon', artist: 'Night Ferry', album: 'Harbour Lights' })).toContain('/3/600x600bb.jpg');
        expect(pickCover(answer, { song: 'Kerosene Moon', artist: 'Night Ferry', album: '' })).toContain('/2/600x600bb.jpg');
        expect(pickCover(answer, { song: 'Kerosene', artist: 'Night Ferry' })).toBe('');
        expect(pickCover(answer, { song: 'Kerosene Moon', artist: 'Mira Voss' })).toBe('');
        expect(pickCover('', { song: 'a', artist: 'b' })).toBe('');
    });
});

describe('the cover of the song', () => {
    let api;
    let mod;
    let now;
    beforeEach(async () => {
        vi.resetModules();
        vi.useFakeTimers();
        vi.stubGlobal('Image', class {
            naturalWidth = 10;
            naturalHeight = 10;
            set src(v) {
                this.data = v;
                queueMicrotask(() => (v.includes('broken') ? this.onerror() : this.onload()));
            }
        });
        HTMLCanvasElement.prototype.getContext = () => ({ drawImage(img) { this.from = img; }, getImageData: () => ({ data: new Uint8ClampedArray(16) }) });
        let last = '';
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function () {
            const g = real();
            g.drawImage = (img) => (last = img.data || last);
            return g;
        };
        HTMLCanvasElement.prototype.toDataURL = () => last;
        now = { song: 'Kerosene Moon', artist: 'Night Ferry', app: 'Spotify.exe', playing: true, image: '' };
        api = {
            GetNeonSong: vi.fn(async (withImage) => JSON.stringify({ ...now, image: withImage ? now.image : undefined })),
            FindAppleSong: vi.fn(async () => JSON.stringify({ results: [row('Kerosene Moon', 'Night Ferry', 'A', 7)] })),
            GetAppleCover: vi.fn(async () => 'data:apple')
        };
        vi.stubGlobal('AppApi', api);
        mod = await import('../neonCover');
        mod.initCover();
    });
    const wait = (s) => vi.advanceTimersByTimeAsync(s * 1000);

    it('shows what the player shares, also when it comes late', async () => {
        await wait(6);
        expect(mod.cover.value).toBe('');
        now.image = 'data:one';
        await wait(6);
        expect(mod.cover.value).toBe('data:one');
        expect(api.FindAppleSong).not.toHaveBeenCalled();
    });
    it('shows the next song as soon as Windows tells, and takes a picture that is corrected a moment later', async () => {
        now.image = 'data:one';
        await wait(1);
        now = { ...now, song: 'Next', image: 'data:one' };
        mod.songChanged();
        await wait(0.1);
        now.image = 'data:two';
        await wait(2);
        expect(mod.cover.value).toBe('data:two');
    });
    it('notices a change nobody told it about', async () => {
        now.image = 'data:one';
        await wait(60);
        now = { ...now, song: 'Next', image: 'data:two' };
        await wait(16);
        expect(mod.cover.value).toBe('data:two');
    });
    it('leaves the processor alone while a song plays: a few calls a minute, without the picture', async () => {
        now.image = 'data:one';
        await wait(60);
        api.GetNeonSong.mockClear();
        await wait(600);
        expect(api.GetNeonSong.mock.calls.length).toBeLessThanOrEqual(41);
        expect(api.GetNeonSong.mock.calls.every(([withImage]) => !withImage)).toBe(true);
        // and with nothing playing or no cover to find, it stops trying too
        now = { ...now, song: 'No cover', image: '' };
        mod.songChanged();
        await wait(60);
        api.GetNeonSong.mockClear();
        await wait(600);
        expect(api.GetNeonSong.mock.calls.length).toBeLessThanOrEqual(41);
    });
    it('asks Apple when Apple Music hands over a picture that cannot be opened', async () => {
        now.app = 'AppleInc.AppleMusicWin_nzyj5cx40ttqa!App';
        now.image = 'data:broken';
        await wait(1);
        expect(mod.cover.value).toBe('data:apple');
        await wait(60);
        expect(mod.cover.value).toBe('data:apple');
        expect(api.FindAppleSong).toHaveBeenCalledTimes(1);
        // the next song comes through fine
        now = { ...now, song: 'Next', image: 'data:good' };
        mod.songChanged();
        await wait(1);
        expect(mod.cover.value).toBe('data:good');
    });
    it('never leaves the last cover under a song whose picture cannot be opened', async () => {
        now.image = 'data:one';
        await wait(5);
        now = { ...now, song: 'Next', image: 'data:broken' };
        mod.songChanged();
        await wait(10);
        expect(mod.cover.value).toBe('');
    });
    it('asks Apple once, right away, and only for Apple Music', async () => {
        now.app = 'AppleInc.AppleMusicWin_nzyj5cx40ttqa!App';
        await wait(1);
        expect(mod.cover.value).toBe('data:apple');
        await wait(40);
        expect(api.FindAppleSong).toHaveBeenCalledTimes(1);
        expect(api.FindAppleSong).toHaveBeenCalledWith('Kerosene Moon Night Ferry');
        // a song Apple does not know must not keep the picture of the last one, and going back must not ask again
        now = { ...now, song: 'My own upload' };
        mod.songChanged();
        await wait(6);
        expect(mod.cover.value).toBe('');
        api.FindAppleSong.mockClear();
        now = { ...now, song: 'Kerosene Moon' };
        mod.songChanged();
        await wait(0.5);
        expect(mod.cover.value).toBe('data:apple');
        expect(api.FindAppleSong).not.toHaveBeenCalled();
    });
});
