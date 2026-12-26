/**
 * Neon chatbox integrations. Each one turns something on your PC or in VRChat into a line of text.
 * Every enabled integration adds a line, and together they make the chatbox message.
 * Written from scratch, no code from other chatbox apps.
 */
import { reactive, ref, watch } from 'vue';

import { visibleIndexes } from './chatboxPages';
import configRepository from './config';
import { revealText } from './chatboxTypeout';
import { chatboxEnabled, chatboxNudge, chatboxPageHidden, chatboxStatusHidden, chatboxPages, chatboxPageSlots, registerComposer, renderChatbox, sysInfo } from './auroraChatbox';
import { useGameStore, useLocationStore } from '../stores';

const KEY = 'Neon_integrations';

/** Definitions: what each integration is and which options it has. */
export const INTEGRATIONS = reactive([
    {
        id: 'status',
        name: 'Personal status',
        desc: 'Write your own status message. Use the pages on this screen, with live values like {time} or {world}.',
        desktop: true,
        vr: true,
        icon: 'ri-chat-smile-3-line',
        defaults: { enabled: true }
    },
    {
        id: 'window',
        name: 'Window activity',
        desc: 'Shows if you are in VR or desktop mode, and in desktop mode the application you are focused on.',
        desktop: true,
        vr: true,
        icon: 'ri-window-line',
        defaults: { enabled: false, vrText: 'In VR', desktopText: 'Desktop', showApp: true },
        options: [
            { key: 'vrText', label: 'Text in VR', type: 'text' },
            { key: 'desktopText', label: 'Text on desktop', type: 'text' },
            { key: 'showApp', label: 'Show the focused app', type: 'bool' }
        ]
    },
    {
        id: 'time',
        name: 'Time',
        desc: 'Displays local time with optional time zone conversion.',
        desktop: true,
        vr: true,
        icon: 'ri-time-line',
        defaults: { enabled: false, hour12: false, tz: '', label: '' },
        options: [
            { key: 'label', label: 'Label (optional)', type: 'text' },
            { key: 'tz', label: 'Time zone (like Europe/Vienna, empty = local)', type: 'text' },
            { key: 'hour12', label: '12 hour clock', type: 'bool' }
        ]
    },
    {
        id: 'medialink',
        name: 'MediaLink',
        desc: 'Shows the song and artist from any media session on your PC (Spotify, Chrome, Brave, and so on).',
        desktop: true,
        vr: true,
        icon: 'ri-music-2-line',
        defaults: {
            enabled: false,
            autoswitch: true,
            picked: '',
            hidden: {},
            noArtist: {},
            noTitle: {},
            showIcon: true,
            iconText: '\u266a',
            showPaused: true,
            showStop: false,
            transient: false,
            transientSec: 15,
            playIcon: '',
            pauseIcon: '||',
            stopIcon: '\u25a0',
            separator: ' - ',
            titleFirst: false,
            playingText: '',
            pausedText: 'Paused',
            upper: false,
            autoswitchNew: true,
            forgetSec: 3,
            progress: 'none'
        },
        options: [
            { type: 'heading', label: 'Basic options', hint: 'How the song looks in your chatbox.' },
            { key: 'showIcon', label: 'Show media icon prefix', type: 'bool' },
            { key: 'iconText', label: 'Media icon', type: 'text', small: true },
            { key: 'showPaused', label: 'Show pause icon when music is paused', type: 'bool' },
            { type: 'heading', label: 'Transient mode', hint: 'Only show the song for a short time after it changes.' },
            { key: 'transient', label: 'Only show when changing', type: 'bool' },
            { key: 'transientSec', label: 'Seconds to show it', type: 'number', small: true },
            { type: 'heading', label: 'Customization', hint: 'Icons, separator and state text. Use \\n for a new line.' },
            { key: 'showStop', label: 'Show stop icon', type: 'bool' },
            { key: 'playIcon', label: 'Play icon', type: 'text', small: true },
            { key: 'pauseIcon', label: 'Pause icon', type: 'text', small: true },
            { key: 'stopIcon', label: 'Stop icon', type: 'text', small: true },
            { key: 'separator', label: 'Separator', type: 'text', small: true },
            { key: 'titleFirst', label: 'Title first (song, then artist)', type: 'bool' },
            { key: 'playingText', label: 'Playing text', type: 'text', small: true },
            { key: 'pausedText', label: 'Paused text', type: 'text', small: true },
            { key: 'upper', label: 'Force uppercase', type: 'bool' },
            { type: 'heading', label: 'MediaLink behavior', hint: 'How it picks and forgets media sessions.' },
            { key: 'autoswitch', label: 'Switch to whatever starts playing', type: 'bool' },
            { key: 'autoswitchNew', label: 'Turn switching on when a new session shows up', type: 'bool' },
            { key: 'forgetSec', label: 'Forget a session this many seconds after it disconnects', type: 'number', small: true },
            { type: 'heading', label: 'Media progress bar', hint: 'Whether and how the song position is shown.' },
            {
                key: 'progress',
                label: 'Progress style',
                type: 'select',
                choices: [
                    { value: 'none', label: 'Off' },
                    { value: 'numbers', label: 'Numbers (1:23 / 3:45)' },
                    { value: 'small', label: 'Small numbers' },
                    { value: 'bar', label: 'Bar' },
                    { value: 'barnumbers', label: 'Bar and numbers' }
                ]
            }
        ]
    },
    {
        id: 'components',
        name: 'Component stats',
        desc: 'Display your CPU, GPU, RAM and VRAM usage in real time.',
        desktop: true,
        vr: true,
        icon: 'ri-cpu-line',
        defaults: { enabled: false, cpu: true, gpu: true, ram: true, vram: false, battery: false },
        options: [
            { key: 'cpu', label: 'CPU', type: 'bool' },
            { key: 'gpu', label: 'GPU (NVIDIA)', type: 'bool' },
            { key: 'ram', label: 'RAM', type: 'bool' },
            { key: 'vram', label: 'VRAM (NVIDIA)', type: 'bool' },
            { key: 'battery', label: 'PC battery', type: 'bool' }
        ]
    },
    {
        id: 'network',
        name: 'Network stats',
        desc: 'Display real-time network stats such as download and upload speeds.',
        desktop: true,
        vr: false,
        icon: 'ri-wifi-line',
        defaults: { enabled: false }
    },
    {
        id: 'weather',
        name: 'Weather',
        desc: 'Shows only the temperature (never the city), and picks Celsius or Fahrenheit by itself.',
        desktop: true,
        vr: true,
        icon: 'ri-sun-cloudy-line',
        defaults: { enabled: false, city: '', fahrenheit: false, auto: true },
        options: [
            { key: 'city', label: 'City (used to look up the temperature, never shown)', type: 'text' },
            { key: 'auto', label: 'Switch between C and F automatically', type: 'bool' },
            { key: 'fahrenheit', label: 'Fahrenheit (when automatic is off)', type: 'bool' }
        ]
    },
    {
        id: 'radar',
        name: 'VRChat Radar',
        desc: 'World info, player count and session time for your current VRChat session.',
        desktop: true,
        vr: true,
        icon: 'ri-radar-line',
        defaults: { enabled: false, world: true, players: true, session: true },
        options: [
            { key: 'world', label: 'World name', type: 'bool' },
            { key: 'players', label: 'Player count', type: 'bool' },
            { key: 'session', label: 'Time in this world', type: 'bool' }
        ]
    },
    {
        id: 'afk',
        name: 'AFK status',
        desc: 'Adds "AFK" when you have been idle for a while.',
        desktop: true,
        vr: false,
        icon: 'ri-zzz-line',
        defaults: { enabled: false, minutes: 5, text: 'AFK' },
        options: [
            { key: 'minutes', label: 'Idle minutes', type: 'number' },
            { key: 'text', label: 'Text', type: 'text' }
        ]
    }
]);

