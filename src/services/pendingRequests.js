import { ref } from 'vue';

import configRepository from './config';

/**
 * Pending friend requests: tell me when someone who sent me a friend request is in the instance I am in,
 * so I can decide to add them (or not) without having to say yes to everyone.
 */

const KEY = 'Aura_pendingRequestAlert';

/** Off by default: it is an extra, switched on in Social settings or in the wrist card. */
export const pendingRequestAlert = ref(false);
let loadedPromise = null;

/** Reads the switch once, the first time it is needed. */
export function ensurePendingRequestSetting() {
    if (!loadedPromise) {
        loadedPromise = Promise.resolve(configRepository.getBool(KEY, false))
            .then((v) => {
                pendingRequestAlert.value = !!v;
            })
            .catch(() => {});
    }
    return loadedPromise;
}

export function setPendingRequestAlert(v) {
    pendingRequestAlert.value = !!v;
    loadedPromise = loadedPromise || Promise.resolve();
    configRepository.setBool(KEY, pendingRequestAlert.value);
}

const REQUEST_TYPES = ['friendRequest', 'ignoredFriendRequest'];

/** The newest friend request this user ever sent me (open, ignored or old), or null. */
export function findPendingRequest(notifications, userId) {
    if (!userId || !Array.isArray(notifications)) return null;
    let best = null;
    for (const n of notifications) {
        if (!REQUEST_TYPES.includes(n?.type) || n.senderUserId !== userId) continue;
        if (!best || String(n.created_at || '') > String(best.created_at || '')) best = n;
    }
    return best;
}

/** "today", "3 days ago", "2 months ago": how long ago a request came in. */
export function requestAge(createdAt, now = Date.now()) {
    const t = Date.parse(createdAt || '');
    if (!Number.isFinite(t)) return '';
    const days = Math.floor(Math.max(0, now - t) / 86400000);
    if (days < 1) return 'today';
    if (days < 14) return `${days} day${days === 1 ? '' : 's'} ago`;
    if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
    if (days < 730) return `${Math.floor(days / 30)} months ago`;
    return `${Math.floor(days / 365)} years ago`;
}

/** People in the instance (not friends yet) who ever sent me a friend request, newest request first. */
export function requestersHere(players, notifications, now = Date.now()) {
    const out = [];
    for (const p of players || []) {
        if (!p?.id || p.friend) continue;
        const req = findPendingRequest(notifications, p.id);
        if (req) out.push({ id: p.id, name: p.name || req.senderUsername || p.id, ago: requestAge(req.created_at, now), at: req.created_at || '' });
    }
    return out.sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 8);
}

const PANEL_KEY = 'Aura_pendingRequestPanel';
/** The small corner panel in the VR overlay. Off by default, and only ever shown while the watcher above is on. */
export const pendingRequestPanel = ref(false);
export async function loadPendingRequestPanel() {
    try {
        pendingRequestPanel.value = await configRepository.getBool(PANEL_KEY, false);
    } catch {
        // keep the default
    }
}
export function setPendingRequestPanel(v) {
    pendingRequestPanel.value = !!v;
    configRepository.setBool(PANEL_KEY, pendingRequestPanel.value);
}

/**
 * Remembers who was already announced for an instance, so the same person is not announced again when they
 * rejoin. Returns true the first time a user shows up in a location.
 */
export function createAnnouncer(limit = 500) {
    const seen = new Set();
    return function announce(location, userId) {
        const key = `${location || ''}|${userId}`;
        if (seen.has(key)) return false;
        if (seen.size >= limit) seen.clear();
        seen.add(key);
        return true;
    };
}
