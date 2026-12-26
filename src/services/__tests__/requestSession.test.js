import { beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ execute: vi.fn(), toastError: vi.fn(), expireNotification: vi.fn() }));

vi.mock('vue-sonner', () => ({ toast: { error: mocks.toastError, success: vi.fn() } }));
vi.mock('../webapi.js', () => ({ default: { execute: mocks.execute } }));
vi.mock('../../coordinators/userCoordinator', () => ({ getCurrentUser: vi.fn() }));
vi.mock('../../stores', () => ({
    useAuthStore: () => ({}),
    useModalStore: () => ({}),
    useNotificationStore: () => ({ expireNotification: mocks.expireNotification }),
    useUpdateLoopStore: () => ({})
}));

const { request } = await import('../request.js');
const { watchState } = await import('../watchState');

function deferred() {
    let resolve;
    const promise = new Promise((r) => (resolve = r));
    return { promise, resolve };
}

describe('request and the login session', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        watchState.isLoggedIn = true;
    });

    test('drops an answer that arrives after switching accounts', async () => {
        const slow = deferred();
        mocks.execute.mockReturnValueOnce(slow.promise);
        const old = request('auth/user', { method: 'GET' });
        watchState.isLoggedIn = false;
        watchState.isLoggedIn = true;
        slow.resolve({ status: 200, data: '{"id":"usr_old"}' });

        await expect(old).rejects.toMatchObject({ sessionEnded: true });
        expect(mocks.toastError).not.toHaveBeenCalled();
    });

    test('does not hand the pending request of the old account to the new one', async () => {
        const slow = deferred();
        mocks.execute.mockReturnValueOnce(slow.promise);
        mocks.execute.mockResolvedValueOnce({ status: 200, data: '{"token":"new"}' });
        const old = request('auth', { method: 'GET' }).catch(() => {});
        watchState.isLoggedIn = false;
        watchState.isLoggedIn = true;

        await expect(request('auth', { method: 'GET' })).resolves.toEqual({ token: 'new' });
        slow.resolve({ status: 200, data: '{"token":"old"}' });
        await old;
    });

    test('keeps an answer to a request made on the login page', async () => {
        watchState.isLoggedIn = false;
        const slow = deferred();
        mocks.execute.mockReturnValueOnce(slow.promise);
        const config = request('config', { method: 'GET' });
        watchState.isLoggedIn = true;
        slow.resolve({ status: 200, data: '{"ok":1}' });
        await expect(config).resolves.toEqual({ ok: 1 });
    });

    test('a world without persistent data is an answer, not an error', async () => {
        const data = JSON.stringify({ error: { status_code: 404, message: 'not found' } });
        mocks.execute.mockResolvedValueOnce({ status: 404, data });
        await expect(request('users/usr_1/wrld_1/persist/exists', { method: 'GET' })).resolves.toBe(false);
        expect(mocks.toastError).not.toHaveBeenCalled();
    });

    test('expires an invite that is gone', async () => {
        const data = JSON.stringify({ error: { status_code: 404, message: 'not found' } });
        mocks.execute.mockResolvedValueOnce({ status: 404, data });
        await expect(request('invite/not_1/response', { method: 'POST', inviteId: 'not_1' })).rejects.toMatchObject({
            status: 404
        });
        expect(mocks.expireNotification).toHaveBeenCalledWith('not_1');
    });
});
