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

/** How long a spoken line stays up: a base time plus reading time, between 4 and 28 seconds. */
export function holdForText(text, scale = 1) {
    const len = String(text || '').length;
    const k = Math.min(3, Math.max(0.3, Number(scale) || 1));
    return Math.round(Math.min(28000, Math.max(4000, 1000 + len * 90)) * k);
}

/** Whitespace tidied, nothing cut off. */
export function cleanText(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
}

/**
 * Splits a long line into chunks that each fit the chatbox, numbered "1/3 ", "2/3 " and so on.
 * Cuts at the end of a sentence when there is one, else at a word. Short text comes back unchanged.
 */
export function splitForChatbox(text, limit = CHATBOX_LIMIT) {
    const t = cleanText(text);
    if (t.length <= limit) return t ? [t] : [];
    for (let count = 2; count <= 99; count++) {
        const room = limit - `${count}/${count} `.length;
        const chunks = [];
        let rest = t;
        while (rest.length > room && chunks.length < count) {
            const cut = rest.slice(0, room + 1);
            let at = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? ')) + 1;
            if (at < room * 0.5) at = cut.lastIndexOf(' ');
            if (at < room * 0.3) at = room;
            chunks.push(rest.slice(0, at).trim());
            rest = rest.slice(at).trim();
        }
        if (rest) chunks.push(rest);
        if (chunks.length === count) return chunks.map((c, i) => `${i + 1}/${count} ${c}`);
    }
    return [t.slice(0, limit)];
}

const QUESTION_START = /^(what|whats|what's|why|how|who|whom|whose|where|when|which|do|does|did|is|are|was|were|am|can|could|would|will|should|shall|have|has|had|may|might|isn't|aren't|don't|doesn't|didn't|can't|won't|wouldn't|shouldn't|couldn't|wanna|want)\b/i;
const TAG_QUESTION = /,\s*(right|yeah|huh|okay|ok|eh|no|isn't it|aren't you|don't you|innit)\s*[.!]?$/i;

/**
 * The model gives punctuation, but it often ends a question with a full stop. This turns a closing "." (or nothing)
 * into "?" when the text reads like a question: it opens with a question word or ends with a tag like "right".
 * Text that already ends in ? or ! is left alone, and so is anything with more than one sentence in it that
 * does not itself end like a question.
 */
export function inferQuestion(text) {
    const t = cleanText(text);
    if (!t || /[?!]$/.test(t)) return t;
    const body = t.replace(/[.,;:]+$/, '');
    const lastStart = Math.max(body.lastIndexOf('. '), body.lastIndexOf('! '), body.lastIndexOf('? ')) + 1;
    const last = body.slice(lastStart).trim();
    if (QUESTION_START.test(last) || TAG_QUESTION.test(t)) {
        return `${body}?`;
    }
    return t;
}

/**
 * Models sometimes loop on noise ("the the the the" or a phrase repeated over and over). Keeps at most two
 * of the same word in a row, and drops a line that is only filler left over from silence.
 */
export function cleanHallucination(text) {
    let t = cleanText(text);
    t = t.replace(/\b([\w']+)([\s,.]+\1\b){2,}/gi, '$1 $1');
    if (/^(\W*(you|uh|um|hmm+|mm+|ah|oh)\W*)$/i.test(t)) return '';
    return t;
}

const HESITATION = /(^|[\s,.;:!?-])(u+h+m*|u+m+|e+r+m*|e+h+|a+h+m*|h+m+|m+h*m+|uh-huh)(?=$|[\s,.;:!?-])/gi;
const SMALL_WORDS = '(?:i|a|an|the|to|and|but|it|it\'s|its|my|we|so|that|this|is|of|in|for|you|he|she|they|do|have|just|if|or|as|on|at|be)';

/**
 * Takes the "um"s out of speech without touching real words:
 * - hesitation sounds (um, uh, er, erm, hmm, ah) always go
 * - "like" and "you know" and "I mean" go only when they are clearly filler: set off with commas ("it was, like, big"),
 *   said twice in a row, or opening a sentence before a comma. "I like cats" and "like a bird" stay as they are
 * - a small word said twice because you were finding the next one ("I I want", "the the") becomes one
 */
export function removeFillers(text) {
    let t = cleanText(text);
    if (!t) return t;
    t = t.replace(HESITATION, '$1').replace(/\s+/g, ' ');
    // "like" with a pause on both sides, or opening the sentence before a comma
    t = t.replace(/,\s*(like|you know|i mean)\s*,/gi, ',');
    t = t.replace(/(^|[.!?]\s+)(like|you know|i mean|so like)\s*,\s*/gi, '$1');
    t = t.replace(/\blike\s+like\b/gi, 'like');
    t = t.replace(/\b(you know)\s+you know\b/gi, 'you know');
    // a small word repeated while thinking
    t = t.replace(new RegExp(`\\b(${SMALL_WORDS})(\\s+\\1\\b)+`, 'gi'), '$1');
    // tidy the leftovers: doubled commas, a comma at the start, a space before punctuation
    t = t.replace(/\s+([,.!?;:])/g, '$1').replace(/([,;:])\s*([,.!?;:])/g, '$2').replace(/(^|[.!?]\s+),\s*/g, '$1');
    t = t.replace(/([.!?])(\s+[.!?])+/g, '$1').replace(/^[\s,;:.!?-]+/, '').replace(/\s+/g, ' ').trim();
    return t.replace(/(^|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
}
