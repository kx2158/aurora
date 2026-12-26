import { ref, watch } from 'vue';

import { pickSttDevice, cleanHallucination, hasNewResult, inferQuestion, removeFillers, holdForText, pollDelay, splitForChatbox, sttPhase } from './auraSpeechCore';
import { chatboxRoom, sendChatboxNow } from './auroraChatbox';
import { useGameStore } from '../stores';
import configRepository from './config';

const api = (name) => (typeof AppApi !== 'undefined' && typeof AppApi[name] === 'function' ? AppApi[name].bind(AppApi) : null);

/** The helper's last report (model, download, listening, last result). */
export const sttStatus = ref(null);
/** Put what you said into the VRChat chatbox. */
export const sttToChatbox = ref(true);
/** The last things you said, newest first. */
export const sttHistory = ref([]);

/** The microphones Windows lists: [{ index, name }]. */
export const sttDevices = ref([]);
/** The chosen microphone by name, empty for the Windows default. */
export const sttDevice = ref('');
/** Evens out quiet speech before it is recognised, so fewer words are missed. */
export const sttBoost = ref(false);
/** How the microphone is read: 'rust' (the capture helper, at the device's own sample rate) or 'builtin' (Windows legacy capture). */
export const sttCapture = ref('rust');
/** 'ultra' (Moondream's retrained v3), 'v3' or 'v2' (English only). */
export const sttModelId = ref('ultra');
/** How easily speech is picked up: 'low', 'normal' or 'high'. */
export const sttSensitivity = ref('normal');
/** How long spoken lines stay up, as a multiplier of the automatic time (0.5 = half as long). */
export const sttHoldScale = ref(1);
/** Plays VRChat's new-message sound for what you say (the chatbox notification flag). Off by default. */
export const sttSound = ref(false);
/** Picks the microphone by where you play: the Steam Streaming Microphone in VR, the Windows default on desktop. */
export const sttAutoMic = ref(true);
/** Tells speech from noise with Silero, a small neural voice detector (falls back to a loudness bar without it). */
export const sttSilero = ref(false);
/** The pause that ends a sentence, in seconds. Shorter is quicker but may cut you off. */
export const sttPause = ref(0.7);
/** Shows VRChat's typing bubble while you speak and while the sentence is being read. */
export const sttTyping = ref(true);
/** Takes sounds like um and uh out of the text. Real words are never removed. */
export const sttFillers = ref(true);
let typingOn = false;

/** The last result that was handled; null until the first report, which can hold a line from before this page loaded. */
let seenId = null;
let timer = null;
let loaded = false;

export async function initSpeech() {
    if (!loaded) {
        loaded = true;
        try {
            sttToChatbox.value = await configRepository.getBool('Aura_sttToChatbox', true);
            sttDevice.value = await configRepository.getString('Aura_sttDevice', '');
            sttBoost.value = await configRepository.getBool('Aura_sttBoost', false);
            sttCapture.value = (await configRepository.getString('Aura_sttCapture', 'rust')) === 'builtin' ? 'builtin' : 'rust';
            sttModelId.value = await configRepository.getString('Aura_sttModel', 'ultra');
            sttSensitivity.value = await configRepository.getString('Aura_sttSensitivity', 'normal');
            sttTyping.value = await configRepository.getBool('Aura_sttTyping', true);
            sttFillers.value = await configRepository.getBool('Aura_sttFillers', true);
            sttPause.value = Math.min(1.5, Math.max(0.1, Number(await configRepository.getString('Aura_sttPause', '0.7')) || 0.7));
            sttSilero.value = await configRepository.getBool('Neon_sttSilero', false);
            sttHoldScale.value = Math.min(3, Math.max(0.3, Number(await configRepository.getString('Aura_sttHoldScale', '1')) || 1));
            sttSound.value = await configRepository.getBool('Neon_sttSound', false);
            sttAutoMic.value = await configRepository.getBool('Neon_sttAutoMic', true);
        } catch {
            // keep the default
        }
    }
    await refreshDevices();
    await applyDevice();
    watchWhereYouPlay();
    await api('SttSetBoost')?.(sttBoost.value);
    await api('SttSetCapture')?.(sttCapture.value);
    await api('SttSetPause')?.(sttPause.value);
    await api('SttSetModel')?.(sttModelId.value);
    await api('SttSetSensitivity')?.(sttSensitivity.value);
    await api('SttSetSilero')?.(sttSilero.value);
    await refreshStt();
}

export async function refreshDevices() {
    try {
        sttDevices.value = JSON.parse((await api('SttDevices')?.()) || '[]');
    } catch {
        sttDevices.value = [];
    }
    await applyDevice();
}

/** The microphone in use right now (your pick, unless auto picks by VR / desktop). */
export const sttActiveDevice = ref('');
let lastSent = null;
let watching = false;

function inVr() {
    const g = useGameStore();
    return !!g.isGameRunning && !g.isGameNoVR;
}

async function applyDevice() {
    const name = pickSttDevice({ auto: sttAutoMic.value, vr: inVr(), devices: sttDevices.value, chosen: sttDevice.value });
    sttActiveDevice.value = name;
    if (name === lastSent) return;
    lastSent = name;
    await api('SttSetDevice')?.(name);
}

function watchWhereYouPlay() {
    if (watching) return;
    watching = true;
    const g = useGameStore();
    // the headset's microphone often only shows up in Windows once SteamVR runs, so read the list again
    watch(() => [g.isGameRunning, g.isGameNoVR], () => refreshDevices());
}

