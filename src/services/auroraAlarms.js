/**
 * Alarms: set a time, Neon beeps and shows a notice, on the desktop and on the VR wrist.
 */
import { ref, watch } from 'vue';

import configRepository from './config';
import { pushNews } from './auroraNews';

const KEY = 'Neon_alarms';
const clockTime = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const alarms = ref([]);
let loaded = false;
let lastMinute = '';

export async function initAlarms() {
    if (loaded) {
        return;
    }
    loaded = true;
    try {
        const list = JSON.parse(await configRepository.getString(KEY, '[]'));
        alarms.value = Array.isArray(list) ? list.slice(0, 20) : [];
    } catch {
        alarms.value = [];
    }
    // one-shot timers that ended while Neon was closed, or were left in the list after they rang
    alarms.value = alarms.value.filter((a) => a && !isDone(a));
    watch(alarms, () => configRepository.setString(KEY, JSON.stringify(alarms.value)), { deep: true });
    setInterval(check, 1000);
}

export function addAlarm() {
    alarms.value = [...alarms.value, { id: Date.now(), time: '09:00', label: '', enabled: true, daily: true }].slice(0, 20);
}
/** A timer (not an alarm you made) that has rung or ran out. Older ones have no `at`, only the label and the off switch. */
function isDone(a) {
    if (a.at) return a.at < Date.now() - 60000;
    return !a.daily && !a.enabled && /^Timer \d+ min$/.test(a.label || '');
}

/** Quick timer: rings once, in this many minutes, to the second (`at`), and leaves the list when it has rung. */
export function addTimer(minutes) {
    const at = Date.now() + minutes * 60000;
    const time = clockTime(new Date(at));
    alarms.value = [...alarms.value, { id: Date.now(), at, time, label: `Timer ${minutes} min`, enabled: true, daily: false }].slice(0, 20);
}

/** Clears the alarm banner in VR (the sound stops by itself after a few seconds). */
export function stopRinging() {
    try {
        AppApi.ExecuteVrOverlayFunction('neonAlarmStop', '{}');
    } catch {
        // VR is not running
    }
}

export function removeAlarm(id) {
    alarms.value = alarms.value.filter((a) => a.id !== id);
}

/** A short rising alarm made from beeps. No audio files needed. */
export function ringAlarm() {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        let t = ctx.currentTime;
        for (let i = 0; i < 6; i++) {
            for (const f of [880, 1175]) {
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.type = 'square';
                o.frequency.value = f;
                g.gain.setValueAtTime(0.0001, t);
                g.gain.exponentialRampToValueAtTime(0.08, t + 0.01);
                g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
                o.connect(g).connect(ctx.destination);
                o.start(t);
                o.stop(t + 0.16);
                t += 0.16;
            }
            t += 0.12;
        }
        setTimeout(() => ctx.close(), 4500);
    } catch (e) {
        console.error(e);
    }
}

/** The time of the alarm or timer that rings next, '' when there is none. */
export function nextAlarmTime(list = alarms.value, now = new Date()) {
    const nowText = clockTime(now);
    const times = list.filter((a) => a.enabled && a.time).map((a) => a.time).sort();
    return times.find((t) => t > nowText) || times[0] || '';
}

function check() {
    const now = new Date();
    for (const a of alarms.value.filter((x) => x.at)) {
        if (a.daily || a.time !== clockTime(new Date(a.at))) {
            delete a.at; // you changed it in the list: from now on it is an ordinary alarm
        } else if (a.at <= now.getTime()) {
            if (a.enabled) fire(a);
            removeAlarm(a.id);
        }
    }
    const hhmm = clockTime(now);
    if (hhmm === lastMinute) {
        return;
    }
    lastMinute = hhmm;
    for (const a of alarms.value) {
        if (a.enabled && !a.at && a.time === hhmm) {
            fire(a);
        }
    }
}

function fire(a) {
    ringAlarm();
    pushNews({ kind: 'alarm', title: a.time, text: a.label || 'Alarm' });
    try {
        AppApi.ExecuteVrOverlayFunction('neonAlarm', JSON.stringify({ label: a.label || 'Alarm', time: a.time }));
    } catch (e) {
        console.error(e);
    }
    if (!a.daily) {
        a.enabled = false;
    }
}
