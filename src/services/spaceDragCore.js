/**
 * Pure logic for the space drag card: settings limits and the status-to-badge decision.
 * Mirrors DragSettings.Clamped() in SpaceDrag/Settings.cs, so what the card shows is what the helper uses.
 */
export const DRAG_LIMITS = { multiplier: [0.25, 6], rotateMultiplier: [0.25, 4] };
export const HANDS = ['left', 'right', 'both'];
export const ROTATE_HANDS = ['left', 'right'];

export const defaultDragSettings = () => ({
    enabled: true,
    hand: 'left',
    multiplier: 1,
    allowVertical: true,
    comfort: false,
    rotate: true,
    rotateHand: 'right',
    rotateMultiplier: 1,
    keepBase: true
});

const num = (v, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
};

export function sanitizeDragSettings(input) {
    const d = defaultDragSettings();
    const s = input && typeof input === 'object' ? input : {};
    const [lo, hi] = DRAG_LIMITS.multiplier;
    const [rlo, rhi] = DRAG_LIMITS.rotateMultiplier;
    return {
        enabled: s.enabled === undefined ? d.enabled : s.enabled === true,
        hand: HANDS.includes(s.hand) ? s.hand : d.hand,
        multiplier: Math.min(hi, Math.max(lo, num(s.multiplier, d.multiplier))),
        allowVertical: s.allowVertical === undefined ? d.allowVertical : s.allowVertical === true,
        comfort: s.comfort === true,
        rotate: s.rotate === undefined ? d.rotate : s.rotate === true,
        rotateHand: ROTATE_HANDS.includes(s.rotateHand) ? s.rotateHand : d.rotateHand,
        rotateMultiplier: Math.min(rhi, Math.max(rlo, num(s.rotateMultiplier, d.rotateMultiplier))),
        keepBase: s.keepBase === undefined ? d.keepBase : s.keepBase === true
    };
}

/**
 * Turns the AppApi status into one state for the card.
 * 'missing' (build has no helper), 'off', 'starting' (helper not up yet), 'no-steamvr', 'unbound' (SteamVR has no
 * grab binding for it yet), 'ready', 'dragging', 'error'.
 */
export function dragState(status, settings) {
    if (!status) return 'off';
    if (!status.installed) return 'missing';
    if (!status.running) return 'starting';
    if (!settings?.enabled || status.enabled === false) return 'off';
    if (status.error) return 'error';
    if (!status.steamVr) return 'no-steamvr';
    if (status.dragging) return 'dragging';
    if (!status.bound) return 'unbound';
    return 'ready';
}

/**
 * The SteamVR dashboard switch flips "enabled" inside the helper. Returns the value Aurora should adopt, or null
 * when there is nothing to adopt: no live status, same value, or Aurora changed it itself a moment ago (the helper's
 * status lags the settings file by about a second).
 */
export function enabledFromStatus(status, settings, msSinceLocalChange) {
    if (!status || !status.running || typeof status.enabled !== 'boolean') return null;
    if (msSinceLocalChange < 3000) return null;
    return status.enabled === settings?.enabled ? null : status.enabled;
}

/**
 * What the hand tracking part is doing, for the card: 'off' (rotate switched off), 'no-hand' (SteamVR sends no finger
 * data, so the telephone hand cannot be seen), 'ready' (finger data is coming in) or 'rotating'.
 */
export function rotateState(status, settings) {
    if (!settings?.rotate || !status?.running || status.enabled === false) return 'off';
    if (status.rotating) return 'rotating';
    return Array.isArray(status.fingers) ? 'ready' : 'no-hand';
}
