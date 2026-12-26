/**
 * What can go where: the widgets of the home page, the buttons of the left wrist menu, and the goals of the first start
 * that fill both (plus the sidebar) for you. Pure data and logic, no Vue, so the pages, the headset and the tests share it.
 */

/** Home widgets and the size they start with: columns and rows of the home grid. */
export const WIDGETS = [
    { id: 'song', w: 2, h: 4 },
    { id: 'clock', w: 2, h: 2 },
    { id: 'switches', w: 2, h: 3 },
    { id: 'battery', w: 2, h: 2 },
    { id: 'here', w: 2, h: 2 },
    { id: 'friends', w: 2, h: 4 },
    { id: 'week', w: 2, h: 3 },
    { id: 'timer', w: 2, h: 2 },
    { id: 'worlds', w: 2, h: 4 },
    { id: 'met', w: 2, h: 4 },
    { id: 'today', w: 2, h: 2 },
    { id: 'total', w: 2, h: 2 },
    { id: 'notes', w: 2, h: 4 },
    { id: 'memories', w: 2, h: 4 }
];
const WIDGET_IDS = WIDGETS.map((w) => w.id);
/** Smallest and largest size of a widget. */
export const TILE = { minW: 2, maxW: 6, minH: 2, maxH: 8 };
const defaultTile = (id) => {
    const { w, h } = WIDGETS.find((x) => x.id === id);
    return [id, w, h];
};

/** Buttons you can put on the wrist menu. `state` is the key that lights the button up. */
export const WRIST_BUTTONS = [
    { cmd: 'mmMute', label: 'Mute', icon: 'muted', state: 'micMuted' },
    { cmd: 'mmToggle', label: 'Mic mixer', icon: 'sliders', state: 'mixer' },
    { cmd: 'mmMusic', label: 'Mic music', icon: 'music', state: 'mixMusic' },
    { cmd: 'mPlay', label: 'Play', icon: 'playpause', state: 'playing' },
    { cmd: 'mPrev', label: 'Previous', icon: 'prev' },
    { cmd: 'mNext', label: 'Next', icon: 'next' },
    { cmd: 'mmUp', label: 'Music louder', icon: 'louder' },
    { cmd: 'mmDown', label: 'Music quieter', icon: 'quieter' },
    { cmd: 'chatbox', label: 'Chatbox', icon: 'chat', state: 'chatbox' },
    { cmd: 'stt', label: 'Speech to text', icon: 'wave', state: 'stt' },
    { cmd: 'music', label: 'Song in chatbox', icon: 'songchat', state: 'songInChatbox' },
    { cmd: 'brb', label: 'BRB', icon: 'walk' },
    { cmd: 'clear', label: 'Clear chatbox', icon: 'chatclear' },
    { cmd: 'afk', label: 'AFK', icon: 'moon', state: 'afk' },
    { cmd: 'trkOpen', label: 'Batteries', icon: 'battery' },
    { cmd: 'dragToggle', label: 'Space drag', icon: 'grab', state: 'drag' },
    { cmd: 'dragReset', label: 'Reset space', icon: 'refresh' },
    { cmd: 'dragBase', label: 'Save space', icon: 'pin' },
    { cmd: 'heightUp', label: 'Taller', icon: 'taller' },
    { cmd: 'heightDown', label: 'Smaller', icon: 'shorter' },
    { cmd: 'heightNormal', label: 'My height', icon: 'person' },
    { cmd: 'timer5', label: '5 min', icon: 'alarm', big: '5', unit: 'min' },
    { cmd: 'timer15', label: '15 min', icon: 'alarm', big: '15', unit: 'min' },
    { cmd: 'timer30', label: '30 min', icon: 'alarm', big: '30', unit: 'min' },
    { cmd: 'timer60', label: '1 hour', icon: 'alarm', big: '1', unit: 'hour' },
    { cmd: 'stopAlarm', label: 'Stop alarm', icon: 'alarmoff' },
    { cmd: 'requests', label: 'Requests', icon: 'heart', state: 'requests' },
    { cmd: 'sounds', label: 'Sounds', icon: 'speaker', state: 'sounds' },
    { cmd: 'quitGame', label: 'Close VRChat', icon: 'power' }
];
const WRIST_IDS = WRIST_BUTTONS.map((b) => b.cmd);
export const WRIST_MAX = 16;

/** The designs of the wrist menu. `ground` is what a design stands on until you pick something else. */
export const WRIST_MENUS = [
    { id: 'record', name: 'Record', ground: 'glass' },
    { id: 'sleeve', name: 'Sleeve', ground: 'glass' },
    { id: 'halo', name: 'Halo', ground: 'glass' },
    { id: 'sign', name: 'Sign', ground: 'dark' },
    { id: 'bubbles', name: 'Bubbles', ground: 'none' },
    { id: 'blocks', name: 'Blocks', ground: 'dark' },
    { id: 'poster', name: 'Poster', ground: 'glass' }
];
export const DEFAULT_WRIST = {
    buttons: ['mmMute', 'mmMusic', 'chatbox', 'stt', 'afk', 'mPlay', 'mNext', 'timer15', 'trkOpen'],
    design: 'record',
    ground: 'glass',
    corners: 'soft',
    names: true,
    batteries: true
};
export const WRIST_OPTIONS = { design: WRIST_MENUS.map((m) => m.id), ground: ['glass', 'dark', 'none'], corners: ['square', 'soft', 'round'] };

