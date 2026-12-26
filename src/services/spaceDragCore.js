/**
 * Pure logic for the space drag card: settings limits and the status-to-badge decision.
 * Mirrors DragSettings.Clamped() in SpaceDrag/Settings.cs, so what the card shows is what the helper uses.
 */
export const DRAG_LIMITS = { multiplier: [0.25, 6] };
export const HANDS = ['left', 'right', 'both'];

export const defaultDragSettings = () => ({
    // off until you turn it on: it moves the whole play space, which surprises people who did not expect it
    enabled: false,
    hand: 'left',
    multiplier: 1,
    allowVertical: true,
    comfort: false,
    keepBase: true,
    // a drag starts only after a double press of the grab button (off unless you turn it on)
    doubleGrab: false
});

const num = (v, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
};

export function sanitizeDragSettings(input) {
    const d = defaultDragSettings();
    const s = input && typeof input === 'object' ? input : {};
    const [lo, hi] = DRAG_LIMITS.multiplier;
    return {
        enabled: s.enabled === undefined ? d.enabled : s.enabled === true,
        hand: HANDS.includes(s.hand) ? s.hand : d.hand,
        multiplier: Math.min(hi, Math.max(lo, num(s.multiplier, d.multiplier))),
        allowVertical: s.allowVertical === undefined ? d.allowVertical : s.allowVertical === true,
        comfort: s.comfort === true,
        keepBase: s.keepBase === undefined ? d.keepBase : s.keepBase === true,
        doubleGrab: s.doubleGrab === true
    };
}

/**
 * Turns the AppApi status into one state for the card.
 * 'missing' (build has no helper), 'off', 'waiting' (on, but VRChat is not running in VR), 'starting' (helper not up yet), 'no-steamvr', 'unbound' (SteamVR has no
 * grab binding for it yet), 'ready', 'dragging', 'error'.
 */
export function dragState(status, settings, inVr = true) {
    if (!status) return 'off';
    if (!status.installed) return 'missing';
    // the helper only runs while you are in VRChat in VR: before that there is nothing to report
    if (!inVr) return settings?.enabled ? 'waiting' : 'off';
    if (!settings?.enabled && !status.running) return 'off';
    if (!status.running) return 'starting';
    if (!settings?.enabled || status.enabled === false) return 'off';
    if (status.error) return 'error';
    if (!status.steamVr) return 'no-steamvr';
    if (status.dragging) return 'dragging';
    if (!status.bound) return 'unbound';
    return 'ready';
}

/**
 * The SteamVR dashboard switch flips "enabled" inside the helper. Returns the value Neon should adopt, or null
 * when there is nothing to adopt: no live status, same value, or Neon changed it itself a moment ago (the helper's
 * status lags the settings file by about a second).
 */
export function enabledFromStatus(status, settings, msSinceLocalChange) {
    if (!status || !status.running || typeof status.enabled !== 'boolean') return null;
    if (msSinceLocalChange < 3000) return null;
    return status.enabled === settings?.enabled ? null : status.enabled;
}

/** Space drag only makes sense while VRChat itself is running in VR: not on the desktop, not with SteamVR alone. */
export function inVrchatVr(game) {
    return !!(game && game.isGameRunning && !game.isGameNoVR && game.isSteamVRRunning);
}

/**
 * What to do with the helper process: 'start', 'stop' or null (leave it alone).
 * Outside VRChat VR it must not exist at all: it talks to SteamVR, and that alone can keep a sleeping headset busy.
 * Switching the drag off in VR leaves it running until VRChat closes, so "Reset space" still works.
 */
export function helperAction({ inVr, enabled, running, msSinceStart = Infinity }) {
    if (!inVr) return running ? 'stop' : null;
    if (enabled && !running && msSinceStart > 15000) return 'start';
    return null;
}
