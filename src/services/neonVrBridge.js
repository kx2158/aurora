/**
 * Carries the SteamVR dashboard and the desktop overlay buttons to the app, and the app's state back to them.
 * VR:      dashboard click -> AppApiVr.NeonCommand -> window.$bridge.neonCommand(command)
 * Desktop: overlay click   -> DeskApi.Command      -> window.$bridge.deskCommand(command, value)
 */
import { ref, watch } from 'vue';

import { accent } from './neonAccent';
import { sysInfo } from './neonChatbox';
import {
    audioApps,
    mm,
    nextMusicSource,
    nudgeMusicVolume,
    refreshAudioLists,
    setMm,
    toggleMicMute,
    toggleMusicMic,
    toggleMusicMute,
    VOICE_EFFECTS
} from './neonMusicMic';
import { addTimer, alarms, removeAlarm, stopRinging } from './neonAlarms';
import configRepository from './config';
import { chatboxEnabled, chatboxPreview, chatboxStatusHidden, sendChatboxNow, setChatboxEnabled, setChatboxStatusHidden } from './neonChatbox';
import { setEnabled, state } from './neonIntegrations';
import { herePeople, instanceWatch, openProfile, toggleWatched, watchAlert } from './neonWatch';
import { backToNormal, height, initHeight, normalHeight, setHeight, setNormalHeight, stepHeight } from './neonHeight';
import { dragSettings, dragUiState, initSpaceDrag, resetDragSpace, setDragBase, updateDragSettings } from './neonSpaceDrag';
import { initSpeech, sttPhaseNow, toggleStt, sttStatus } from './neonSpeech';
import { hudLayout, loadVrStyle, vrTrackers, wristMine, wristStyle } from './neonVrStyle';
import { feedCover } from './neonCover';
import { look, lookColors } from './neonLook';
import { requestersHere, pendingRequestPanel, pendingRequestAlert, ensurePendingRequestSetting, setPendingRequestAlert, setPendingRequestPanel, loadPendingRequestPanel } from './pendingRequests';
import { useLocationStore } from '../stores/location';
import { useNotificationStore } from '../stores/notification';
import { useVrStore } from '../stores/vr';

/** The instance you are in, for the overlays: name, people and the latest flagged join. */
function hereState() {
    let place = '';
    try {
        const loc = useLocationStore().lastLocation;
        place = loc.name || '';
    } catch {
        // not in VRChat
    }
    const people = herePeople();
    const alert = watchAlert.value && Date.now() - watchAlert.value.at < 120000 ? watchAlert.value : null;
    return { place, people, alert };
}

let vrSounds = true;
let deskTimer = null;
let deskHotkey = '';
const MM_KEYS = ['micVol', 'musicVol', 'micNoise', 'micBass', 'musicBass', 'voiceAmount', 'voicePitch'];
let started = false;

/** Everything the desktop overlay shows. */
function pushDesk() {
    clearTimeout(deskTimer);
    deskTimer = setTimeout(() => {
        const root = document.documentElement;
        const m = mm.value;
        try {
            AppApi.DeskOverlayState(
                JSON.stringify({
                    theme: root.getAttribute('data-theme') || 'xraydark',
                    dark: root.classList.contains('dark'),
                    axh: root.style.getPropertyValue('--axh'),
                    axk: root.style.getPropertyValue('--axk'),
                    accent: accent.value,
                    hotkey: deskHotkey,
                    here: hereState(),
                    height: { m: height.value, normal: normalHeight.value },
                    chatbox: { enabled: chatboxEnabled.value, preview: String(chatboxPreview.value || '').slice(0, 144) },
                    alarms: alarms.value.map((a) => ({
                        id: a.id,
                        time: a.time,
                        label: a.label,
                        daily: a.daily,
                        enabled: a.enabled
                    })),
                    mm: {
                        running: m.running,
                        micMuted: m.micMuted,
                        app: m.app,
                        apps: audioApps.value.slice(0, 20),
                        micVol: m.micVol,
                        musicVol: m.musicVol,
                        micNoise: m.micNoise,
                        micBass: m.micBass,
                        musicBass: m.musicBass,
                        voiceFx: m.voiceFx || 'none',
                        voiceAmount: m.voiceAmount ?? 0.5,
                        voicePitch: m.voicePitch || 0,
                        micPeak: m.micPeak || 0,
                        outPeak: m.outPeak || 0,
                        error: m.error || ''
                    }
                })
            );
        } catch {
            // only the Windows app has the desktop overlay
        }
    }, 60);
}

