/**
 * The song that is playing and its cover, from the Windows media controls (Spotify, a browser, anything that shows up
 * there). Only when Apple Music plays a song without sharing its cover, Apple's public song search is asked for it: Apple
 * knows that song already. Songs of any other player never leave this PC. The picture is shrunk once per song; the home page, the wrist menu and the
 * colours behind the app all use that one copy.
 */
import { ref, watch } from 'vue';

import { isAppleMusic, pickCover, splitArtist } from './appleCover';
import { coverPalette } from './coverColors';
import { sysInfo } from './neonChatbox';
import { songColors } from './neonLook';

const SIZE = 320;
/** A data URL, or '' when the player shares no cover. */
export const cover = ref('');

let timer = null;
let song = null;
let sharp = false; // this song has its cover
let shown = ''; // the picture as it came, to notice a new one
let again = 0; // players often change the title a moment before the cover
const EVERY = 1000;
const TRIES = 30; // half a minute of asking
const BLANK_AT = TRIES - 3; // how long the last picture may stay while the new one is on its way
/** Covers Apple's search found, so going back to a song shows it at once. */
const found = new Map();

function shrink(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const side = Math.min(img.naturalWidth, img.naturalHeight);
            const c = document.createElement('canvas');
            c.width = c.height = Math.min(SIZE, side);
            const g = c.getContext('2d', { willReadFrequently: true });
            g.imageSmoothingQuality = 'high';
            // the middle square: video players share wide pictures
            g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, c.width, c.height);
            const url = c.toDataURL('image/jpeg', 0.85);
            const s = document.createElement('canvas');
            s.width = s.height = 32;
            const h = s.getContext('2d', { willReadFrequently: true });
            h.drawImage(c, 0, 0, 32, 32);
            resolve({ url, colors: coverPalette(h.getImageData(0, 0, 32, 32).data) });
        };
        img.onerror = reject;
        img.src = src;
    });
}

async function look() {
    let now;
    try {
        now = JSON.parse((await AppApi.GetNeonSong(again > 0 || song === null)) || '{}');
    } catch {
        return;
    }
    const name = `${now.song || ''}\n${now.artist || ''}`;
    if (name !== song) {
        song = name;
        again = TRIES;
        sharp = false;
        // the slower system info would show the old name for a while
        sysInfo.value = { ...sysInfo.value, song: now.song || '', artist: now.artist || '', musicPlaying: !!now.playing };
        if (now.image === undefined) return;
    } else if (!!sysInfo.value.musicPlaying !== !!now.playing) {
        sysInfo.value = { ...sysInfo.value, musicPlaying: !!now.playing };
    }
    if (now.image === undefined) return;
    again--;
    if (now.image) {
        // the right cover can come a moment after the title: ask two more times, then rest
        if (!sharp) again = Math.min(again, 2);
        sharp = true;
        if (now.image !== shown) await show(now.image, name);
        return;
    }
    if (sharp) return;
    // Apple Music does not hand its covers to Windows, so waiting for one would only cost time
    if (now.song && isAppleMusic(now.app) && again === TRIES - 1) {
        const image = await askApple(now, name);
        if (image) {
            sharp = true;
            again = 0;
            await show(image, name);
            return;
        }
    }
    // keep the old picture for a moment so nothing blinks, but never under the wrong song for long
    if (!now.song || again <= BLANK_AT) await show('', name);
}

async function askApple(now, name) {
    if (found.has(name)) return found.get(name);
    try {
        const who = splitArtist(now.artist, now.album);
        const url = pickCover(await AppApi.FindAppleSong(`${now.song} ${who.artist}`), { song: now.song, ...who });
        const image = url ? await AppApi.GetAppleCover(url) : '';
        if (image) found.set(name, image);
        if (found.size > 20) found.delete(found.keys().next().value);
        return image;
    } catch {
        return '';
    }
}

async function show(image, name) {
    shown = image;
    let out = null;
    if (image) {
        try {
            out = await shrink(image);
        } catch {
            console.warn('Neon cover: the picture could not be read');
        }
    }
    if (name !== song) return;
    cover.value = out?.url || '';
    songColors.value = out?.colors || null;
}

export function initCover() {
    if (timer) return;
    const run = async () => {
        await look();
        timer = setTimeout(run, EVERY);
    };
    timer = setTimeout(run, 0);
}

/** Sends the cover to the headset: when it changes, and again whenever the headset page starts. */
export function feedCover(overlayStarts) {
    const send = () => {
        try {
            AppApi.ExecuteVrOverlayFunction('neonCover', JSON.stringify(cover.value));
        } catch {
            // VR is not running
        }
    };
    watch([cover, overlayStarts], send);
}
