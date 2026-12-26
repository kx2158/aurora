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
let unreadable = ''; // a picture that could not be opened counts as no picture
let again = 0; // players often change the title a moment before the cover
/** Seconds between the tries for a cover that is not there yet: half a minute in all. */
const WAITS = [1, 1, 2, 3, 5, 8, 10];
const TRIES = WAITS.length;
/**
 * Windows tells Neon when the song changes and Neon tells this page (songChanged), so there is nothing to ask for in between.
 * This is only the safety net for a change nobody heard of. Asking every second would keep the processor awake all day.
 */
const REST = 15;
let told = false; // something changed since the last look
let looking = false;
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
    const withImage = told || again > 0 || song === null;
    told = false;
    try {
        now = JSON.parse((await AppApi.GetNeonSong(withImage)) || '{}');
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
        if (now.image === undefined) told = true; // look again right away, this time with the picture
    } else if (!!sysInfo.value.musicPlaying !== !!now.playing) {
        sysInfo.value = { ...sysInfo.value, musicPlaying: !!now.playing };
    }
    if (now.image === undefined) return;
    again--;
    if (now.image && now.image !== shown && now.image !== unreadable && !(await show(now.image, name))) unreadable = now.image;
    if (now.image && now.image !== unreadable) {
        // the right cover can come a moment after the title: ask two more times, then rest
        if (!sharp) again = Math.min(again, 2);
        sharp = true;
        return;
    }
    if (sharp) return;
    // Apple Music does not always hand its cover to Windows, and waiting for one would only cost time
    if (now.song && isAppleMusic(now.app) && again === TRIES - 1) {
        const image = await askApple(now, name);
        if (image && (await show(image, name))) {
            sharp = true;
            again = 0;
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

/** False when the picture could not be opened; what was on screen stays then. */
async function show(image, name) {
    let out = null;
    if (image) {
        try {
            out = await shrink(image);
        } catch {
            console.warn(`Neon cover: the picture could not be read (${image.slice(0, 40)})`);
            return false;
        }
    }
    if (name !== song) return true;
    shown = image;
    cover.value = out?.url || '';
    songColors.value = out?.colors || null;
    return true;
}

async function turn() {
    clearTimeout(timer);
    looking = true;
    await look();
    looking = false;
    const wait = told ? 0 : again <= 0 ? REST : sharp ? 1 : WAITS[TRIES - again];
    timer = setTimeout(turn, wait * 1000);
}

export function initCover() {
    if (!timer) timer = setTimeout(turn, 0);
}

/** Called by the Windows side when the player changed the song, its cover, or started or stopped. */
export function songChanged() {
    told = true;
    if (!looking && timer) turn();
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
