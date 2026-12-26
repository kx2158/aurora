import { describe, expect, it } from 'vitest';

import { defaultDragSettings, DRAG_LIMITS, dragState, enabledFromStatus, helperAction, inVrchatVr, sanitizeDragSettings } from '../spaceDragCore.js';

describe('space drag settings', () => {
    it('falls back to defaults for junk', () => {
        expect(sanitizeDragSettings(null)).toEqual(defaultDragSettings());
        expect(sanitizeDragSettings({ hand: 'foot', multiplier: 'abc' })).toEqual(defaultDragSettings());
    });
    it('clamps the multiplier', () => {
        expect(sanitizeDragSettings({ multiplier: 100 }).multiplier).toBe(DRAG_LIMITS.multiplier[1]);
        expect(sanitizeDragSettings({ multiplier: 0 }).multiplier).toBe(DRAG_LIMITS.multiplier[0]);
        expect(sanitizeDragSettings({ multiplier: NaN }).multiplier).toBe(1);
    });
    it('double press to grab is off unless it is turned on', () => {
        expect(defaultDragSettings().doubleGrab).toBe(false);
        expect(sanitizeDragSettings({}).doubleGrab).toBe(false);
        expect(sanitizeDragSettings({ doubleGrab: 'yes' }).doubleGrab).toBe(false);
        expect(sanitizeDragSettings({ doubleGrab: true }).doubleGrab).toBe(true);
    });
    it('keeps valid values', () => {
        const s = sanitizeDragSettings({ enabled: true, hand: 'left', multiplier: 2.5, allowVertical: false, comfort: true });
        expect(s).toEqual({ ...defaultDragSettings(), enabled: true, hand: 'left', multiplier: 2.5, allowVertical: false, comfort: true });
    });
});

describe('space drag defaults', () => {
    it('starts on, left hand', () => {
        expect(defaultDragSettings()).toMatchObject({ enabled: false, hand: 'left' });
        expect(sanitizeDragSettings({}).enabled).toBe(false);
        expect(sanitizeDragSettings({ enabled: false }).enabled).toBe(false);
    });
});

describe('space drag SteamVR switch sync', () => {
    const live = { running: true, enabled: false };
    it('adopts a flip made in the dashboard', () => {
        expect(enabledFromStatus(live, { enabled: true }, 10000)).toBe(false);
    });
    it('ignores stale status right after a local change', () => {
        expect(enabledFromStatus(live, { enabled: true }, 500)).toBeNull();
    });
    it('ignores equal values and dead helpers', () => {
        expect(enabledFromStatus(live, { enabled: false }, 10000)).toBeNull();
        expect(enabledFromStatus({ running: false, enabled: false }, { enabled: true }, 10000)).toBeNull();
        expect(enabledFromStatus(null, { enabled: true }, 10000)).toBeNull();
    });
    it('shows off when the helper says disabled', () => {
        const up = { installed: true, running: true, steamVr: true, bound: true, enabled: false };
        expect(dragState(up, { enabled: true })).toBe('off');
    });
});

describe('space drag state', () => {
    const on = { enabled: true };
    const up = { installed: true, running: true, steamVr: true, bound: true };
    it('walks through the states', () => {
        expect(dragState({ installed: false }, on)).toBe('missing');
        expect(dragState(up, { enabled: false })).toBe('off');
        expect(dragState({ ...up, running: false }, on)).toBe('starting');
        expect(dragState({ ...up, steamVr: false }, on)).toBe('no-steamvr');
        expect(dragState({ ...up, bound: false }, on)).toBe('unbound');
        expect(dragState(up, on)).toBe('ready');
        expect(dragState({ ...up, dragging: true }, on)).toBe('dragging');
        expect(dragState({ ...up, error: 'x' }, on)).toBe('error');
    });
});

describe('space drag base position', () => {
    it('keeps the base by default and sanitizes the switch', () => {
        expect(defaultDragSettings().keepBase).toBe(true);
        expect(sanitizeDragSettings({ keepBase: false }).keepBase).toBe(false);
        expect(sanitizeDragSettings({}).keepBase).toBe(true);
    });
});

describe('the helper only lives in VRChat VR', () => {
    const vr = { isGameRunning: true, isGameNoVR: false, isSteamVRRunning: true };
    it('needs VRChat, VR mode and SteamVR', () => {
        expect(inVrchatVr(vr)).toBe(true);
        expect(inVrchatVr({ ...vr, isGameRunning: false })).toBe(false);
        expect(inVrchatVr({ ...vr, isGameNoVR: true })).toBe(false);
        expect(inVrchatVr({ ...vr, isSteamVRRunning: false })).toBe(false);
        expect(inVrchatVr(null)).toBe(false);
    });
    it('never starts outside VR and stops a leftover one', () => {
        expect(helperAction({ inVr: false, enabled: true, running: false })).toBeNull();
        expect(helperAction({ inVr: false, enabled: true, running: true })).toBe('stop');
    });
    it('starts only when switched on, and not again right after a try', () => {
        expect(helperAction({ inVr: true, enabled: true, running: false })).toBe('start');
        expect(helperAction({ inVr: true, enabled: true, running: false, msSinceStart: 3000 })).toBeNull();
        expect(helperAction({ inVr: true, enabled: false, running: false })).toBeNull();
        expect(helperAction({ inVr: true, enabled: false, running: true })).toBeNull();
    });
    it('says waiting when it is on but you are not in VR', () => {
        expect(dragState({ installed: true, running: false }, { enabled: true }, false)).toBe('waiting');
        expect(dragState({ installed: true, running: false }, { enabled: false }, false)).toBe('off');
    });
});
