/**
 * Neon chatbox: puts a live line of text in the VRChat chatbox over OSC.
 * Written from scratch against the public VRChat OSC docs. No code from other chatbox apps.
 * VRChat limits: 144 characters, and it asks apps to send no faster than about every 1.5 seconds.
 */
import { ref, watch } from 'vue';

import configRepository from './config';
import { animFrame, hasAnimation } from './chatboxAnim';
import { needsKeepAlive, normalizeHidden, visibleIndexes } from './chatboxPages';
import { clampMs, revealText, TYPEOUT_DEFAULTS, typewriterPlan } from './chatboxTypeout';
import { unmuteCount, unmuteEnabled } from './unmuteCounter';
import { useFriendStore, useGameStore, useLocationStore } from '../stores';

export const chatboxEnabled = ref(false);
export const chatboxTemplate = ref('{time} | {world} | {friends} friends online');
export const chatboxInterval = ref(5);
export const chatboxNotify = ref(false);
// the two control characters VRChat reads as "draw this text without the bubble behind it"
export const NO_BG_SUFFIX = '\u0003\u001f';
export const chatboxNoBg = ref(false);
export const chatboxTypingIndicator = ref(true);
/** Quick hide for the Personal status lines: the rest of the chatbox keeps going. */
export const chatboxStatusHidden = ref(false);
/** The typewriter's own typing bubble. Off by default: VRChat shifts the whole chatbox when the bubble comes and goes. */
export const chatboxTwIndicator = ref(false);
export const chatboxLive = ref(false);
export const chatboxTypeout = ref(false);
export const chatboxTypeMs = ref(TYPEOUT_DEFAULTS.typeMs);
export const chatboxHoldMs = ref(TYPEOUT_DEFAULTS.holdMs);
export const chatboxEraseMs = ref(TYPEOUT_DEFAULTS.eraseMs);
let twTimers = [];
let twActive = false;
let liveTimer = null;
export const chatboxPad = ref(0);
/** Cuts to a length without leaving half an emoji behind (VRChat shows that as a broken character). */
function cut(text, limit = 144) {
    const t = text.slice(0, limit);
    return t.length < text.length && /[\uD800-\uDBFF]$/.test(t) ? t.slice(0, -1) : t;
}
/** Spaces in front of the text, then the no-background marker when that is on; always within 144 characters. */
export function withBackgroundSetting(text, noBg, pad = chatboxPad.value) {
    const lead = ' '.repeat(Math.max(0, Math.min(30, Number(pad) || 0)));
    const room = 144 - (noBg ? NO_BG_SUFFIX.length : 0);
    const body = cut(lead + String(text ?? ''), room);
    return noBg ? body + NO_BG_SUFFIX : body;
}
export const chatboxPreview = ref('');
/** Pages rotate every interval, like a slideshow of lines. */
export const chatboxPages = ref(['{time} | {world} | {friends} friends online']);
/** Where each page sits: 'top' and 'bottom' are always shown, 'rotate' pages take turns in the middle. */
export const chatboxPageSlots = ref(['rotate']);
/** One flag per page: true hides it (it stays saved, just not shown in the chatbox). */
export const chatboxPageHidden = ref([false]);
/** Counts ticks, used to pick which rotating item is shown. */
export const rotateCounter = ref(0);
/** Latest snapshot from the PC: window, app, music, cpu, ram, battery, idleSeconds. */
export const sysInfo = ref({});
export const afkMinutes = ref(5);
let composer = null;
/** The integrations module plugs itself in here so this file does not import it back. */
export function registerComposer(fn) {
    composer = fn;
}
let sysTimer = null;
const startedAt = Date.now();