/** Chatbox lines that modules add (ids start with "mod-"): id -> render(options) */
const externalRenderers = new Map();

/** Adds an integration made by a module. Replaces one with the same id. */
export function addExternalIntegration(def, render) {
    removeExternalIntegrations((d) => d.id === def.id);
    INTEGRATIONS.push({ desktop: true, vr: true, icon: 'ri-puzzle-line', ...def, external: true });
    externalRenderers.set(def.id, render);
    state[def.id] = { slot: 'top', ...def.defaults, ...(state[def.id] || {}) };
}

/** Removes the integrations of a module (the user's settings for them stay saved). */
export function removeExternalIntegrations(match) {
    for (let i = INTEGRATIONS.length - 1; i >= 0; i--) {
        if (INTEGRATIONS[i].external && match(INTEGRATIONS[i])) {
            externalRenderers.delete(INTEGRATIONS[i].id);
            INTEGRATIONS.splice(i, 1);
        }
    }
}

export const state = reactive({});
export const mediaSessions = ref([]);
const weather = ref('');
let loaded = false;
let lastPlaying = {};
let weatherTimer = null;
const worldSince = { loc: '', at: Date.now() };

function ensureDefaults() {
    for (const def of INTEGRATIONS) {
        state[def.id] = { slot: def.id === 'status' ? 'rotate' : 'top', ...def.defaults, ...(state[def.id] || {}) };
    }
}

