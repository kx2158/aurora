import { beforeEach, expect, test, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

const mocks = vi.hoisted(() => ({ cachedUsers: new Map() }));
vi.mock('../../coordinators/moderationCoordinator', () => ({ runRefreshPlayerModerationsFlow: vi.fn() }));
vi.mock('../user', () => ({
    useUserStore: () => ({
        cachedUsers: mocks.cachedUsers,
        currentUser: { id: 'usr_me' },
        userDialog: { visible: false }
    })
}));

const { useModerationStore } = await import('../moderation');

beforeEach(() => setActivePinia(createPinia()));

test('someone unblocked in the game is no longer blocked after a refresh', () => {
    const store = useModerationStore();
    const user = { $moderations: {} };
    mocks.cachedUsers.set('usr_1', user);
    store.applyPlayerModeration({ id: 'pmod_1', type: 'block', sourceUserId: 'usr_me', targetUserId: 'usr_1' });
    expect(user.$moderations.isBlocked).toBe(true);

    store.expirePlayerModerations();
    store.deleteExpiredPlayerModerations();

    expect(user.$moderations.isBlocked).toBe(false);
    expect(store.cachedPlayerModerations.size).toBe(0);
    expect(store.playerModerationTable.data).toHaveLength(0);
});