/** Closes VRChat straight away (ends the game process). Used by the overlays' quit buttons. */
function quitVrchat() {
    try {
        AppApi.QuitGame();
    } catch {
        // only the Windows app can close the game
    }
}

/** A button or slider in the desktop overlay. */
export function deskCommand(command, value) {
    const cmd = String(command);
    const v = value === undefined || value === null ? '' : String(value);
    switch (cmd) {
        case 'timer': {
            const minutes = Math.round(Number(v));
            if (minutes >= 1 && minutes <= 24 * 60) {
                addTimer(minutes);
            }
            break;
        }
        case 'alarmRemove':
            removeAlarm(Number(v));
            break;
        case 'alarmToggle': {
            const a = alarms.value.find((x) => x.id === Number(v));
            if (a) {
                a.enabled = !a.enabled;
            }
            break;
        }
        case 'stopAlarm':
            stopRinging();
            break;
        case 'chatboxToggle':
            setChatboxEnabled(!chatboxEnabled.value);
            break;
        case 'chatboxSend':
            if (v.trim()) {
                sendChatboxNow(v.slice(0, 144));
            }
            break;
        case 'brb':
            sendChatboxNow('Be right back');
            break;
        case 'clear':
            sendChatboxNow(' ');
            break;
        case 'mmToggle':
            toggleMusicMic();
            break;
        case 'mmMute':
            toggleMicMute();
            break;
        case 'mmMusic':
            toggleMusicMute();
            break;
        case 'mmSet': {
            try {
                const { key, value: num } = JSON.parse(v);
                if (MM_KEYS.includes(key) && Number.isFinite(Number(num))) {
                    setMm(key, Number(num));
                }
            } catch {
                // ignore a broken message
            }
            break;
        }
        case 'mmFx':
            if (VOICE_EFFECTS.includes(v)) {
                setMm('voiceFx', v);
            }
            break;
        case 'mmApp':
            setMm('app', v);
            break;
        case 'mmRefresh':
            refreshAudioLists();
            break;
        case 'quitGame':
            quitVrchat();
            break;
        case 'profile':
            openProfile(v);
            break;
        case 'watchToggle': {
            const p = herePeople().find((x) => x.id === v);
            toggleWatched(v, p?.name);
            break;
        }
        case 'dismissAlert':
            watchAlert.value = null;
            break;
        case 'height':
            setHeight(Number(v));
            break;
        case 'heightStep':
            stepHeight(Number(v) || 1);
            break;
        case 'heightNormal':
            backToNormal();
            break;
        case 'heightSetNormal':
            setNormalHeight();
            break;
        case 'open':
            try {
                AppApi.FocusWindow();
            } catch {
                // ignore
            }
            break;
        default:
            break;
    }
    pushState();
}

function requestersNow() {
    try {
        return requestersHere(herePeople(), useNotificationStore().notificationTable.data);
    } catch {
        return [];
    }
}

function pushState() {
    pushDesk();
    const next = alarms.value.filter((a) => a.enabled).map((a) => a.time).sort()[0] || '';
    try {
        AppApi.ExecuteVrOverlayFunction(
            'neonState',
            JSON.stringify({
                chatbox: chatboxEnabled.value,
                sounds: vrSounds,
                afk: !!state.afk?.enabled,
                music: !!state.medialink?.enabled,
                preview: String(chatboxPreview.value || '').slice(0, 144),
                nextAlarm: next,
                accent: accent.value,
                song: sysInfo.value.song || '',
                artist: sysInfo.value.artist || '',
                playing: !!sysInfo.value.musicPlaying,
                repeat: sysInfo.value.repeat || 'none',
                mm: mm.value.running,
                mmApp: mm.value.app,
                mmMuted: mm.value.micMuted,
                mmMusicMuted: mm.value.musicMuted,
                mmVol: Math.round(mm.value.musicVol * 100),
                watchAlert: hereState().alert,
                height: height.value,
                drag: !!dragSettings.value.enabled,
                dragHand: dragSettings.value.hand,
                dragState: dragUiState.value,
                statusHidden: chatboxStatusHidden.value,
                stt: sttPhaseNow(),
                requestsOn: pendingRequestPanel.value && pendingRequestAlert.value,
                wristStyle: wristStyle.value,
                hudLayout: hudLayout.value,
                trackersOn: vrTrackers.value,
                mine: { ...wristMine },
                look: { colors: lookColors(), dark: document.documentElement.classList.contains('dark') },
                watcherOn: !!pendingRequestAlert.value,
                requestCount: pendingRequestAlert.value ? requestersNow().length : 0,
                requests: pendingRequestPanel.value && pendingRequestAlert.value ? requestersNow() : []
            })
        );
    } catch {
        // VR is not running
    }
}