export async function initIntegrations() {
    if (loaded) {
        return;
    }
    loaded = true;
    try {
        const saved = JSON.parse(await configRepository.getString(KEY, '{}'));
        for (const [id, value] of Object.entries(saved)) {
            state[id] = value;
        }
    } catch {
        // start from the defaults
    }
    ensureDefaults();
    watch(state, () => configRepository.setString(KEY, JSON.stringify(state)), { deep: true });
    // wait until you stop typing the city, every look up goes over the network
    let weatherWait = null;
    watch(() => [state.weather?.city, state.weather?.enabled, state.weather?.fahrenheit, state.weather?.auto], () => {
        clearTimeout(weatherWait);
        weatherWait = setTimeout(startWeather, 800);
    });
    watch(() => sysInfo.value, trackMedia);
    watch(() => [state.medialink?.enabled, chatboxEnabled.value, useGameStore().isGameRunning], startMediaPoll);
    // nvidia-smi is only started while the chatbox shows GPU or VRAM
    const syncGpu = () => {
        const c = state.components;
        const want = !!(chatboxEnabled.value && c?.enabled && (c.gpu || c.vram));
        try {
            AppApi.NeonWantGpu?.(want);
        } catch {
            // older build
        }
    };
    watch(() => [chatboxEnabled.value, state.components?.enabled, state.components?.gpu, state.components?.vram], syncGpu);
    syncGpu();
    startMediaPoll();
    registerComposer(compose);
    startWeather();
}

export function setEnabled(id, value) {
    state[id].enabled = !!value;
}

export function setOption(id, key, value) {
    state[id][key] = value;
}

// ---------- media: remember which session started playing last ----------
const knownSessions = new Set();
/** sessions that disappeared, kept for a few seconds: id -> { session, gone } */
const goneSessions = new Map();
let mediaTimer = null;
let lastMediaKey = '';
let songChangedAt = 0;

