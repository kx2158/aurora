/**
 * Pure helpers for the chatbox pages (kept apart from the stores so they can be tested on their own).
 */

/** VRChat takes the chatbox bubble down quickly; resend the same text every couple of seconds (VRChat allows about one send per 1.5 s). */
export const KEEPALIVE_MS = 2000;

/** True when the text on screen is about to fade and nothing new has been sent: it should be sent again, quietly. */
export function needsKeepAlive(now, lastSentAt, text, ms = KEEPALIVE_MS) {
    if (!String(text || '').trim()) return false;
    return now - lastSentAt >= ms;
}

/** Moves item from one index to another in a copy of the list. Out of range moves change nothing. */
export function moveItem(list, from, to) {
    const out = [...list];
    if (from === to || from < 0 || to < 0 || from >= out.length || to >= out.length) return out;
    const [item] = out.splice(from, 1);
    out.splice(to, 0, item);
    return out;
}

/** One boolean per page: true means the page is hidden. Anything missing counts as shown. */
export function normalizeHidden(hidden, count) {
    return Array.from({ length: count }, (_, i) => Array.isArray(hidden) && hidden[i] === true);
}

/** The indexes of the pages that are shown. */
export function visibleIndexes(hidden, count) {
    const h = normalizeHidden(hidden, count);
    return h.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
}
