/**
 * How Neon looks: which colours flow behind the app, how strong they get, how they move, and the shape of the glass.
 * Light or dark is not decided here, that follows Windows (or the theme picked in Settings).
 */
import { reactive, ref, watch } from 'vue';

import configRepository from './config';

/** What the ombre shows while no song with a cover is playing. */
const QUIET = ['#c96a86', '#5a6fc0', '#d99aac', '#93a1d8', '#a78bb8'];
/** Two colours of the cover that is playing (and shades of them), null without one. Filled by neonCover.js. */
export const songColors = ref(null);

/** Named after the gases in glowing tubes. Five colours each; the first one is also the accent. */
export const PALETTES = [
    { id: 'song', name: 'Song', colors: null },
    { id: 'xenon', name: 'Xenon', colors: ['#9678ff', '#5ad7ff', '#ff78e1', '#c8aaff', '#78ffe1'] },
    { id: 'neon', name: 'Neon', colors: ['#ff603c', '#ff4696', '#ffbe3c', '#ff826e', '#e16eff'] },
    { id: 'argon', name: 'Argon', colors: ['#6e82ff', '#46c8ff', '#aa6eff', '#78ebff', '#8ca0ff'] },
    { id: 'krypton', name: 'Krypton', colors: ['#5affb4', '#c8ff5a', '#46e1ff', '#aaffc8', '#fff06e'] },
    { id: 'helium', name: 'Helium', colors: ['#ff6eaa', '#ffc85a', '#ff8c78', '#f08cff', '#ffaad2'] },
    { id: 'mono', name: 'Mono', colors: ['#8a8a8e', '#c4c4c8', '#6c6c70', '#dcdce0', '#a4a4a8'] },
    { id: 'own', name: 'Your own', colors: null }
];

/** The two ways the whole app can be drawn: on quiet tiles, or on the bare page with thin lines. */
export const LOOK_STYLES = ['tiles', 'lines'];

export const LOOK_OPTIONS = {
    mood: ['soft', 'pastel', 'pulse', 'neon'],
    motion: ['still', 'slow', 'lively'],
    glass: ['clear', 'frosted', 'solid'],
    corners: ['square', 'soft', 'round'],
    text: ['normal', 'large', 'larger']
};

export const LOOK_DEFAULT = {
    style: 'tiles',
    palette: 'song',
    own: ['#9678ff', '#5ad7ff', '#ff78e1', '#c8aaff', '#78ffe1'],
    mood: 'soft',
    motion: 'slow',
    glass: 'frosted',
    corners: 'soft',
    text: 'normal'
};

const KEY = 'Neon_look';
const HEX = /^#[0-9a-f]{6}$/i;

/** Takes whatever was stored and returns a complete, valid look. */
export function cleanLook(raw) {
    const out = { ...LOOK_DEFAULT, own: [...LOOK_DEFAULT.own] };
    if (!raw || typeof raw !== 'object') return out;
    if (PALETTES.some((p) => p.id === raw.palette)) out.palette = raw.palette;
    if (Array.isArray(raw.own) && raw.own.length === 5 && raw.own.every((c) => HEX.test(c))) out.own = [...raw.own];
    for (const [k, vals] of Object.entries(LOOK_OPTIONS)) if (vals.includes(raw[k])) out[k] = raw[k];
    if (LOOK_STYLES.includes(raw.style)) {
        out.style = raw.style;
    } else {
        // saved before the quiet look: colours you mixed yourself stay, everything starts calm
        if (raw.palette !== 'own') out.palette = LOOK_DEFAULT.palette;
        out.mood = LOOK_DEFAULT.mood;
    }
    return out;
}

export const look = reactive(cleanLook(null));

export function lookColors(l = look) {
    if (l.palette === 'song') return songColors.value || QUIET;
    return l.palette === 'own' ? l.own : PALETTES.find((p) => p.id === l.palette).colors;
}
export const hexRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function apply() {
    const root = document.documentElement;
    root.dataset.lookStyle = look.style;
    root.dataset.lookGlass = look.glass;
    root.dataset.lookCorners = look.corners;
    root.dataset.lookText = look.text;
    lookColors().forEach((c, i) => {
        root.style.setProperty(`--look-${i + 1}`, c);
        // the wrist previews use the headset's names
        root.style.setProperty(`--nf-${i + 1}`, c);
    });
}

let loaded = null;
/** Reads the saved look once and keeps saving it from then on. */
export function initLook() {
    if (!loaded) {
        apply();
        loaded = configRepository
            .getString(KEY, '')
            .then((s) => {
                try {
                    Object.assign(look, cleanLook(s ? JSON.parse(s) : null));
                } catch {
                    // keep the default look
                }
                apply();
                watch(songColors, apply);
                let timer = null;
                watch(
                    look,
                    () => {
                        apply();
                        clearTimeout(timer);
                        timer = setTimeout(() => configRepository.setString(KEY, JSON.stringify(look)), 300);
                    },
                    { deep: true }
                );
            })
            .catch((e) => console.error('Neon look', e));
    }
    return loaded;
}

export function resetLook() {
    Object.assign(look, cleanLook(null));
}