function trackMedia(info) {
    if (!Array.isArray(info?.sessions)) {
        return;
    }
    const m = state.medialink;
    const sessions = info.sessions;
    const now = Date.now();
    const ids = new Set(sessions.map((s) => s.id));
    // keep sessions that just disconnected for a moment, so a short hiccup does not blank the chatbox
    for (const old of mediaSessions.value) {
        if (!ids.has(old.id) && !goneSessions.has(old.id)) {
            goneSessions.set(old.id, { session: old, gone: now });
        }
    }
    const forget = Math.max(0, Number(m?.forgetSec) || 0) * 1000;
    for (const [id, g] of goneSessions) {
        if (ids.has(id) || now - g.gone > forget) {
            goneSessions.delete(id);
        }
    }
    mediaSessions.value = [...sessions, ...[...goneSessions.values()].map((g) => g.session)];
    if (!m) {
        return;
    }
    for (const s of sessions) {
        if (!knownSessions.has(s.id)) {
            if (knownSessions.size && m.autoswitchNew) {
                m.autoswitch = true;
            }
            knownSessions.add(s.id);
        }
        if (s.playing && !lastPlaying[s.id] && m.autoswitch) {
            m.picked = s.id;
        }
        lastPlaying[s.id] = s.playing;
    }
    // a new song or play / pause: send it straight away instead of waiting for the next chatbox tick
    const chosen = pickSession();
    const key = chosen ? `${chosen.id}|${chosen.title}|${chosen.artist}|${chosen.state}` : '';
    if (key !== lastMediaKey) {
        const songChanged = !chosen || !lastMediaKey.startsWith(`${chosen.id}|${chosen.title}|${chosen.artist}|`);
        lastMediaKey = key;
        if (songChanged) {
            songChangedAt = now;
        }
        if (m.enabled) {
            chatboxNudge();
        }
    }
}

async function pollMedia() {
    try {
        trackMedia(JSON.parse((await AppApi.GetNeonMedia()) || '{}'));
    } catch {
        // older Windows app: the 3 second system snapshot still feeds trackMedia
    }
}
function startMediaPoll() {
    clearInterval(mediaTimer);
    mediaTimer = null;
    // only the chatbox in VRChat needs it to the second, for everything else the system snapshot is quick enough
    if (state.medialink?.enabled && chatboxEnabled.value && useGameStore().isGameRunning) {
        pollMedia();
        mediaTimer = setInterval(pollMedia, 1000);
    }
}

export function friendlyApp(id) {
    const base = String(id || '').split(/[!\\/]/)[0].replace(/\.exe$/i, '');
    const last = base.split('.').pop() || base;
    return last.charAt(0).toUpperCase() + last.slice(1);
}

function pickSession() {
    const m = state.medialink;
    if (!m) {
        return null;
    }
    const sessions = mediaSessions.value.filter((s) => !m.hidden?.[s.id] && s.title);
    const st = (s) => s.state || (s.playing ? 'playing' : 'paused');
    return (
        sessions.find((s) => s.id === m.picked && st(s) === 'playing') ||
        sessions.find((s) => st(s) === 'playing') ||
        sessions.find((s) => s.id === m.picked) ||
        sessions[0] ||
        null
    );
}

