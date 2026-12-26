/**
 * How the SteamVR wrist and the request HUD look and behave:
 *  - wristStyle: which watch face is drawn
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
    { id: 'pet', name: 'Pet', note: 'A little handheld egg with a pixel pet' },
    { id: 'cloud', name: 'Cloud', note: 'A soft glass cloud with a sun' },
    { id: 'charm', name: 'Charm', note: 'A round charm with two small charms' }
];
export const HUD_LAYOUTS = [
    { id: 'toast', name: 'Toast stack', note: 'Every request as its own card' },
    { id: 'pill', name: 'Pill', note: 'A count with faces, the newest slides in' },
    { id: 'edge', name: 'Edge tab', note: 'A thin tab on the left edge' },
    { id: 'orbs', name: 'Orbs', note: 'Round faces with a glowing ring, the count on top' },
    { id: 'banner', name: 'Banner', note: 'One wide glowing banner with the newest name' },
    { id: 'mini', name: 'Mini', note: 'Just a small glowing count, easy to ignore' }
];

const K_STYLE = 'Neon_wristStyle';
const K_HUD = 'Neon_hudLayout';
const K_MENU = 'Neon_wristMenu';
const K_WATCH = 'Neon_rightWatch';
const K_POINTER = 'Neon_pointerMode';
const K_TRACKERS = 'Neon_vrTrackers';
const K_LOOK = 'Neon_watchLook';
const K_MINE = 'Neon_wristMine';

/** The watch face. */
export const wristStyle = ref('clear');
/** The menu on the left wrist: its design and the buttons on it. */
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
let loaded = null;
/** Reads the settings once. */
export function loadVrStyle() {
    if (!loaded) {
        loaded = Promise.all([
            configRepository.getString(K_STYLE, 'clear'),
            configRepository.getString(K_HUD, 'pill'),
            configRepository.getBool(K_MENU, true),
            configRepository.getBool(K_WATCH, true),
            configRepository.getString(K_POINTER, '2'),
            configRepository.getBool(K_TRACKERS, true),
            configRepository.getBool(K_LOOK, true),
            configRepository.getString(K_MINE, '')
        ])
            .then(([s, h, m, rw, pm, tr, wl, mine]) => {
                watchLook.value = !!wl;
                try {
                    Object.assign(wristMine, cleanWrist(mine ? JSON.parse(mine) : null));
                } catch {
                    // keep the default menu
                }
                vrTrackers.value = !!tr;
                // the faces of older versions are gone, whoever had one gets Clear
                wristStyle.value = WRIST_STYLES.some((x) => x.id === s) ? s : 'clear';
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
export function setHudLayout(id) {
    if (!HUD_LAYOUTS.some((x) => x.id === id)) return;
    hudLayout.value = id;
    configRepository.setString(K_HUD, id);
}
export function setWristMenu(on) {
    wristMenu.value = !!on;
    configRepository.setBool(K_MENU, wristMenu.value);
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
/** Changes the wrist menu; it shows on the wrist at once and is saved a moment later. */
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
