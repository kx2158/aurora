import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const store = {};
const friends = new Map();
const me = { currentUser: { id: 'usr_me', status: 'active', statusDescription: 'hi' } };
const save = vi.fn();
vi.mock('../config', () => ({
    default: { getString: async (k, d) => store[k] ?? d, setString: async (k, v) => (store[k] = v) }
}));
vi.mock('../../api', () => ({ userRequest: { saveCurrentUser: (p) => save(p) } }));
vi.mock('../../stores/friend', () => ({ useFriendStore: () => ({ friends }) }));
vi.mock('../../stores/game', () => ({ useGameStore: () => ({ isGameRunning: false }) }));
vi.mock('../../stores/user', () => ({ useUserStore: () => me }));

let rules;
beforeEach(async () => {
    vi.resetModules();
    vi.useFakeTimers();
    for (const k of Object.keys(store)) delete store[k];
    store.Aurora_statusRulesV2 = JSON.stringify({ enabled: true, rules: [{ id: 'r1', people: [{ id: 'usr_a', name: 'A' }, { id: 'usr_b', name: 'B' }] }] });
    me.currentUser = { id: 'usr_me', status: 'active', statusDescription: 'hi' };
    friends.clear();
    save.mockReset();
    save.mockImplementation(async (p) => {
        await new Promise((r) => setTimeout(r, 200));
        Object.assign(me.currentUser, p);
    });
    rules = await import('../auroraStatusRules');
});
afterEach(() => vi.useRealTimers());

async function online(id, on = true) {
    friends.set(id, { state: on ? 'online' : 'offline' });
    rules.statusRuleFriendChange(id, on);
}

describe('status rules', () => {
    it('puts your status back after a burst of friends coming online', async () => {
        online('usr_a');
        online('usr_b');
        online('usr_x');
        await vi.advanceTimersByTimeAsync(1000);
        expect(me.currentUser.status).toBe('join me');
        online('usr_a', false);
        online('usr_b', false);
        await vi.advanceTimersByTimeAsync(1000);
        expect(me.currentUser).toMatchObject({ status: 'active', statusDescription: 'hi' });
    });
    it('puts it back when the rules are switched off', async () => {
        online('usr_a');
        await vi.advanceTimersByTimeAsync(1000);
        rules.statusRules.value.enabled = false;
        await vi.advanceTimersByTimeAsync(1000);
        expect(me.currentUser.status).toBe('active');
    });
    it('puts it back after a restart in the middle of a rule', async () => {
        online('usr_a');
        await vi.advanceTimersByTimeAsync(1000);
        vi.clearAllTimers();
        friends.clear();
        vi.resetModules();
        rules = await import('../auroraStatusRules');
        online('usr_x');
        await vi.advanceTimersByTimeAsync(5000);
        expect(me.currentUser.status).toBe('join me');
        await vi.advanceTimersByTimeAsync(60000);
        expect(me.currentUser.status).toBe('active');
    });
});
