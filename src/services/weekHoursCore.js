/**
 * VRChat time per day for one week, from the game log. Each row of gamelog_location is one stay in an instance:
 * `created_at` is when you arrived and `time` how long you stayed, in milliseconds. A stay that crosses midnight is
 * split between the two days. The stay you are in right now has no time yet, so it counts up to "now".
 */
const DAY = 24 * 3600 * 1000;
const MAX_OPEN_STAY = 14 * 3600 * 1000; // a row with no time that is older than this was cut off by a crash

/** The Monday 00:00 (local time) of the week that contains `ms`. */
export function weekStart(ms) {
    const d = new Date(ms);
    const day = (d.getDay() + 6) % 7; // Monday is 0
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day).getTime();
}

/**
 * rows: [{ created_at: ISO text, time: ms }] in any order. Returns hours per day (Monday first), the total and the week start.
 * `isLatestOpen`: the newest row has no time because you are still in that instance.
 */
export function weekHours(rows, nowMs) {
    const start = weekStart(nowMs);
    const days = [0, 0, 0, 0, 0, 0, 0].map(() => 0);
    const list = (rows || [])
        .map((r) => ({ at: Date.parse(r.created_at), time: Number(r.time) || 0 }))
        .filter((r) => Number.isFinite(r.at))
        .sort((a, b) => a.at - b.at);
    const lastIndex = list.length - 1;
    list.forEach((r, i) => {
        let end = r.at + r.time;
        if (r.time === 0 && i === lastIndex && nowMs - r.at < MAX_OPEN_STAY) end = nowMs;
        if (end <= r.at) return;
        for (let d = 0; d < 7; d++) {
            const from = nextDayStart(start, d);
            const to = nextDayStart(start, d + 1);
            const overlap = Math.min(end, to, nowMs) - Math.max(r.at, from);
            if (overlap > 0) days[d] += overlap;
        }
    });
    const hours = days.map((ms) => Math.round((ms / 3600000) * 100) / 100);
    const total = Math.round(hours.reduce((a, b) => a + b, 0) * 100) / 100;
    return { weekStart: start, days: hours, total };
}

// local midnight of day n of the week (handles clock changes better than adding 24 h)
function nextDayStart(weekStartMs, n) {
    const d = new Date(weekStartMs);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
}

/** The file the widget reads. Small and flat on purpose. */
export function weekPayload(rows, nowMs, previousRows) {
    const cur = weekHours(rows, nowMs);
    const lastWeekEnd = cur.weekStart - 1;
    const last = weekHours(previousRows || rows, lastWeekEnd);
    return {
        updated: nowMs,
        weekStart: cur.weekStart,
        total: cur.total,
        days: cur.days,
        lastWeekTotal: last.total
    };
}

export { DAY };
