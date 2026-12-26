/**
 * Music to mic: shares the sound of one app (Spotify, Apple Music, a browser...) with the people in VRChat
 * by mixing it with your microphone into a virtual cable. The heavy lifting is in the Windows app.
 */
import { ref } from 'vue';

import configRepository from './config';

export const mm = ref({
    running: false,
    app: '',
    mic: '',
    out: '',
    musicVol: 0.8,
    micVol: 1,
    musicBass: 0,
    micBass: 0,
    // noise suppression on your microphone, 0 = off, 1 = strongest
    micNoise: 0,
    // voice effects: none, robot, radio, echo, reverb, ghost; amount 0-1; pitch in semitones
    voiceFx: 'none',
    voiceAmount: 0.5,
    voicePitch: 0,
    micMuted: false,
    // the music is silenced in the mix; the microphone and the output keep running
    musicMuted: false,
    autoStart: true,
    latency: 30,
    error: '',
    micPeak: 0,
    musicPeak: 0,
    outPeak: 0,
    info: ''
});
export const audioApps = ref([]);
export const audioDevices = ref({ render: [], capture: [] });
let loaded = false;

export async function initMusicMic() {
    if (loaded) {
        return;
    }
    loaded = true;
    try {
        const saved = JSON.parse(await configRepository.getString('Neon_musicMic', '{}'));
        Object.assign(mm.value, saved, { running: false, error: '' });
    } catch {
        // keep defaults
    }
    try {
        // the window reloaded while the mix kept running in the Windows app
        if (JSON.parse(await AppApi.NeonMusicMicStatus()).running) {
            wanted = true;
            mm.value.running = true;
        }
    } catch {
        // not available on this platform
    }
    refreshAudioLists();
}

function save() {
    const { app, mic, out, musicVol, micVol, musicBass, micBass, micNoise, voiceFx, voiceAmount, voicePitch, latency, autoStart } = mm.value;
    configRepository.setString(
        'Neon_musicMic',
        JSON.stringify({ app, mic, out, musicVol, micVol, musicBass, micBass, micNoise, voiceFx, voiceAmount, voicePitch, latency, autoStart })
    );
}

export async function refreshAudioLists() {
    try {
        audioDevices.value = JSON.parse((await AppApi.GetNeonAudioDevices()) || '{}');
        audioApps.value = JSON.parse((await AppApi.GetNeonAudioApps()) || '[]');
    } catch {
        // not available on this platform
    }
}

function sendVolumes() {
    AppApi.NeonMusicMicVolume(mm.value.musicMuted ? 0 : mm.value.musicVol, mm.value.micMuted ? 0 : mm.value.micVol);
}

function sendBass() {
    AppApi.NeonMusicMicBass(mm.value.musicBass, mm.value.micBass);
}

function sendNoise() {
    AppApi.NeonMusicMicNoise(mm.value.micNoise);
}

function sendFx() {
    try {
        AppApi.NeonMusicMicFx(mm.value.voiceFx, mm.value.voiceAmount, mm.value.voicePitch);
    } catch {
        // older Windows app without voice effects
    }
}

/** The built-in voice effects, with a short name for the buttons. */
export const VOICE_EFFECTS = ['none', 'ghost', 'reverb', 'echo', 'robot', 'radio'];

/** Mutes your microphone in the mix, the music keeps playing. */
export function toggleMicMute() {
    mm.value.micMuted = !mm.value.micMuted;
    if (mm.value.running) {
        sendVolumes();
    }
}

/** Silences only the music in the mix. Your microphone and the output keep running. Starts the mix first if it is off. */
export function toggleMusicMute() {
    if (!mm.value.running) {
        mm.value.musicMuted = false;
        return startMusicMic();
    }
    mm.value.musicMuted = !mm.value.musicMuted;
    sendVolumes();
}

export function setMm(key, value) {
    mm.value[key] = value;
    save();
    if (mm.value.running && key === 'micNoise') {
        sendNoise();
    } else if (mm.value.running && (key === 'voiceFx' || key === 'voiceAmount' || key === 'voicePitch')) {
        sendFx();
    } else if (mm.value.running && (key === 'musicBass' || key === 'micBass')) {
        sendBass();
    } else if (mm.value.running && (key === 'musicVol' || key === 'micVol')) {
        sendVolumes();
    } else if (wanted && (key === 'app' || key === 'mic' || key === 'out' || key === 'latency')) {
        // changing what is shared restarts the mix, an empty app means microphone only
        startMusicMic();
    }
}

