import { beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    friendStore: null,
    cachedUsers: new Map(),
    addFeed: vi.fn(),
    worldName: null
}));

vi.mock('../../shared/utils', () => ({
    getGroupName: async () => '',
    getWorldName: () => mocks.worldName.promise,
    isRealInstance: () => false
}));
vi.mock('../../services/appConfig', () => ({ AppDebug: {} }));
vi.mock('../../services/database', () => ({ database: { addOnlineOfflineToDatabase: async (f) => f } }));
vi.mock('../../services/auroraStatusRules', () => ({ statusRuleFriendChange: vi.fn() }));
vi.mock('../../services/autoInvite', () => ({ autoInviteFriendOnline: vi.fn() }));
vi.mock('../../services/watchState', () => ({ watchState: { isFriendsLoaded: true } }));
vi.mock('../searchIndexCoordinator', () => ({ syncFriendSearchIndex: vi.fn() }));
vi.mock('../../stores/feed', () => ({ useFeedStore: () => ({ addFeedEntry: mocks.addFeed }) }));
vi.mock('../../stores/friend', () => ({ useFriendStore: () => mocks.friendStore }));
vi.mock('../../stores/notification', () => ({ useNotificationStore: () => ({ queueFeedNoty: vi.fn() }) }));
vi.mock('../../stores/sharedFeed', () => ({ useSharedFeedStore: () => ({ addEntry: vi.fn() }) }));
vi.mock('../../stores/user', () => ({ useUserStore: () => ({ cachedUsers: mocks.cachedUsers }) }));
vi.mock('../../api', () => ({ userRequest: { getUser: vi.fn() } }));

const { runPendingOfflineTickFlow, runUpdateFriendFlow } = await import('../friendPresenceCoordinator');

function setup(state) {
    const ref = { id: 'usr_1', displayName: 'Friend', state, location: 'x', $location_at: 0, $lastFetch: 0 };
    const ctx = { id: 'usr_1', name: 'Friend', state, ref, isVIP: false };
    mocks.cachedUsers.set('usr_1', ref);
    mocks.friendStore = {
        friends: new Map([['usr_1', ctx]]),
        localFavoriteFriends: new Set(),
        pendingOfflineMap: new Map(),
        pendingOfflineDelay: 1000,
        reindexSortedFriend: vi.fn(),
        updateOnlineFriendCounter: vi.fn()
    };
    return { ctx, ref };
}

describe('friend presence', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        let resolve;
        const promise = new Promise((r) => (resolve = r));
        mocks.worldName = { promise, resolve };
    });

    test('two online events in a row give one Online entry', async () => {
        const { ctx, ref } = setup('offline');
        ref.state = 'online';
        const first = runUpdateFriendFlow('usr_1', 'online');
        const second = runUpdateFriendFlow('usr_1', 'online');
        expect(ctx.state).toBe('online');
        mocks.worldName.resolve('World');
        await Promise.all([first, second]);
        expect(mocks.addFeed).toHaveBeenCalledTimes(1);
    });

    test('offline to active is applied although ref still says offline', async () => {
        const { ctx } = setup('offline');
        await runUpdateFriendFlow('usr_1', 'active');
        expect(ctx.state).toBe('active');
    });

    test('active then offline within the delay ends as offline', async () => {
        const { ctx } = setup('online');
        await runUpdateFriendFlow('usr_1', 'active', { now: () => 0 });
        await runUpdateFriendFlow('usr_1', 'offline', { now: () => 10 });
        mocks.worldName.resolve('World');
        await runPendingOfflineTickFlow({ now: () => 5000 });
        expect(ctx.state).toBe('offline');
        expect(mocks.addFeed).toHaveBeenCalledTimes(1);
    });
});
