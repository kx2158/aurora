import { describe, expect, it } from 'vitest';

import { createAnnouncer, findPendingRequest } from '../pendingRequests.js';

describe('findPendingRequest', () => {
    const list = [
        { id: 'n1', type: 'invite', senderUserId: 'usr_a' },
        { id: 'n2', type: 'friendRequest', senderUserId: 'usr_b', senderUsername: 'Bee' },
        { id: 'n3', type: 'ignoredFriendRequest', senderUserId: 'usr_c' }
    ];
    it('finds an open friend request by sender', () => {
        expect(findPendingRequest(list, 'usr_b')?.id).toBe('n2');
    });
    it('ignores other notification types, ignored requests and strangers', () => {
        expect(findPendingRequest(list, 'usr_a')).toBeNull();
        expect(findPendingRequest(list, 'usr_c')).toBeNull();
        expect(findPendingRequest(list, 'usr_z')).toBeNull();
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
