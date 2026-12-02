/**
 * Pure helpers for speech to text (no stores, no AppApi), so they can be tested on their own.
 */

export const CHATBOX_LIMIT = 144;

/** What the card and the SteamVR dashboard show: 'unavailable', 'download', 'downloading', 'idle', 'listening' or 'busy'. */
export function sttPhase(status) {
    if (!status || typeof status !== 'object' || !('modelReady' in status)) return 'unavailable';
    if (status.downloading) return 'downloading';
    if (!status.modelReady) return 'download';
    if (status.state === 'listening') return 'listening';
    if (status.state === 'transcribing') return 'busy';
    return 'idle';
}

/** True when the helper has produced a result we have not handled yet. */
export function hasNewResult(lastSeenId, status) {
    return !!status && Number.isFinite(status.resultId) && status.resultId > lastSeenId && String(status.text || '').trim() !== '';
}

/** The text as it goes to the VRChat chatbox: trimmed and cut at its length limit, at a word where possible. */
export function toChatboxText(text, limit = CHATBOX_LIMIT) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (t.length <= limit) return t;
    const cut = t.slice(0, limit);
    const space = cut.lastIndexOf(' ');
    return (space > limit * 0.6 ? cut.slice(0, space) : cut).trim();
}

/** How often to ask the helper how it is doing: quick while something is going on, never when idle. */
export function pollDelay(phase) {
    switch (phase) {
        case 'listening':
            return 150;
        case 'busy':
            return 150;
        case 'downloading':
            return 500;
        default:
            return 0;
    }
}

/** How long a spoken line stays up: a base time plus reading time, between 6 and 30 seconds. */
export function holdForText(text) {
    const len = String(text || '').length;
    return Math.min(30000, Math.max(6000, 3000 + len * 90));
}
