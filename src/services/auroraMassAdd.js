/**
 * Sends friend requests to everyone in your current instance who you are not friends with yet, one at a time
 * with a pause between them, and stops by itself when VRChat starts refusing. Started and stopped by hand.
 */
import { ref } from 'vue';
import { toast } from 'vue-sonner';

import { friendRequest } from '../api';
import { useLocationStore } from '../stores/location';
import { useModerationStore } from '../stores/moderation';
import { useUserStore } from '../stores/user';
import { nextDelay, pickTargets, shouldStop } from './massAddCore';

export const massAdd = ref({ running: false, total: 0, done: 0, failed: 0, current: '', stoppedBy: '' });

let stopRequested = false;
const asked = new Set();

function herePeopleRaw() {
    const users = useUserStore().cachedUsers;
    const moderated = useModerationStore().cachedPlayerModerations;
    return [...useLocationStore().lastLocation.playerList.values()].map((p) => {
        const u = users.get(p.userId);
        const mod = moderated?.get?.(p.userId);
        return {
            id: p.userId,
            name: p.displayName || u?.displayName || p.userId,
            since: p.joinTime || 0,
            friend: !!u?.isFriend,
            blocked: !!(mod && (mod.isBlocked || mod.isMuted))
        };
    });
}

/** How many people a run would ask right now. */
export function massAddCandidates() {
    try {
        return pickTargets(herePeopleRaw(), useUserStore().currentUser?.id, asked).length;
    } catch {
        return 0;
    }
}

export function stopMassAdd() {
    stopRequested = true;
}

export async function startMassAdd() {
    if (massAdd.value.running) {
        return;
    }
    let targets = [];
    try {
        targets = pickTargets(herePeopleRaw(), useUserStore().currentUser?.id, asked);
    } catch {
        targets = [];
    }
    if (!targets.length) {
        toast.info('Nobody here to add');
        return;
    }
    stopRequested = false;
    massAdd.value = { running: true, total: targets.length, done: 0, failed: 0, current: '', stoppedBy: '' };
    for (const person of targets) {
        if (stopRequested) {
            massAdd.value.stoppedBy = 'you';
            break;
        }
        massAdd.value.current = person.name;
        asked.add(person.id);
        try {
            await friendRequest.sendFriendRequest({ userId: person.id });
            massAdd.value.done++;
        } catch (e) {
            massAdd.value.failed++;
            if (shouldStop(e)) {
                massAdd.value.stoppedBy = 'VRChat';
                break;
            }
        }
        await new Promise((resolve) => setTimeout(resolve, nextDelay()));
    }
    const result = massAdd.value;
    massAdd.value = { ...result, running: false, current: '' };
    toast.success(`Friend requests sent: ${result.done}${result.failed ? `, failed: ${result.failed}` : ''}`);
}