/** What the headset last told us about its batteries: OpenVR rows, see vr/wrist/trackers.js. */
export const vrDevices = ref([]);
let vrDevicesAt = 0;

export function neonCommand(command) {
    if (typeof command === 'string' && command.startsWith('devices:')) {
        try {
            const rows = JSON.parse(command.slice(8));
            if (Array.isArray(rows)) {
                vrDevices.value = rows;
                vrDevicesAt = Date.now();
            }
        } catch {
            // ignore a broken message
        }
        return;
    }
    // the dashboard height slider sends "height:<meters>"
    if (typeof command === 'string' && command.startsWith('height:')) {
        setHeight(Number(command.slice(7)));
        return;
    }
    switch (String(command)) {
        case 'stt':
            toggleStt();
            break;
        case 'requests': {
            // the panel only shows anything while the request watcher runs, so switching it on starts that too
            const on = !(pendingRequestPanel.value && pendingRequestAlert.value);
            if (on) setPendingRequestAlert(true);
            setPendingRequestPanel(on);
            break;
        }
        case 'chatboxStatus':
            setChatboxStatusHidden(!chatboxStatusHidden.value);
            break;
        case 'chatbox':
            setChatboxEnabled(!chatboxEnabled.value);
            break;
        case 'timer5':
            addTimer(5);
            break;
        case 'timer15':
            addTimer(15);
            break;
        case 'timer30':
            addTimer(30);
            break;
        case 'timer60':
            addTimer(60);
            break;
        case 'stopAlarm':
            stopRinging();
            break;
        case 'sounds':
            vrSounds = !vrSounds;
            configRepository.setBool('Neon_vrSounds', vrSounds);
            break;
        case 'afk':
            setEnabled('afk', !state.afk?.enabled);
            break;
        case 'music':
            setEnabled('medialink', !state.medialink?.enabled);
            break;
        case 'mPrev':
        case 'mPlay':
        case 'mNext':
        case 'mRepeat':
            try {
                AppApi.NeonMediaControl(String(command));
            } catch (e) {
                console.error(e);
            }
            break;
        case 'mmToggle':
            toggleMusicMic();
            break;
        case 'mmMute':
            toggleMicMute();
            break;
        case 'mmMusic':
            toggleMusicMute();
            break;
        case 'mmSource':
            nextMusicSource();
            break;
        case 'mmUp':
            nudgeMusicVolume(0.1);
            break;
        case 'mmDown':
            nudgeMusicVolume(-0.1);
            break;
        case 'brb':
            sendChatboxNow('Be right back');
            break;
        case 'clear':
            sendChatboxNow(' ');
            break;
        case 'quitGame':
            quitVrchat();
            break;
        case 'heightUp':
            stepHeight(1);
            break;
        case 'heightDown':
            stepHeight(-1);
            break;
        case 'heightNormal':
            backToNormal();
            break;
        case 'dragToggle':
            updateDragSettings({ enabled: !dragSettings.value.enabled });
            break;
        case 'dragHandLeft':
        case 'dragHandRight': {
            // a hand toggles on or off, and at least one stays on: both on means either hand can drag
            const side = String(command) === 'dragHandLeft' ? 'left' : 'right';
            const other = side === 'left' ? 'right' : 'left';
            const hand = dragSettings.value.hand;
            const used = hand === 'both' || hand === side;
            let next = side;
            if (used && hand === 'both') {
                next = other;
            } else if (!used) {
                next = 'both';
            }
            updateDragSettings({ hand: next });
            break;
        }
        case 'dragReset':
            resetDragSpace();
            break;
        case 'dragBase':
            setDragBase();
            break;
        default:
            break;
    }
    pushState();
}