export const DEFAULT_HOME = ['song', 'clock', 'switches', 'battery', 'here', 'friends', 'week', 'timer'].map(defaultTile);

const uniq = (list) => list.filter((x, i) => list.indexOf(x) === i);

/** Whatever was stored, as a valid home layout: known widgets, each once, as [id, columns, rows]. */
export function cleanHome(raw) {
    if (!Array.isArray(raw)) return DEFAULT_HOME.map((x) => [...x]);
    const seen = new Set();
    const out = [];
    for (const x of raw) {
        const id = Array.isArray(x) ? x[0] : x;
        if (!WIDGET_IDS.includes(id) || seen.has(id)) continue;
        seen.add(id);
        // layouts saved with the old four sizes have no rows: those get the widget's own size
        const [, w, h] = defaultTile(id);
        const own = Array.isArray(x) && Number.isInteger(x[1]) && Number.isInteger(x[2]);
        const fit = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        out.push(own ? [id, fit(x[1], TILE.minW, TILE.maxW), fit(x[2], TILE.minH, TILE.maxH)] : [id, w, h]);
    }
    return out;
}

export function cleanWrist(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const pick = (k) => (WRIST_OPTIONS[k].includes(r[k]) ? r[k] : DEFAULT_WRIST[k]);
    const buttons = Array.isArray(r.buttons) ? uniq(r.buttons.filter((b) => WRIST_IDS.includes(b))).slice(0, WRIST_MAX) : [...DEFAULT_WRIST.buttons];
    return { buttons, design: pick('design'), ground: pick('ground'), corners: pick('corners'), names: r.names !== false, batteries: r.batteries !== false };
}

/** Moves one entry of a list to another place. Returns a new list (the same one when nothing can move). */
export function moveItem(list, from, to) {
    if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
    const out = list.slice();
    out.splice(to, 0, out.splice(from, 1)[0]);
    return out;
}

/** The first start: what do you want Neon for? */
export const GOALS = [
    { id: 'friends', home: ['friends', 'met'], wrist: ['requests'], nav: ['friends-locations', 'friend-list', 'feed', 'notification'] },
    { id: 'fbt', home: ['battery'], wrist: ['trkOpen', 'dragReset'], nav: ['space'] },
    { id: 'music', home: ['song'], wrist: ['mmMusic', 'mPlay', 'mNext'], nav: ['mic', 'chatbox'] },
    { id: 'mute', home: [], wrist: ['stt', 'chatbox', 'clear'], nav: ['speech', 'chatbox'] },
    { id: 'sleep', home: ['timer', 'clock'], wrist: ['timer30', 'afk'], nav: ['automations'] },
    { id: 'worlds', home: ['here', 'worlds'], wrist: [], nav: ['favorite-worlds', 'game-log', 'tool-gallery'] },
    { id: 'host', home: ['here', 'met'], wrist: ['brb'], nav: ['player-list', 'tool-group-calendar', 'tool-group-invites'] },
    { id: 'stats', home: ['week', 'today', 'total'], wrist: [], nav: ['insights', 'charts-instance'] }
];

/** Every feature of Neon's own stays in the sidebar whatever you pick: a feature nobody sees is a feature nobody uses. */
export const NAV_TOOLS = ['mic', 'chatbox', 'speech', 'wrist', 'space', 'stickers', 'automations'];
export const NAV_VRCHAT = ['friends-locations', 'friend-list', 'feed', 'notification', 'favorite-worlds'];

/** The answers of the first start, turned into a home page, a wrist menu and the extra sidebar entries. */
export function buildSetup(goalIds) {
    const goals = GOALS.filter((g) => goalIds.includes(g.id));
    if (!goals.length) return { home: cleanHome(null), wrist: cleanWrist(null), nav: [] };
    const home = uniq(['switches', 'battery', ...goals.flatMap((g) => g.home), 'week', 'clock']).map(defaultTile);
    let buttons = uniq(['mmMute', ...goals.flatMap((g) => g.wrist)]);
    // fill up to two full rows so the menu never looks half done
    for (const b of DEFAULT_WRIST.buttons) if (buttons.length < 6 || buttons.length % 3) buttons = uniq([...buttons, b]);
    return { home, wrist: { ...cleanWrist(null), buttons: buttons.slice(0, WRIST_MAX) }, nav: uniq(goals.flatMap((g) => g.nav)) };
}