const SMALL = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', ':': 'ː', '/': 'ᐟ', ' ': ' ' };
function clock(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
function progressText(style, pos, dur) {
    if (!dur || style === 'none') {
        return '';
    }
    const nums = `${clock(pos)} / ${clock(dur)}`;
    const width = 10;
    const at = Math.min(width - 1, Math.floor((pos / dur) * width));
    const bar = '━'.repeat(at) + '◉' + '─'.repeat(width - 1 - at);
    switch (style) {
        case 'numbers':
            return nums;
        case 'small':
            return [...nums].map((c) => SMALL[c] ?? c).join('');
        case 'bar':
            return bar;
        case 'barnumbers':
            return `${clock(pos)} ${bar} ${clock(dur)}`;
        default:
            return '';
    }
}
const nl = (text) => String(text ?? '').replace(/\\n/g, '\n');

function mediaLine() {
    const m = state.medialink;
    const chosen = pickSession();
    if (!chosen) {
        return '';
    }
    const st = chosen.state || (chosen.playing ? 'playing' : 'paused');
    if ((st === 'paused' && !m.showPaused) || (st === 'stopped' && !m.showStop)) {
        return '';
    }
    if (m.transient && st === 'playing' && Date.now() - songChangedAt > Math.max(3, Number(m.transientSec) || 15) * 1000) {
        return '';
    }
    const parts = [];
    const artist = chosen.artist && !m.noArtist?.[chosen.id] ? cleanArtist(chosen.artist, chosen.id) : '';
    const title = !m.noTitle?.[chosen.id] ? chosen.title : '';
    const order = m.titleFirst ? [title, artist] : [artist, title];
    const song = order.filter(Boolean).join(nl(m.separator ?? ' - '));
    if (!song) {
        return '';
    }
    if (m.showIcon && m.iconText) parts.push(nl(m.iconText));
    const icon = st === 'playing' ? m.playIcon : st === 'paused' ? m.pauseIcon : m.stopIcon;
    if (icon) parts.push(nl(icon));
    const label = st === 'playing' ? m.playingText : st === 'paused' ? m.pausedText : '';
    if (label) parts.push(nl(label));
    parts.push(song);
    let line = parts.join(' ');
    const prog = progressText(m.progress, chosen.pos, chosen.dur);
    if (prog) line += `\n${prog}`;
    return m.upper ? line.toUpperCase() : line;
}

// ---------- weather (open-meteo, no key needed) ----------
const FAHRENHEIT_COUNTRIES = new Set(['US', 'LR', 'MM', 'BS', 'BZ', 'KY', 'PW', 'FM', 'MH']);
/** Fahrenheit where the place uses it, Celsius everywhere else. */
export function usesFahrenheit(countryCode) {
    return FAHRENHEIT_COUNTRIES.has(String(countryCode || '').toUpperCase());
}
/** Apple Music puts "Artist - Album" into the artist field; keep only the artist. */
export function cleanArtist(artist, sessionId) {
    const a = String(artist || '');
    if (!/apple/i.test(String(sessionId || ''))) return a;
    return a.split(/\s[\u2014\u2013-]\s/)[0].trim();
}

let weatherRun = 0;
async function fetchWeather() {
    const run = ++weatherRun;
    const w = state.weather;
    if (!w?.enabled || !w.city) {
        weather.value = '';
        return;
    }
    try {
        const geo = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(w.city)}`)).json();
        if (run !== weatherRun) {
            return; // the city or the unit changed meanwhile
        }
        const place = geo?.results?.[0];
        if (!place) {
            weather.value = '';
            return;
        }
        const useF = w.auto === false ? !!w.fahrenheit : usesFahrenheit(place.country_code);
        const unit = useF ? '&temperature_unit=fahrenheit' : '';
        const data = await (
            await fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m${unit}`
            )
        ).json();
        const c = data?.current;
        if (c && run === weatherRun) {
            weather.value = `${Math.round(c.temperature_2m)}\u00b0${useF ? 'F' : 'C'}`;
        }
    } catch {
        // no network yet (Neon starts with Windows): try again soon, not in 15 minutes
        if (run === weatherRun) {
            weather.value = '';
            setTimeout(() => run === weatherRun && fetchWeather(), 60000);
        }
    }
}
function startWeather() {
    clearInterval(weatherTimer);
    fetchWeather();
    weatherTimer = setInterval(fetchWeather, 15 * 60 * 1000);
}

