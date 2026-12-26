/**
 * Space drag: grab the air with a controller and pull the whole play space around you, like OpenVR Advanced
 * Settings does, but built into Neon. The work happens in a small helper (SpaceDrag\Neon.SpaceDrag.exe) that
 * runs next to Neon, see Dotnet/AppApi/Common/SpaceDrag.cs. This file keeps the settings, starts and stops
 * the helper and polls its status for the card.
 */
import { ref, watch } from 'vue';

import configRepository from './config';
import { defaultDragSettings, dragState, enabledFromStatus, helperAction, inVrchatVr, sanitizeDragSettings } from './spaceDragCore';
import { useGameStore } from '../stores/game';

const KEY = 'Aurora_spacedrag';

export const dragSettings = ref(defaultDragSettings());
export const dragStatus = ref(null);
export const dragUiState = ref('off');

let loaded = false;
let timer = null;
let applying = false;
let lastLocalChange = 0;
let lastStart = -Infinity;

const inVr = () => inVrchatVr(useGameStore());

const api = (name) => (typeof AppApi !== 'undefined' && typeof AppApi[name] === 'function' ? AppApi[name].bind(AppApi) : null);

const parse = (text) => {
    try {
        return JSON.parse(text || '{}');
    } catch {
        return null;
    }
};

export async function refreshDragStatus() {
    const get = api('GetSpaceDragStatus');
    if (!get) return dragUiState.value;
    dragStatus.value = parse(await get());
    // the switch in the SteamVR dashboard may have flipped it
    const adopt = enabledFromStatus(dragStatus.value, dragSettings.value, Date.now() - lastLocalChange);
    if (adopt !== null) dragSettings.value = sanitizeDragSettings({ ...dragSettings.value, enabled: adopt });
    dragUiState.value = dragState(dragStatus.value, dragSettings.value, inVr());
    return dragUiState.value;
}

/** Starts or stops the helper. It only ever runs while VRChat is running in VR. */
async function syncHelper() {
    const action = helperAction({
        inVr: inVr(),
        enabled: dragSettings.value.enabled,
        running: !!dragStatus.value?.running,
        msSinceStart: Date.now() - lastStart
    });
    if (action === 'start') {
        lastStart = Date.now();
        await api('StartSpaceDrag')?.();
    } else if (action === 'stop') {
        await api('StopSpaceDrag')?.();
    }
}

/** Saves the settings for the helper and starts it if it should be running. */
async function apply() {
    if (applying) return;
    applying = true;
    try {
        const set = api('SetSpaceDragSettings');
        if (set) await set(JSON.stringify(dragSettings.value));
    } finally {
        applying = false;
    }
    await refreshDragStatus();
    await syncHelper();
}

export async function resetDragSpace() {
    await api('ResetSpaceDrag')?.();
}

/** Saves where the play space is now as the base: a reset (and SteamVR resetting the room) goes back to it until you set it again. */
export async function setDragBase() {
    await api('SetSpaceDragBase')?.();
}

/** Forgets the saved base, so a reset goes back to where SteamVR has the play space. */
export async function clearDragBase() {
    await api('ClearSpaceDragBase')?.();
}

export async function openSteamVrBindings() {
    await api('OpenSteamVrBindings')?.();
}

export function updateDragSettings(patch) {
    lastLocalChange = Date.now();
    dragSettings.value = sanitizeDragSettings({ ...dragSettings.value, ...patch });
}

export async function initSpaceDrag() {
    if (loaded) return;
    loaded = true;
    try {
        dragSettings.value = sanitizeDragSettings(JSON.parse(await configRepository.getString(KEY, '{}')));
    } catch {
        dragSettings.value = defaultDragSettings();
    }
    watch(
        dragSettings,
        (v) => {
            configRepository.setString(KEY, JSON.stringify(v));
            apply();
        },
        { deep: true }
    );
    await apply();
    timer = setInterval(async () => {
        await refreshDragStatus();
        await syncHelper();
    }, 3000);
    // VRChat closed or switched to desktop: do not wait for the next round
    watch(inVr, async () => {
        lastStart = -Infinity;
        await refreshDragStatus();
        await syncHelper();
    });
}

export function stopSpaceDrag() {
    clearInterval(timer);
    timer = null;
    loaded = false;
}
