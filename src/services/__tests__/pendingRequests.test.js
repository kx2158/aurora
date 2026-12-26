import { describe, expect, it } from 'vitest';

import { createAnnouncer, findPendingRequest, requestAge, requestersHere } from '../pendingRequests.js';

describe('findPendingRequest', () => {
    const list = [
        { id: 'n1', type: 'invite', senderUserId: 'usr_a' },
        { id: 'n2', type: 'friendRequest', senderUserId: 'usr_b', senderUsername: 'Bee' },
        { id: 'n3', type: 'ignoredFriendRequest', senderUserId: 'usr_c' }
    ];
    it('finds an open friend request by sender', () => {
        expect(findPendingRequest(list, 'usr_b')?.id).toBe('n2');
    });
    it('also finds ignored requests, but not other notification types or strangers', () => {
        expect(findPendingRequest(list, 'usr_c')?.id).toBe('n3');
        expect(findPendingRequest(list, 'usr_a')).toBeNull();
        expect(findPendingRequest(list, 'usr_z')).toBeNull();
    });
    it('picks the newest request from the same person', () => {
        const two = [
            { id: 'old', type: 'friendRequest', senderUserId: 'usr_b', created_at: '2026-01-01T00:00:00Z' },
            { id: 'new', type: 'friendRequest', senderUserId: 'usr_b', created_at: '2026-06-01T00:00:00Z' }
        ];
        expect(findPendingRequest(two, 'usr_b')?.id).toBe('new');
    });
    it('copes with junk input', () => {
        expect(findPendingRequest(undefined, 'usr_b')).toBeNull();
        expect(findPendingRequest(list, '')).toBeNull();
    });
});

describe('createAnnouncer', () => {
    it('announces a person once per instance', () => {
        const a = createAnnouncer();
        expect(a('wrld:1', 'usr_b')).toBe(true);
        expect(a('wrld:1', 'usr_b')).toBe(false);
        expect(a('wrld:2', 'usr_b')).toBe(true);
        expect(a('wrld:1', 'usr_c')).toBe(true);
    });
    it('forgets old entries instead of growing forever', () => {
        const a = createAnnouncer(3);
        a('l', '1'); a('l', '2'); a('l', '3');
        expect(a('l', '4')).toBe(true);
        expect(a('l', '1')).toBe(true);
    });
});

describe('requestAge', () => {
    const now = Date.parse('2026-12-01T12:00:00Z');
    it('describes how long ago in plain words', () => {
        expect(requestAge('2026-12-01T01:00:00Z', now)).toBe('today');
        expect(requestAge('2026-11-30T01:00:00Z', now)).toBe('1 day ago');
        expect(requestAge('2026-11-20T00:00:00Z', now)).toBe('11 days ago');
        expect(requestAge('2026-10-01T00:00:00Z', now)).toBe('2 months ago');
        expect(requestAge('2026-10-13T00:00:00Z', now)).toBe('7 weeks ago');
        expect(requestAge('2026-06-01T00:00:00Z', now)).toBe('6 months ago');
        expect(requestAge('2023-12-01T00:00:00Z', now)).toBe('3 years ago');
    });
    it('is empty for junk', () => {
        expect(requestAge('', now)).toBe('');
        expect(requestAge('nope', now)).toBe('');
    });
});

describe('requestersHere', () => {
    const notes = [
        { type: 'friendRequest', senderUserId: 'usr_b', senderUsername: 'Bee', created_at: '2026-11-01T00:00:00Z' },
        { type: 'ignoredFriendRequest', senderUserId: 'usr_c', created_at: '2026-06-01T00:00:00Z' }
    ];
    const now = Date.parse('2026-12-01T00:00:00Z');
    it('lists non-friends in the instance who sent a request, newest first', () => {
        const players = [
            { id: 'usr_c', name: 'Cee', friend: false },
            { id: 'usr_b', name: 'Bee', friend: false },
            { id: 'usr_d', name: 'Dee', friend: false }
        ];
        expect(requestersHere(players, notes, now).map((r) => r.id)).toEqual(['usr_b', 'usr_c']);
    });
    it('leaves out friends', () => {
        expect(requestersHere([{ id: 'usr_b', name: 'Bee', friend: true }], notes, now)).toEqual([]);
    });
});
