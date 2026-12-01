import { ref } from 'vue';

import { hasNewResult, pollDelay, sttPhase, toChatboxText } from './auraSpeechCore';
import { sendChatboxNow } from './auroraChatbox';
import configRepository from './config';

const api = (name) => (typeof AppApi !== 'undefined' && typeof AppApi[name] === 'function' ? AppApi[name].bind(AppApi) : null);

/** The helper's last report (model, download, listening, last result). */
export const sttStatus = ref(null);
/** Put what you said into the VRChat chatbox. */
export const sttToChatbox = ref(true);
/** The last things you said, newest first. */
export const sttHistory = ref([]);

let seenId = 0;
let timer = null;
let loaded = false;

export async function initSpeech() {
    if (!loaded) {
        loaded = true;
        try {
            sttToChatbox.value = await configRepository.getBool('Aura_sttToChatbox', true);
        } catch {
            // keep the default
        }
    }
    await refreshStt();
}

export function setSttToChatbox(v) {
    sttToChatbox.value = !!v;
    configRepository.setBool('Aura_sttToChatbox', sttToChatbox.value);
}

export const sttPhaseNow = () => sttPhase(sttStatus.value);

export async function refreshStt() {
    const fn = api('SttStatus');
    if (!fn) {
        sttStatus.value = null;
        return;
    }
    try {
        const status = JSON.parse(await fn());
        sttStatus.value = status;
        if (hasNewResult(seenId, status)) {
            seenId = status.resultId;
            handleResult(status);
        } else if (Number.isFinite(status.resultId) && seenId === 0) {
            // the helper may have an old result from before this page loaded: do not send it
            seenId = status.resultId;
        }
    } catch {
        // the helper is not ready
    }
    schedule();
}

function handleResult(status) {
    const text = toChatboxText(status.text);
    if (!text) return;
    sttHistory.value = [{ text, ms: status.ms, at: Date.now() }, ...sttHistory.value].slice(0, 8);
    if (sttToChatbox.value) {
        try {
            sendChatboxNow(text);
        } catch (e) {
            console.error('speech to chatbox failed', e);
        }
    }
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

export async function startStt() {
    await api('SttStart')?.();
    await refreshStt();
}

export async function stopStt(transcribe = true) {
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
