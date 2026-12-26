/**
 * How the SteamVR wrist and the request HUD look and behave:
 *  - wristStyle: which watch and menu face is drawn on the left wrist
 *  - hudLayout: how the friend request HUD looks in the corner of your view
 *  - wristMenu: Y on the left controller opens the Neon menu on the wrist, and you click it with the other hand's laser
 */
import { reactive, ref } from 'vue';

import configRepository from './config';
import { cleanWrist } from './neonSetup';

export const WRIST_STYLES = [
    { id: 'clear', name: 'Clear', note: 'Big time on moving glass, everything else quiet' },
    { id: 'ripple', name: 'Ripple', note: 'The logo as a dial: battery outside, FPS inside' },
    { id: 'tube', name: 'Tube', note: 'The time bent from neon glass' },
    { id: 'charge', name: 'Charge', note: 'Batteries first, for full body tracking' },
    { id: 'mini', name: 'Mini', note: 'Only the time and what runs out first' },
    { id: 'mine', name: 'My menu', note: 'The buttons you picked, in your order' },
    { id: 'glass', name: 'Glass', note: 'Frosted glass, a colour glow and an FPS arc' },
    { id: 'slab', name: 'Slab', note: 'A rounded square with big cards' },
    { id: 'pulse', name: 'Pulse', note: 'A live frame-time graph behind the time' },
    { id: 'islands', name: 'Islands', note: 'Floating pieces you read one at a time' },
    { id: 'cyber', name: 'Cyber', note: 'Cut corners and a segmented FPS bar' },
    { id: 'strip', name: 'Strip', note: 'A small glance bar with quick buttons' },
    { id: 'readout', name: 'Readout', note: 'Monospace data with a frame graph' },
    { id: 'orbit', name: 'Orbit', note: 'Round, with FPS as a ring' },
    { id: 'aurora', name: 'Aurora', note: 'Glass with a neon rainbow that drifts through it' },
    { id: 'prism', name: 'Prism', note: 'Dark slab, a rainbow edge and colour-lit cards' },
    { id: 'pet', name: 'Pet', note: 'A little handheld egg with a pixel pet' },
    { id: 'cloud', name: 'Cloud', note: 'A soft glass cloud with a sun' },
    { id: 'charm', name: 'Charm', note: 'A round charm with two small charms' }
];
export const HUD_LAYOUTS = [
    { id: 'toast', name: 'Toast stack', note: 'Every request as its own card' },
    { id: 'pill', name: 'Pill', note: 'A count with faces, the newest slides in' },
    { id: 'edge', name: 'Edge tab', note: 'A thin tab on the left edge' },
    { id: 'orbs', name: 'Orbs', note: 'Round faces with an aurora ring, the count on top' },
    { id: 'banner', name: 'Banner', note: 'One wide aurora banner with the newest name' },
    { id: 'mini', name: 'Mini', note: 'Just a small glowing count, easy to ignore' }
];

const K_STYLE = 'Neon_wristStyle';
const K_HUD = 'Neon_hudLayout';
const K_MENU = 'Neon_wristMenu';
const K_MSTYLE = 'Neon_menuStyle';
const K_RAINBOW = 'Neon_rainbowTheme';
const K_CUSTOM = 'Neon_customPalette';
const K_CUSTOMC = 'Neon_customColors';
const K_WATCH = 'Neon_rightWatch';
const K_POINTER = 'Neon_pointerMode';
const K_TRACKERS = 'Neon_vrTrackers';
const K_LOOK = 'Neon_watchLook';
const K_MINE = 'Neon_wristMine';

/** The look of the watch face on the wrist. */
/** Rainbow theme: the full spectrum, more saturated, with bigger pulses. It replaces the accent-derived colours. */
export const rainbowTheme = ref(false);
/** Your own gradient: four colours of your choice replace the accent-derived ones (wins over the rainbow). */
export const customPalette = ref(false);
export const DEFAULT_CUSTOM = ['#19f5ff', '#ff2bd6', '#7b5cff', '#3dff9a'];
export const customColors = ref(DEFAULT_CUSTOM.slice());
export const wristStyle = ref('clear');
/** The look of the menu on the left wrist, picked on its own (it starts as whatever the watch was). */
export const menuStyle = ref('mine');
/** Your own wrist menu: buttons, how many per row, corners, material, batteries. */
export const wristMine = reactive(cleanWrist(null));
export const hudLayout = ref('pill');
export const wristMenu = ref(true);
/** The small watch that stays on the right wrist while the menu lives on the left. */
export const rightWatch = ref(true);
/** The watch fades away while you are not looking at your wrist. */
export const watchLook = ref(true);
/** Batteries (headset, controllers, trackers) on the watch, and a button on the menu that opens the full list. On by default. */
export const vrTrackers = ref(true);
/** How the laser position is mapped onto the overlay page (Standard is right for most; the others only if clicks land off target). */
export const pointerMode = ref(2);
export const POINTER_MODES = [
    { id: 2, name: 'Standard' },
    { id: 3, name: 'Standard, flipped' },
    { id: 0, name: 'Per panel' },
    { id: 1, name: 'Per panel, flipped' }
];
/** These watch faces are watch only, the menu on the left wrist keeps the glass look. */
export const WATCH_ONLY = ['pet', 'cloud', 'charm', 'clear', 'ripple', 'tube', 'charge', 'mini'];
/** The faces made for Neon's glass look; the others stay as classics. */
export const NEW_FACES = ['clear', 'ripple', 'tube', 'charge', 'mini'];
export const MENU_ONLY = ['mine'];

