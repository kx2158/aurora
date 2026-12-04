/**
 * People in your instance who can get a friend request: not you, not a friend, not blocked or muted,
 * and not someone already asked in this run. Newest joiners last, so people who stay long come first.
 */
export function pickTargets(people, selfId, asked = new Set()) {
    return (people || [])
        .filter((p) => p && p.id && p.id !== selfId && !p.friend && !p.blocked && !asked.has(p.id))
        .sort((a, b) => (a.since || 0) - (b.since || 0));
}

/** Time to wait before the next request, in ms: slow and uneven, so VRChat does not rate limit the account. */
export function nextDelay(random = Math.random) {
    return 4000 + Math.round(random() * 3000);
}

/** A rate limit or a server problem: keep going would only make it worse. */
export function shouldStop(error) {
    const text = String(error?.message || error || '').toLowerCase();
    return /429|too many|rate|limit|forbidden|403/.test(text);
}