let loaded = false;
let timer = null;
let lastSent = '';
let lastSentAt = 0;
/** The bubble shows something Neon put there, so it has to be cleared when there is nothing left to say. */
let onScreen = false;
let keepTimer = null;
let nudgeTimer = null;
// VRChat rate-limits chatbox updates (about 5 per 5 seconds, and stricter since 2024), so under about 1.1 s updates may be dropped
// and can earn a "timed out for spam" pause. It is still allowed on purpose: the speed is a setting, 1.2 s by default, 1 s at the lowest.
export const ANIM_MIN_MS = 1000;
export const ANIM_MAX_MS = 5000;
export const chatboxAnimMs = ref(1200);
const MIN_GAP = () => chatboxAnimMs.value;
// a message you send through Neon stays up at least this long before anything else replaces it
export const HOLD_MS = 7000;
let holdUntil = 0;
// the line a held message is showing, resent every couple of seconds so it does not fade while it is held
let heldLine = '';

let animTimer = null;
let frame = 0;

export async function initChatbox() {
    if (loaded) {
        return;
    }
    loaded = true;
    chatboxEnabled.value = await configRepository.getBool('Neon_chatboxEnabled', false);
    chatboxTemplate.value = await configRepository.getString('Neon_chatboxTemplate', chatboxTemplate.value);
    chatboxInterval.value = await configRepository.getInt('Neon_chatboxInterval', 5);
    chatboxNotify.value = await configRepository.getBool('Neon_chatboxNotify', false);
    try {
        const pages = JSON.parse(await configRepository.getString('Neon_chatboxPages', '[]'));
        chatboxPages.value = Array.isArray(pages) && pages.length ? pages.map(String).slice(0, 12) : [chatboxTemplate.value];
    } catch {
        chatboxPages.value = [chatboxTemplate.value];
    }
    try {
        const slots = JSON.parse(await configRepository.getString('Neon_chatboxPageSlots', '[]'));
        chatboxPageSlots.value = chatboxPages.value.map((_, i) => (['top', 'bottom', 'rotate'].includes(slots?.[i]) ? slots[i] : 'rotate'));
    } catch {
        chatboxPageSlots.value = chatboxPages.value.map(() => 'rotate');
    }
    try {
        chatboxPageHidden.value = normalizeHidden(JSON.parse(await configRepository.getString('Aura_chatboxPageHidden', '[]')), chatboxPages.value.length);
    } catch {
        chatboxPageHidden.value = normalizeHidden([], chatboxPages.value.length);
    }
    afkMinutes.value = await configRepository.getInt('Neon_afkMinutes', 5);
    chatboxPad.value = await configRepository.getInt('Aurora_chatboxPad', 0);
    chatboxTypeout.value = await configRepository.getBool('Aurora_chatboxTypeout', false);
    chatboxTypeMs.value = clampMs(await configRepository.getInt('Aurora_chatboxTypeMs', TYPEOUT_DEFAULTS.typeMs), TYPEOUT_DEFAULTS.typeMs);
    chatboxHoldMs.value = clampMs(await configRepository.getInt('Aurora_chatboxHoldMs', TYPEOUT_DEFAULTS.holdMs), TYPEOUT_DEFAULTS.holdMs);
    chatboxEraseMs.value = clampMs(await configRepository.getInt('Aurora_chatboxEraseMs', TYPEOUT_DEFAULTS.eraseMs), TYPEOUT_DEFAULTS.eraseMs);
    chatboxLive.value = await configRepository.getBool('Aurora_chatboxLive', false);
    chatboxNoBg.value = await configRepository.getBool('Aurora_chatboxNoBg', false);
    chatboxTypingIndicator.value = await configRepository.getBool('Aurora_chatboxTyping', true);
    chatboxStatusHidden.value = await configRepository.getBool('Aura_chatboxStatusHidden', false);
    chatboxTwIndicator.value = await configRepository.getBool('Aura_chatboxTwIndicator', false);
    chatboxAnimMs.value = clampAnim(await configRepository.getInt('Aurora_chatboxAnimMs', 1200));
    watch([chatboxEnabled, chatboxInterval, chatboxAnimMs], restart);
    startSysInfo();
    restart();
}