/** What was asked for last: on or off. Starting takes a moment, so quick presses are worked off one after another. */
let wanted = false;
let dirty = false;
let working = null;

export function startMusicMic() {
    wanted = true;
    return catchUp();
}

function catchUp() {
    dirty = true;
    working ??= (async () => {
        await null; // so `working` is set before anything below can fail
        try {
            while (dirty) {
                dirty = false;
                if (wanted) {
                    await startMix();
                } else {
                    await AppApi.NeonMusicMicStop();
                    mm.value.running = false;
                }
            }
        } catch (e) {
            wanted = false;
            mm.value.running = false;
            mm.value.error = String(e?.message || e);
        } finally {
            working = null;
        }
    })();
    return working;
}

/** The input side of VB-Cable, if it is installed: that is where the mix has to go to reach VRChat. */
export function findCable(devices) {
    return (devices || []).find((d) => /^cable.*\binput\b/i.test(d?.name || ''))?.id || '';
}

async function startMix() {
    mm.value.error = '';
    if (!mm.value.out) {
        await refreshAudioLists();
        const cable = findCable(audioDevices.value.render);
        if (cable) {
            mm.value.out = cable;
            save();
        }
    }
    const m = mm.value;
    const ok = await AppApi.NeonMusicMicStart(
        JSON.stringify({
            app: m.app,
            mic: m.mic,
            out: m.out,
            musicVol: m.musicMuted ? 0 : m.musicVol,
            micVol: m.micMuted ? 0 : m.micVol,
            musicBass: m.musicBass,
            micBass: m.micBass,
            micNoise: m.micNoise,
            voiceFx: m.voiceFx,
            voiceAmount: m.voiceAmount,
            voicePitch: m.voicePitch,
            latency: m.latency
        })
    );
    mm.value.running = !!ok;
    if (!ok) {
        wanted = false;
        try {
            mm.value.error = JSON.parse(await AppApi.NeonMusicMicStatus()).error || 'Could not start.';
        } catch {
            mm.value.error = 'Could not start.';
        }
    }
}

export function stopMusicMic() {
    wanted = false;
    mm.value.running = false;
    return catchUp();
}

export function toggleMusicMic() {
    return wanted ? stopMusicMic() : startMusicMic();
}

/** For the VR button: switch to the next app that is making sound. */
export async function nextMusicSource() {
    await refreshAudioLists();
    const apps = audioApps.value;
    if (!apps.length) {
        return;
    }
    const i = apps.indexOf(mm.value.app);
    // restarts the mix by itself when it is running
    setMm('app', apps[(i + 1) % apps.length]);
}

export function nudgeMusicVolume(delta) {
    setMm('musicVol', Math.min(10, Math.max(0, Math.round((mm.value.musicVol + delta) * 100) / 100)));
}

// while the mix runs, show what is actually coming in so problems are easy to find
setInterval(async () => {
    if (!mm.value.running) {
        return;
    }
    try {
        const st = JSON.parse(await AppApi.NeonMusicMicStatus());
        mm.value.micPeak = st.micPeak || 0;
        mm.value.musicPeak = st.musicPeak || 0;
        mm.value.outPeak = st.outPeak || 0;
        mm.value.info = st.info || '';
    } catch {
        // ignore
    }
}, 400);

/** Starts the mic mix when VRChat opens (if "auto start" is on) and stops it when VRChat closes. */
export function watchGameForMic(isRunning) {
    // with nothing picked yet there is nothing to mix, and trying would only show an error
    const autoStart = () => {
        if (isRunning() && mm.value.autoStart && !wanted && (mm.value.app || mm.value.mic)) startMusicMic();
    };
    let was = isRunning();
    setInterval(() => {
        const now = isRunning();
        if (now === was) return;
        was = now;
        if (now) {
            // give VRChat a few seconds to open its audio devices first
            setTimeout(autoStart, 6000);
        } else if (mm.value.autoStart && wanted) {
            stopMusicMic();
        }
    }, 2000);
    // VRChat was already running when Neon opened
    if (was) {
        setTimeout(autoStart, 8000);
    }
}