export async function setSttDevice(name) {
    sttDevice.value = name || '';
    configRepository.setString('Aura_sttDevice', sttDevice.value);
    await applyDevice();
}

export async function setSttAutoMic(on) {
    sttAutoMic.value = !!on;
    configRepository.setBool('Neon_sttAutoMic', sttAutoMic.value);
    await applyDevice();
}

export async function setSttPause(v) {
    sttPause.value = Math.min(1.5, Math.max(0.1, Number(v) || 0.7));
    configRepository.setString('Aura_sttPause', String(sttPause.value));
    await api('SttSetPause')?.(sttPause.value);
}

export function setSttSound(on) {
    sttSound.value = !!on;
    configRepository.setBool('Neon_sttSound', sttSound.value);
}

export function setSttHoldScale(v) {
    sttHoldScale.value = Math.min(3, Math.max(0.3, Number(v) || 1));
    configRepository.setString('Aura_sttHoldScale', String(sttHoldScale.value));
}

export async function setSttModel(id) {
    sttModelId.value = id === 'v2' ? 'v2' : id === 'v3' ? 'v3' : 'ultra';
    configRepository.setString('Aura_sttModel', sttModelId.value);
    await api('SttSetModel')?.(sttModelId.value);
    await refreshStt();
}

export async function setSttSilero(on) {
    sttSilero.value = !!on;
    configRepository.setBool('Neon_sttSilero', sttSilero.value);
    await api('SttSetSilero')?.(sttSilero.value);
}

export async function setSttSensitivity(level) {
    sttSensitivity.value = ['low', 'normal'].includes(level) ? level : 'high';
    configRepository.setString('Aura_sttSensitivity', sttSensitivity.value);
    await api('SttSetSensitivity')?.(sttSensitivity.value);
}

export async function setSttBoost(v) {
    sttBoost.value = !!v;
    configRepository.setBool('Aura_sttBoost', sttBoost.value);
    await api('SttSetBoost')?.(sttBoost.value);
}

export async function setSttCapture(mode) {
    sttCapture.value = mode === 'builtin' ? 'builtin' : 'rust';
    configRepository.setString('Aura_sttCapture', sttCapture.value);
    await api('SttSetCapture')?.(sttCapture.value);
}

export function setSttToChatbox(v) {
    sttToChatbox.value = !!v;
    configRepository.setBool('Aura_sttToChatbox', sttToChatbox.value);
}

export const sttPhaseNow = () => sttPhase(sttStatus.value);

function syncTyping(status) {
    const want = sttTyping.value && !!(status?.speaking || status?.decoding > 0);
    if (want === typingOn) {
        return;
    }
    typingOn = want;
    try {
        AppApi.SendOscTyping(want, 9000);
    } catch {
        // OSC not ready
    }
}

export function openSttRecordings() {
    api('SttOpenRecordings')?.();
}

export function setSttFillers(v) {
    sttFillers.value = !!v;
    configRepository.setBool('Aura_sttFillers', sttFillers.value);
}

export function setSttTyping(v) {
    sttTyping.value = !!v;
    configRepository.setBool('Aura_sttTyping', sttTyping.value);
    if (!sttTyping.value) {
        syncTyping(null);
    }
}

export async function refreshStt() {
    const fn = api('SttStatus');
    if (!fn) {
        sttStatus.value = null;
        return;
    }
    try {
        const status = JSON.parse(await fn());
        sttStatus.value = status;
        syncTyping(status);
        if (seenId === null) {
            seenId = Number(status.resultId) || 0;
        } else if (hasNewResult(seenId, status)) {
            seenId = status.resultId;
            handleResult(status);
        }
    } catch {
        // the helper is not ready
    }
    schedule();
}

let queue = [];
let pumpTimer = null;

function handleResult(status) {
    const cleaned = cleanHallucination(status.text);
    const text = inferQuestion(sttFillers.value ? removeFillers(cleaned) : cleaned);
    if (!text) return;
    sttHistory.value = [{ text, ms: status.ms, at: Date.now() }, ...sttHistory.value].slice(0, 8);
    if (sttToChatbox.value) {
        // long text goes out as 1/3, 2/3, 3/3, each held for as long as it needs to be read
        queue.push(...splitForChatbox(text, chatboxRoom()));
        if (!pumpTimer) pump();
    }
}

function pump() {
    const line = queue.shift();
    if (!line) {
        pumpTimer = null;
        return;
    }
    // when more lines are waiting (you keep talking), each one goes by faster so the box does not fall behind
    const hold = Math.round(holdForText(line, sttHoldScale.value) * (queue.length > 0 ? 0.6 : 1));
    try {
        sendChatboxNow(line, hold, sttSound.value);
    } catch (e) {
        console.error('speech to chatbox failed', e);
    }
    pumpTimer = setTimeout(pump, hold);
}

function schedule() {
    clearTimeout(timer);
    const delay = pollDelay(sttPhaseNow());
    if (delay > 0) {
        timer = setTimeout(refreshStt, delay);
    }
}

export async function downloadSttModel() {
    await api('SttDownloadModel')?.();
    await refreshStt();
}

async function startStt() {
    await api('SttStart')?.();
    await refreshStt();
}

async function stopStt(transcribe = true) {
    await api('SttStop')?.(transcribe);
    await refreshStt();
}

/** The button: start listening, or stop and use what was said so far. */
export async function toggleStt() {
    await refreshStt();
    const phase = sttPhaseNow();
    if (phase === 'listening') {
        await stopStt(true);
    } else if (phase === 'idle') {
        await startStt();
    }
}