export function clampAnim(v) {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(ANIM_MAX_MS, Math.max(ANIM_MIN_MS, n)) : 1200;
}
export function setChatboxAnimMs(v) {
    chatboxAnimMs.value = clampAnim(v);
    configRepository.setInt('Aurora_chatboxAnimMs', chatboxAnimMs.value);
}

export function setChatboxTypeout(v) {
    chatboxTypeout.value = !!v;
    configRepository.setBool('Aurora_chatboxTypeout', chatboxTypeout.value);
    if (loaded) {
        restart();
    }
}
/** Sets how long the typewriter types, holds and erases (milliseconds). */
export function setTypewriterTimes(kind, v) {
    const target = { type: chatboxTypeMs, hold: chatboxHoldMs, erase: chatboxEraseMs }[kind];
    const key = { type: 'Aurora_chatboxTypeMs', hold: 'Aurora_chatboxHoldMs', erase: 'Aurora_chatboxEraseMs' }[kind];
    if (!target) {
        return;
    }
    target.value = clampMs(v, target.value);
    configRepository.setInt(key, target.value);
    if (loaded) {
        startTypewriter();
    }
}
export function setChatboxPad(v) {
    chatboxPad.value = Math.max(0, Math.min(30, Math.round(Number(v) || 0)));
    configRepository.setInt('Aurora_chatboxPad', chatboxPad.value);
    lastSent = '';
}
export function setChatboxLive(v) {
    chatboxLive.value = !!v;
    configRepository.setBool('Aurora_chatboxLive', chatboxLive.value);
}
export function setChatboxNoBg(v) {
    chatboxNoBg.value = !!v;
    configRepository.setBool('Aurora_chatboxNoBg', chatboxNoBg.value);
    lastSent = '';
}
export function setChatboxTwIndicator(v) {
    if (!v && twActive && chatboxTwIndicator.value) {
        setTyping(false);
    }
    chatboxTwIndicator.value = !!v;
    configRepository.setBool('Aura_chatboxTwIndicator', chatboxTwIndicator.value);
    if (loaded) {
        startTypewriter();
    }
}
export function setChatboxStatusHidden(v) {
    chatboxStatusHidden.value = !!v;
    configRepository.setBool('Aura_chatboxStatusHidden', chatboxStatusHidden.value);
    lastSent = '';
}
export function setChatboxTypingIndicator(v) {
    chatboxTypingIndicator.value = !!v;
    configRepository.setBool('Aurora_chatboxTyping', chatboxTypingIndicator.value);
}

export function setChatboxEnabled(v) {
    chatboxEnabled.value = v;
    configRepository.setBool('Neon_chatboxEnabled', v);
}
export function setChatboxInterval(v) {
    chatboxInterval.value = Math.min(60, Math.max(3, Number(v) || 5));
    configRepository.setInt('Neon_chatboxInterval', chatboxInterval.value);
}
export function setChatboxPages(pages, slots, hidden) {
    chatboxPages.value = pages.map((p) => String(p).slice(0, 300)).slice(0, 12);
    if (!chatboxPages.value.length) {
        chatboxPages.value = [''];
    }
    const old = slots || chatboxPageSlots.value;
    chatboxPageSlots.value = chatboxPages.value.map((_, i) => (['top', 'bottom', 'rotate'].includes(old[i]) ? old[i] : 'rotate'));
    configRepository.setString('Neon_chatboxPageSlots', JSON.stringify(chatboxPageSlots.value));
    chatboxPageHidden.value = normalizeHidden(hidden || chatboxPageHidden.value, chatboxPages.value.length);
    configRepository.setString('Aura_chatboxPageHidden', JSON.stringify(chatboxPageHidden.value));
    configRepository.setString('Neon_chatboxPages', JSON.stringify(chatboxPages.value));
    lastSent = '';
}

/** How many characters of your own text fit once the padding and the no-background marker are counted. */
export function chatboxRoom() {
    return Math.max(40, 144 - Math.max(0, Math.min(30, Number(chatboxPad.value) || 0)) - (chatboxNoBg.value ? NO_BG_SUFFIX.length : 0));
}