// ---------- compose ----------
function fmtSpeed(kb) {
    return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB/s` : `${kb} KB/s`;
}

function minutesSince(ms) {
    const m = Math.max(0, Math.floor((Date.now() - ms) / 60000));
    return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

function lineFor(id) {
    const s = state[id];
    const external = externalRenderers.get(id);
    if (external) {
        try {
            return String(external({ ...s }) ?? '');
        } catch (e) {
            console.error('module line failed', id, e);
            return '';
        }
    }
    const info = sysInfo.value || {};
    switch (id) {
        case 'window': {
            const inVr = !useGameStore().isGameNoVR;
            if (inVr) return s.vrText;
            const app = s.showApp && info.app ? `: ${info.app}` : '';
            return `${s.desktopText}${app}`;
        }
        case 'time': {
            try {
                const text = new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: !!s.hour12,
                    ...(s.tz ? { timeZone: s.tz } : {})
                });
                return s.label ? `${s.label} ${text}` : text;
            } catch {
                return ''; // bad time zone name
            }
        }
        case 'medialink':
            return mediaLine();
        case 'components': {
            const parts = [];
            if (s.cpu && info.cpu != null) parts.push(`CPU ${info.cpu}%`);
            if (s.gpu && info.gpu != null) parts.push(`GPU ${info.gpu}%`);
            if (s.ram && info.ram != null) parts.push(`RAM ${info.ram}%`);
            if (s.vram && info.vram != null) parts.push(`VRAM ${info.vram}%`);
            if (s.battery && info.battery != null) parts.push(`BAT ${info.battery}%${info.charging ? '+' : ''}`);
            return parts.join(' | ');
        }
        case 'network':
            return info.netDownKb != null ? `↓ ${fmtSpeed(info.netDownKb)} ↑ ${fmtSpeed(info.netUpKb)}` : '';
        case 'weather':
            return weather.value;
        case 'radar': {
            const loc = useLocationStore().lastLocation;
            if (!loc?.location || loc.location === 'offline') return '';
            if (worldSince.loc !== loc.location) {
                worldSince.loc = loc.location;
                worldSince.at = loc.date || Date.now();
            }
            const parts = [];
            if (s.world && loc.name) parts.push(loc.name);
            if (s.players) parts.push(`${loc.playerList?.size ?? 0} players`);
            if (s.session) parts.push(minutesSince(worldSince.at));
            return parts.join(' | ');
        }
        case 'afk':
            return (info.idleSeconds || 0) >= (Number(s.minutes) || 5) * 60 ? s.text : '';
        default:
            return '';
    }
}

/** Typewriter: shows only the first part of a status line (reveal 0 to 1); null shows all of it. */
function maskStatus(text, reveal) {
    return reveal == null ? text : revealText(text, reveal);
}

/**
 * Builds the chatbox text. Every item has a slot:
 *  top and bottom are always shown, rotate items take turns in the middle (one at a time).
 */
function compose(counter = 0, reveal = null) {
    const top = [];
    const bottom = [];
    const rotate = [];
    const put = (slot, text) => {
        const line = String(text || '').trim();
        if (!line) {
            return;
        }
        (slot === 'top' ? top : slot === 'bottom' ? bottom : rotate).push(line);
    };
    if (!loaded) {
        if (chatboxStatusHidden.value) {
            return '';
        }
        const shown = visibleIndexes(chatboxPageHidden.value, chatboxPages.value.length);
        return shown.length ? maskStatus(renderChatbox(chatboxPages.value[shown[counter % shown.length]] || ''), reveal) : '';
    }
    for (const def of INTEGRATIONS) {
        if (!state[def.id]?.enabled) {
            continue;
        }
        if (def.id === 'status') {
            if (chatboxStatusHidden.value) {
                continue;
            }
            chatboxPages.value.forEach((page, i) => {
                if (chatboxPageHidden.value[i]) {
                    return;
                }
                put(chatboxPageSlots.value[i] || 'rotate', maskStatus(renderChatbox(page), reveal));
            });
        } else {
            put(state[def.id].slot, lineFor(def.id));
        }
    }
    const lines = [...top];
    if (rotate.length) {
        lines.push(rotate[counter % rotate.length]);
    }
    lines.push(...bottom);
    return lines.join('\n').slice(0, 144);
}

export function setSlot(id, slot) {
    if (state[id] && ['top', 'bottom', 'rotate'].includes(slot)) {
        state[id].slot = slot;
    }
}