export async function initVrBridge() {
    if (started) {
        return;
    }
    started = true;
    vrSounds = await configRepository.getBool('Neon_vrSounds', true);
    initHeight();
    // the space drag helper starts with Neon, so the dashboard buttons work without opening the Tools page
    initSpaceDrag();
    initSpeech();
    watch(sttStatus, pushState);
    loadPendingRequestPanel().then(pushState);
    loadVrStyle().then(pushState);
    watch([wristStyle, hudLayout, vrTrackers], pushState);
    watch([wristMine, look], pushState, { deep: true });
    watch([pendingRequestPanel, pendingRequestAlert], pushState);
    ensurePendingRequestSetting().then(pushState);
    watch([dragSettings, dragUiState], pushState, { deep: true });
    watch([accent, mm, chatboxEnabled, chatboxStatusHidden, chatboxPreview, alarms, audioApps, instanceWatch, watchAlert, height, normalHeight], pushState, { deep: true });
    // people coming and going
    watch(() => useLocationStore().lastLocation.playerList.size, pushDesk);
    // the overlay follows the theme too
    new MutationObserver(pushState).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'data-theme', 'style']
    });
    initDeskHotkey();
    setInterval(() => {
        pushState();
        // the headset repeats its batteries every 15 seconds; when it went quiet they are out of date
        if (vrDevices.value.length && Date.now() - vrDevicesAt > 45000) vrDevices.value = [];
    }, 5000);
    // VRChat's own mic state (over OSC), pushed as soon as it changes
    let lastMic = '';
    // the headset page started (again): it knows nothing yet, not even a mic state that has not changed since
    feedCover(() => useVrStore().overlayStarts);
    watch(
        () => useVrStore().overlayStarts,
        () => {
            lastMic = '';
            pushState();
        }
    );
    setInterval(() => {
        if (typeof AppApi === 'undefined' || !AppApi.GetVrchatMic) return;
        Promise.resolve(AppApi.GetVrchatMic())
            .then((v) => {
                const [m, vo] = String(v).split(',').map(Number);
                const state = Number.isFinite(m) ? m : -1;
                const voice = Math.round((Number.isFinite(vo) ? vo : 0) / 100) * 100;
                // your voice level in Neon's own mix (before its mute), so "talking" works with the cable mic too
                const speak = !!mm.value.running && mm.value.micPeak > 0.04;
                const key = [state, voice, speak, mm.value.running, mm.value.micMuted].join(',');
                if (key === lastMic) return;
                lastMic = key;
                AppApi.ExecuteVrOverlayFunction(
                    'neonMic',
                    JSON.stringify({ vrcMute: state, vrcVoice: voice, mmSpeak: speak, mm: !!mm.value.running, mmMuted: !!mm.value.micMuted })
                );
            })
            .catch(() => {});
    }, 400);
    pushState();
}

/** Opens or closes the desktop overlay, like the hotkey. */
export function toggleDeskOverlay() {
    try {
        AppApi.ToggleDeskOverlay();
    } catch {
        // not available here
    }
}
/** The desktop overlay hotkey, saved as text like "Ctrl+Shift+A". */
export const DEFAULT_DESK_HOTKEY = 'Ctrl+Shift+A';
export async function getDeskHotkey() {
    return configRepository.getString('Aurora_deskHotkey', DEFAULT_DESK_HOTKEY);
}
export async function setDeskHotkey(combo) {
    let ok = false;
    try {
        ok = await AppApi.SetDeskOverlayHotkey(combo || '');
    } catch {
        ok = false;
    }
    if (ok) {
        await configRepository.setString('Aurora_deskHotkey', combo || '');
        deskHotkey = combo || '';
        pushDesk();
    }
    return ok;
}
async function initDeskHotkey() {
    try {
        deskHotkey = await getDeskHotkey();
        await AppApi.SetDeskOverlayHotkey(deskHotkey);
    } catch {
        // Electron or an older Windows build: no overlay
    }
}