/** Sends one line right now. playSound: true also plays VRChat's message sound for it (on top of the general chatbox sound setting). */
export function sendChatboxNow(text, holdMs = HOLD_MS, playSound = false) {
    clearTimeout(liveTimer);
    const line = cut(String(text || ''));
    if (!line) {
        return;
    }
    // VRChat drops chatbox updates that come too close together: wait out the gap instead of losing the message,
    // and block the status lines meanwhile so they cannot take its place
    const wait = MIN_GAP() - (Date.now() - lastSentAt);
    if (wait > 0) {
        holdUntil = Date.now() + wait + (Number(holdMs) > 0 ? Number(holdMs) : HOLD_MS);
        // the message before this one is not kept alive any more, or it would push this one back again and again
        heldLine = '';
        liveTimer = setTimeout(() => sendChatboxNow(line, holdMs, playSound), wait);
        return;
    }
    AppApi.SendOscChatbox(withBackgroundSetting(renderChatbox(line), chatboxNoBg.value), true, chatboxNotify.value || playSound, 9000);
    // keep this message on screen: nothing else (rotation, animation, nudges) may replace it for a while
    holdUntil = Date.now() + (Number(holdMs) > 0 ? Number(holdMs) : HOLD_MS);
    heldLine = line;
    lastSentAt = Date.now();
    lastSent = '';
    onScreen = !!line.trim();
}

/**
 * Live typing: the text in the box goes to VRChat as it is typed. VRChat limits updates, so it goes out at most once per
 * animation-speed gap, and the newest text is always sent last (trailing send), never an old half-word.
 */
export function liveTypeSend(text) {
    clearTimeout(liveTimer);
    const t = String(text ?? '');
    if (!t.trim()) {
        return;
    }
    const send = () => {
        lastSentAt = Date.now();
        holdUntil = Date.now() + HOLD_MS;
        heldLine = t;
        lastSent = '';
        onScreen = true;
        try {
            AppApi.SendOscChatbox(withBackgroundSetting(renderChatbox(t), chatboxNoBg.value), true, false, 9000);
        } catch (e) {
            console.error('live typing failed', e);
        }
    };
    const wait = MIN_GAP() - (Date.now() - lastSentAt);
    if (wait <= 0) {
        send();
    } else {
        liveTimer = setTimeout(send, wait);
    }
}

export function setTyping(on) {
    if (on && !chatboxTypingIndicator.value) {
        return;
    }
    try {
        AppApi.SendOscTyping(!!on, 9000);
    } catch (e) {
        console.error(e);
    }
}

export function setAfkMinutes(v) {
    afkMinutes.value = Math.min(120, Math.max(1, Number(v) || 5));
    configRepository.setInt('Neon_afkMinutes', afkMinutes.value);
}

async function refreshSysInfo() {
    try {
        sysInfo.value = JSON.parse((await AppApi.GetNeonSystemInfo()) || '{}');
    } catch {
        sysInfo.value = {};
    }
}
// the system info call is fairly heavy (window, media, network...), so ask for it often only while the chatbox needs it
const SYS_FAST_MS = 3000;
const SYS_SLOW_MS = 12000;
function startSysInfo() {
    clearTimeout(sysTimer);
    const run = async () => {
        await refreshSysInfo();
        sysTimer = setTimeout(run, chatboxEnabled.value ? SYS_FAST_MS : SYS_SLOW_MS);
    };
    run();
}

export function setChatboxNotify(v) {
    chatboxNotify.value = v;
    configRepository.setBool('Neon_chatboxNotify', v);
}