let loaded = null;
/** Reads the three settings once. */
export function loadVrStyle() {
    if (!loaded) {
        loaded = Promise.all([
            configRepository.getString(K_STYLE, 'clear'),
            configRepository.getString(K_HUD, 'pill'),
            configRepository.getBool(K_MENU, true),
            configRepository.getBool(K_WATCH, true),
            configRepository.getString(K_POINTER, '2'),
            configRepository.getString(K_MSTYLE, ''),
            configRepository.getBool(K_RAINBOW, false),
            configRepository.getBool(K_CUSTOM, false),
            configRepository.getString(K_CUSTOMC, ''),
            configRepository.getBool(K_TRACKERS, true),
            configRepository.getBool(K_LOOK, true),
            configRepository.getString(K_MINE, ''),
            configRepository.getBool('Neon_newFaces', false)
        ])
            .then(([s, h, m, rw, pm, ms, rb, cp, cc, tr, wl, mine, moved]) => {
                watchLook.value = !!wl;
                try {
                    Object.assign(wristMine, cleanWrist(mine ? JSON.parse(mine) : null));
                } catch {
                    // keep the default menu
                }
                // the redesign: everyone starts on the new face and their own menu once, the classics stay in the list
                if (!moved) {
                    s = 'clear';
                    ms = 'mine';
                    configRepository.setString(K_STYLE, s);
                    configRepository.setString(K_MSTYLE, ms);
                    configRepository.setBool('Neon_newFaces', true);
                }
                vrTrackers.value = !!tr;
                rainbowTheme.value = !!rb;
                customPalette.value = !!cp;
                try {
                    const arr = JSON.parse(cc);
                    if (Array.isArray(arr) && arr.length === 4 && arr.every((c) => /^#[0-9a-f]{6}$/i.test(c))) customColors.value = arr;
                } catch {
                    // keep the default colours
                }
                wristStyle.value = WRIST_STYLES.some((x) => x.id === s) && !MENU_ONLY.includes(s) ? s : 'clear';
                const mid = ms || wristStyle.value;
                menuStyle.value = WRIST_STYLES.some((x) => x.id === mid) && !WATCH_ONLY.includes(mid) ? mid : 'mine';
                hudLayout.value = HUD_LAYOUTS.some((x) => x.id === h) ? h : 'pill';
                wristMenu.value = !!m;
                rightWatch.value = !!rw;
                pointerMode.value = POINTER_MODES.some((x) => String(x.id) === String(pm)) ? Number(pm) : 2;
            })
            .catch(() => {});
    }
    return loaded;
}

export function setWristStyle(id) {
    if (!WRIST_STYLES.some((x) => x.id === id)) return;
    wristStyle.value = id;
    configRepository.setString(K_STYLE, id);
}
export function setMenuStyle(id) {
    if (!WRIST_STYLES.some((x) => x.id === id) || WATCH_ONLY.includes(id)) return;
    menuStyle.value = id;
    configRepository.setString(K_MSTYLE, id);
}
export function setHudLayout(id) {
    if (!HUD_LAYOUTS.some((x) => x.id === id)) return;
    hudLayout.value = id;
    configRepository.setString(K_HUD, id);
}
export function setWristMenu(on) {
    wristMenu.value = !!on;
    configRepository.setBool(K_MENU, wristMenu.value);
}
/** mode: 'accent' (colours follow the accent), 'rainbow' or 'custom' */
export function setPaletteMode(mode) {
    rainbowTheme.value = mode === 'rainbow';
    customPalette.value = mode === 'custom';
    configRepository.setBool(K_RAINBOW, rainbowTheme.value);
    configRepository.setBool(K_CUSTOM, customPalette.value);
}
export function setCustomColor(index, hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex) || index < 0 || index > 3) return;
    const next = customColors.value.slice();
    next[index] = hex;
    customColors.value = next;
    configRepository.setString(K_CUSTOMC, JSON.stringify(next));
}
export function setRainbowTheme(on) {
    setPaletteMode(on ? 'rainbow' : 'accent');
}
export function setRightWatch(on) {
    rightWatch.value = !!on;
    configRepository.setBool(K_WATCH, rightWatch.value);
}
export function setWatchLook(on) {
    watchLook.value = !!on;
    configRepository.setBool(K_LOOK, watchLook.value);
}
let mineTimer = null;
/** Changes your own wrist menu; it shows on the wrist at once and is saved a moment later. */
export function setWristMine(patch) {
    Object.assign(wristMine, cleanWrist({ ...wristMine, ...patch }));
    clearTimeout(mineTimer);
    mineTimer = setTimeout(() => configRepository.setString(K_MINE, JSON.stringify(wristMine)), 300);
}
export function setVrTrackers(on) {
    vrTrackers.value = !!on;
    configRepository.setBool(K_TRACKERS, vrTrackers.value);
}
export function setPointerMode(id) {
    const n = Number(id);
    if (!POINTER_MODES.some((x) => x.id === n)) return;
    pointerMode.value = n;
    configRepository.setString(K_POINTER, String(n));
}
