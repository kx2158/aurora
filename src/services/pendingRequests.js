import { ref } from 'vue';

import configRepository from './config';

/**
 * Pending friend requests: tell me when someone who sent me a friend request is in the instance I am in,
 * so I can decide to add them (or not) without having to say yes to everyone.
 */

const KEY = 'Aura_pendingRequestAlert';

/** On by default. */
export const pendingRequestAlert = ref(true);
let loadedPromise = null;

/** Reads the switch once, the first time it is needed. */
export function ensurePendingRequestSetting() {
    if (!loadedPromise) {
        loadedPromise = configRepository
            .getBool(KEY, true)
            .then((v) => {
                pendingRequestAlert.value = v;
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

/** The open friend request this user sent me, or null. Ignored requests do not count. */
export function findPendingRequest(notifications, userId) {
    if (!userId || !Array.isArray(notifications)) return null;
    return notifications.find((n) => n?.type === 'friendRequest' && n.senderUserId === userId) || null;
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