function formatUptime(ms) {
    const m = Math.floor(ms / 60000);
    return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** Fills the template with live values. Unknown {words} stay as they are. */
export function renderChatbox(template) {
    const loc = useLocationStore().lastLocation;
    const now = new Date();
    const values = {
        time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        date: now.toLocaleDateString(),
        world: loc?.name || 'offline',
        players: String(loc?.playerList?.size ?? 0),
        friends: String(useFriendStore().onlineFriendCount ?? 0),
        uptime: formatUptime(Date.now() - startedAt),
        unmutes: unmuteEnabled.value ? String(unmuteCount.value) : '',
        window: String(sysInfo.value.window || '').slice(0, 40),
        app: sysInfo.value.app || '',
        song: sysInfo.value.song || '',
        artist: sysInfo.value.artist || '',
        music: sysInfo.value.musicPlaying && sysInfo.value.song ? `\u266a ${sysInfo.value.artist ? sysInfo.value.artist + ' - ' : ''}${sysInfo.value.song}` : '',
        cpu: sysInfo.value.cpu != null ? `${sysInfo.value.cpu}%` : '',
        ram: sysInfo.value.ram != null ? `${sysInfo.value.ram}%` : '',
        battery: sysInfo.value.battery != null ? `${sysInfo.value.battery}%${sysInfo.value.charging ? '+' : ''}` : '',
        afk: (sysInfo.value.idleSeconds || 0) >= afkMinutes.value * 60 ? 'AFK' : '',
        sparkle: animFrame('sparkle', frame),
        dots: animFrame('dots', frame),
        cursor: animFrame('cursor', frame),
        spin: animFrame('spin', frame)
    };
    return cut(String(template).replace(/\{(\w+)\}/g, (m, key) => (Object.hasOwn(values, key) ? values[key] : m)));
}

/**
 * Something changed that should show right away (a new song, play or pause): send the current text now,
 * without moving the rotation on, or as soon as VRChat's rate limit allows.
 */
export function chatboxNudge() {
    clearTimeout(nudgeTimer);
    const wait = Math.max(MIN_GAP() - (Date.now() - lastSentAt), holdUntil - Date.now());
    nudgeTimer = setTimeout(() => tick(false), Math.max(0, wait));
}

function stopTypewriter() {
    twTimers.forEach(clearTimeout);
    twTimers = [];
    if (twActive) {
        twActive = false;
        if (chatboxTwIndicator.value) {
            setTyping(false);
        }
    }
}

/** Typewriter preset: the status is typed, held, erased, then the next one is typed. Every other line stays on screen. */
function startTypewriter() {
    stopTypewriter();
    if (!chatboxEnabled.value || !chatboxTypeout.value) {
        return;
    }
    twActive = true;
    twCycle();
}

function twCycle() {
    if (!twActive) {
        return;
    }
    const plan = typewriterPlan({ typeMs: chatboxTypeMs.value, holdMs: chatboxHoldMs.value, eraseMs: chatboxEraseMs.value, gapMs: chatboxAnimMs.value });
    const counter = rotateCounter.value;
    twTimers = plan.steps.map((st) => setTimeout(() => twStep(st, counter), st.at));
    twTimers.push(
        setTimeout(() => {
            rotateCounter.value++;
            twCycle();
        }, plan.total)
    );
}

function twStep(st, counter) {
    let text;
    if (composer) {
        text = composer(counter, st.fraction);
    } else {
        const shown = visibleIndexes(chatboxPageHidden.value, chatboxPages.value.length);
        text = shown.length ? revealText(renderChatbox(chatboxPages.value[shown[counter % shown.length]] || ''), st.fraction) : '';
    }
    chatboxPreview.value = text;
    if (!chatboxEnabled.value || !useGameStore().isGameRunning) {
        return;
    }
    if (st.typing !== undefined && chatboxTwIndicator.value) {
        setTyping(st.typing);
    }
    if (Date.now() < holdUntil || text === lastSent) {
        return;
    }
    lastSent = text;
    lastSentAt = Date.now();
    onScreen = !!text.trim();
    try {
        // an erased status with nothing else on screen is sent as a single space so the old text goes away
        AppApi.SendOscChatbox(withBackgroundSetting(text || ' ', chatboxNoBg.value), true, chatboxNotify.value && st.fraction === 1 && st.typing !== false, 9000);
    } catch (e) {
        console.error('typewriter failed', e);
    }
}

function tick(advance = true) {
    if (twActive || Date.now() < holdUntil) {
        return; // the typewriter drives the chatbox, or a message you sent is still on screen
    }
    // with integrations plugged in, pinned lines stay and the rotating ones take turns
    // a nudge re-sends the item that is showing now, it does not skip ahead
    const counter = advance ? rotateCounter.value : Math.max(0, rotateCounter.value - 1);
    if (composer) {
        chatboxPreview.value = composer(counter);
    } else {
        const shown = visibleIndexes(chatboxPageHidden.value, chatboxPages.value.length);
        chatboxPreview.value = shown.length ? renderChatbox(chatboxPages.value[shown[counter % shown.length]] || '') : '';
    }
    if (chatboxEnabled.value && advance) {
        rotateCounter.value++;
    }
    if (!chatboxEnabled.value || !useGameStore().isGameRunning) {
        return;
    }
    const text = chatboxPreview.value;
    if (!text) {
        // nothing to show any more (the song ended, every line is off): take the old text away instead of keeping it alive
        lastSent = '';
        if (onScreen) {
            onScreen = false;
            lastSentAt = Date.now();
            sendLine(' ', false);
        }
        return;
    }
    if (text === lastSent) {
        return; // do not spam VRChat with identical text
    }
    if (Date.now() - lastSentAt < ANIM_MIN_MS) {
        chatboxNudge(); // something else was sent a moment ago: VRChat would drop this one
        return;
    }
    lastSent = text;
    onScreen = true;
    lastSentAt = Date.now();
    sendLine(text, chatboxNotify.value);
}

function sendLine(text, notify) {
    try {
        AppApi.SendOscChatbox(withBackgroundSetting(text, chatboxNoBg.value), true, notify, 9000);
    } catch (e) {
        console.error('Neon chatbox failed', e);
    }
}

/** Sends the text that is on screen again, without a notification, so it does not fade when nothing changes. */
function keepAlive() {
    if (Date.now() < holdUntil && heldLine && useGameStore().isGameRunning) {
        // a held message (like speech) stays visible for as long as it is held, then the normal pages come back
        if (needsKeepAlive(Date.now(), lastSentAt, heldLine)) {
            lastSentAt = Date.now();
            try {
                AppApi.SendOscChatbox(withBackgroundSetting(renderChatbox(heldLine), chatboxNoBg.value), true, false, 9000);
            } catch (e) {
                console.error('chatbox hold keep-alive failed', e);
            }
        }
        return;
    }
    if (!chatboxEnabled.value || Date.now() < holdUntil || !useGameStore().isGameRunning) {
        return;
    }
    if (!needsKeepAlive(Date.now(), lastSentAt, lastSent)) {
        return;
    }
    lastSentAt = Date.now();
    try {
        AppApi.SendOscChatbox(withBackgroundSetting(lastSent, chatboxNoBg.value), true, false, 9000);
    } catch (e) {
        console.error('chatbox keep-alive failed', e);
    }
}

function restart() {
    clearInterval(timer);
    clearInterval(keepTimer);
    keepTimer = setInterval(keepAlive, 500);
    lastSent = '';
    if (!chatboxEnabled.value && onScreen && Date.now() >= holdUntil && useGameStore().isGameRunning) {
        // switched off: do not leave the last line above your head
        onScreen = false;
        lastSentAt = Date.now();
        sendLine(' ', false);
    }
    timer = setInterval(tick, chatboxInterval.value * 1000);
    clearInterval(animTimer);
    // animated pieces move on every send; VRChat allows about one send per 1.5 s, so that is the fastest it can go
    animTimer = setInterval(() => {
        if (!chatboxEnabled.value || !hasAnimation(chatboxPages.value) || Date.now() < holdUntil) {
            return;
        }
        frame++;
        tick(false);
    }, MIN_GAP());
    startTypewriter();
    tick();
}
