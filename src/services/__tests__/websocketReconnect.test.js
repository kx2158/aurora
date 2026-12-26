import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { reactive } from 'vue';

const mocks = vi.hoisted(() => ({ request: vi.fn(), refreshFriends: vi.fn(), refreshNotifications: vi.fn() }));
const watchState = reactive({ isLoggedIn: true, isFriendsLoaded: true, isFavoritesLoaded: true });

vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), dismiss: vi.fn() } }));
vi.mock('worker-timers', () => ({
    setTimeout: (...a) => setTimeout(...a),
    clearTimeout: (...a) => clearTimeout(...a)
}));
vi.mock('../request', () => ({ request: mocks.request }));
vi.mock('../watchState', () => ({ watchState }));
vi.mock('../auroraNotes', () => ({ queueNewFriend: vi.fn() }));
vi.mock('../../api', () => ({ groupRequest: {} }));
vi.mock('../../shared/utils', () => ({ debounce: (fn) => fn, parseLocation: () => ({}) }));
vi.mock('../../coordinators/userCoordinator', () => ({ applyUser: vi.fn(), applyCurrentUser: vi.fn() }));
vi.mock('../../coordinators/groupCoordinator', () => ({}));
vi.mock('../../coordinators/friendRelationshipCoordinator', () => ({}));
vi.mock('../../coordinators/friendPresenceCoordinator', () => ({}));
vi.mock('../../coordinators/locationCoordinator', () => ({}));
vi.mock('../../stores', () => ({
    useUserStore: () => ({ cachedUsers: new Map() }),
    useNotificationStore: () => ({ refreshNotifications: mocks.refreshNotifications }),
    useFriendStore: () => ({ refreshFriends: mocks.refreshFriends })
}));

const sockets = [];
class FakeSocket {
    constructor(url) {
        this.url = url;
        this.close = vi.fn();
        sockets.push(this);
    }
}

const { initWebsocket, closeWebSocket } = await import('../websocket.js');

describe('websocket reconnect', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('WebSocket', FakeSocket);
        sockets.length = 0;
        mocks.request.mockReset();
        mocks.refreshFriends.mockReset().mockResolvedValue([]);
        watchState.isLoggedIn = true;
    });
    afterEach(() => {
        closeWebSocket();
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    test('keeps trying while the network is down and refreshes friends once it is back', async () => {
        mocks.request.mockRejectedValueOnce(new Error('offline')).mockRejectedValueOnce(new Error('offline'));
        mocks.request.mockResolvedValue({ ok: true, token: 'abc' });
        await initWebsocket();
        expect(sockets).toHaveLength(0);
        await vi.advanceTimersByTimeAsync(5000);
        await vi.advanceTimersByTimeAsync(10000);
        expect(mocks.request).toHaveBeenCalledTimes(3);
        expect(sockets).toHaveLength(1);
        sockets[0].onopen();
        expect(mocks.refreshFriends).toHaveBeenCalledTimes(1);
    });

    test('an error followed by the close event reconnects once', async () => {
        mocks.request.mockResolvedValue({ ok: true, token: 'abc' });
        await initWebsocket();
        const [socket] = sockets;
        socket.onerror();
        socket.onclose({ code: 1006, reason: '' });
        await vi.advanceTimersByTimeAsync(20000);
        expect(sockets).toHaveLength(2);
    });

    test('a closed socket no longer delivers messages and nothing reconnects after logout', async () => {
        mocks.request.mockResolvedValue({ ok: true, token: 'abc' });
        await initWebsocket();
        closeWebSocket();
        watchState.isLoggedIn = false;
        expect(sockets[0].onmessage).toBeNull();
        await vi.advanceTimersByTimeAsync(120000);
        expect(sockets).toHaveLength(1);
    });
});
