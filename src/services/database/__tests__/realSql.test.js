import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('../../../stores', () => ({ useModalStore: vi.fn() }));
vi.mock('../../../plugins/i18n', () => ({ i18n: { global: { t: (key) => key } } }));

import { database } from '../index.js';
import { cleanCategories } from '../../auroraCleanup.js';
import sqliteService from '../../sqlite.js';

vi.mock('../../config', () => ({ default: {} }));

// through process, because Vite does not know this builtin yet
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');

const SELF = 'usr_00000000-0000-0000-0000-000000000001';
const PREFIX = 'usr00000000000000000000000000000001';
let db;

function call(method, sql, args) {
    // like System.Data.SQLite, arguments the statement does not use are ignored
    const used = Object.entries(args ?? {}).filter(([key]) => new RegExp(`${key}\\b`).test(sql));
    const statement = db.prepare(sql);
    return statement[method](Object.fromEntries(used.map(([key, value]) => [key, value ?? null])));
}

function rows(sql, args) {
    return call('all', sql, args).map((row) => Object.values(row));
}

const iso = (msAgo) => new Date(Date.now() - msAgo).toJSON();
const DAY = 86400000;

beforeEach(() => {
    db = new DatabaseSync(':memory:');
    // every call is a round trip, so other work can slip in between two statements
    const slow = (task) => new Promise((resolve) => setTimeout(resolve, 0)).then(task);
    const run = (sql, args) => slow(() => call('run', sql, args));
    vi.stubGlobal('LINUX', false);
    vi.stubGlobal('SQLite', {
        Execute: (sql, args) => slow(() => rows(sql, args)),
        ExecuteNonQuery: async (sql, args) => (await run(sql, args)).changes,
        ExecuteInsert: async (sql, args) => {
            const result = await run(sql, args);
            return result.changes > 0 ? result.lastInsertRowid : 0;
        }
    });
});

async function freshDatabase() {
    await database.upgradeDatabaseVersion();
    await database.initUserTables(SELF);
}

describe('database on a real SQLite', () => {
    test('a fresh database survives every migration, also a second time', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        await freshDatabase();
        await database.upgradeDatabaseVersion();
        await database.vacuum();
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();
    });

    test('an old database gets the missing columns and keeps its rows', async () => {
        db.exec(`CREATE TABLE gamelog_location (id INTEGER PRIMARY KEY, created_at TEXT, location TEXT, world_id TEXT, world_name TEXT, time INTEGER, groupName TEXT, UNIQUE(created_at, location));
            CREATE TABLE ${PREFIX}_feed_gps (id INTEGER PRIMARY KEY, created_at TEXT, user_id TEXT, display_name TEXT, location TEXT, world_name TEXT, previous_location TEXT, time INTEGER);
            CREATE TABLE ${PREFIX}_feed_online_offline (id INTEGER PRIMARY KEY, created_at TEXT, user_id TEXT, display_name TEXT, type TEXT, location TEXT, world_name TEXT, time INTEGER);
            CREATE TABLE ${PREFIX}_feed_bio (id INTEGER PRIMARY KEY, created_at TEXT, user_id TEXT, display_name TEXT, bio TEXT, previous_bio TEXT);
            CREATE TABLE ${PREFIX}_friend_log_current (user_id TEXT PRIMARY KEY, display_name TEXT, trust_level TEXT);
            CREATE TABLE ${PREFIX}_friend_log_history (id INTEGER PRIMARY KEY, created_at TEXT, type TEXT, user_id TEXT, display_name TEXT, previous_display_name TEXT, trust_level TEXT, previous_trust_level TEXT);
            CREATE TABLE ${PREFIX}_avatar_history (avatar_id TEXT PRIMARY KEY, created_at TEXT);
            INSERT INTO ${PREFIX}_feed_gps VALUES (1, '2022-01-01T00:00:00.000Z', 'usr_x', 'X', 'wrld_a:1', 'A', '', -5);
            INSERT INTO ${PREFIX}_friend_log_current VALUES ('usr_x', 'X', 'User');`);
        await freshDatabase();
        expect(await database.lookupFeedDatabase([], [])).toMatchObject([{ displayName: 'X', time: 0, groupName: '' }]);
        expect(await database.getFriendLogCurrent()).toMatchObject([{ userId: 'usr_x', friendNumber: 0 }]);
        await database.addBioToDatabase({ created_at: iso(0), userId: 'usr_x', bio: 'b', bioLinks: ['l'] });
        await database.addGamelogLocationToDatabase({ created_at: iso(0), location: 'wrld_a:1', groupName: 'G' });
        expect(rows('SELECT group_name FROM gamelog_location')).toEqual([['G']]);
    });

    test('transactions started at the same time wait for each other', async () => {
        await freshDatabase();
        const session = { start: 1, end: 2 };
        await Promise.all([
            database.replaceActivitySessionsV2('usr_a', [session]),
            database.saveMutualGraphSnapshot(new Map([['usr_a', ['usr_b']]])),
            database.vacuum(),
            database.appendActivitySessionsV2({ userId: 'usr_b', sessions: [session] })
        ]);
        expect(await database.getActivitySessionsV2('usr_a')).toHaveLength(1);
        expect(await database.getActivitySessionsV2('usr_b')).toHaveLength(1);
        expect((await database.getMutualGraphSnapshot()).get('usr_a')).toEqual(['usr_b']);
    });

    test('a failing transaction is rolled back and does not block the next one', async () => {
        await freshDatabase();
        await expect(
            sqliteService.transaction(async () => {
                await sqliteService.executeNonQuery("INSERT INTO memos (user_id) VALUES ('usr_a')");
                throw new Error('stop');
            })
        ).rejects.toThrow('stop');
        expect(await database.getAllUserMemos()).toEqual([]);
        await database.vacuum();
    });

    test('an instance stored with and without its group name counts its time once', async () => {
        await freshDatabase();
        const location = 'wrld_a:1~group(grp_1)';
        await database.addGamelogLocationToDatabase({ created_at: iso(9000), location, worldName: 'A', groupName: '' });
        await database.addGamelogLocationToDatabase({ created_at: iso(8000), location, worldName: 'A', groupName: 'G' });
        const left = { created_at: iso(1000), type: 'OnPlayerLeft', displayName: 'X', location, userId: 'usr_x', time: 60 };
        await database.addGamelogJoinLeaveToDatabase(left);
        const [visit, ...rest] = await database.getPreviousInstancesByUserId({ id: 'usr_x', displayName: 'X' });
        expect(rest).toEqual([]);
        expect(visit).toMatchObject({ time: 60, groupName: 'G' });
        expect(visit.events).toHaveLength(1);
    });

    test('instance activity of a day keeps visits that began or ended on it', async () => {
        await freshDatabase();
        const leave = (created_at, displayName, time) =>
            database.addGamelogJoinLeaveToDatabase({ created_at, displayName, time, type: 'OnPlayerLeft', location: 'wrld_a:1', userId: displayName });
        await leave('2026-01-01T12:00:00.000Z', 'before', 1000);
        await leave('2026-01-02T00:30:00.000Z', 'ended', 3600000);
        await leave('2026-01-03T00:30:00.000Z', 'began', 3600000);
        await leave('2026-01-03T12:00:00.000Z', 'after', 1000);
        const { detailData } = await database.getInstanceActivity('2026-01-02T00:00:00.000Z', '2026-01-02T23:59:59.999Z');
        expect(detailData.get('wrld_a:1').map((row) => row.display_name)).toEqual(['ended', 'began']);
    });

    test('searching avatars for "private" still respects the favorites filter', async () => {
        await freshDatabase();
        const avatar = { created_at: iso(0), avatarName: 'private thing', ownerId: 'usr_o' };
        await database.addAvatarToDatabase({ ...avatar, userId: 'usr_fav', displayName: 'F' });
        await database.addAvatarToDatabase({ ...avatar, userId: 'usr_other', displayName: 'O' });
        const found = await database.searchFeedDatabase('private', ['Avatar'], ['usr_fav']);
        expect(found.map((row) => row.userId)).toEqual(['usr_fav']);
    });

    test('hot worlds only count the days that were asked for', async () => {
        await freshDatabase();
        const visit = { userId: 'usr_x', displayName: 'X', worldName: 'W' };
        // old enough to be out of range, but on the same calendar day as the start of the range
        const start = new Date(Date.now() - 7 * DAY);
        const sameDay = new Date(start);
        sameDay.setUTCHours(0, 0, 0, 0);
        await database.addGPSToDatabase({ ...visit, created_at: sameDay.toJSON(), location: 'wrld_old:1' });
        await database.addGPSToDatabase({ ...visit, created_at: iso(DAY), location: 'wrld_new:1' });
        expect((await database.getHotWorlds(7)).map((world) => world.worldId)).toEqual(['wrld_new']);
    });

    test('clearing the cache keeps what local favorites need', async () => {
        await freshDatabase();
        for (const id of ['avtr_fav', 'avtr_other']) await database.addAvatarToCache({ id, name: id });
        for (const id of ['wrld_fav', 'wrld_other']) await database.addWorldToCache({ id, name: id });
        await database.addAvatarToFavorites('avtr_fav', 'Favorites');
        await database.addWorldToFavorites('wrld_fav', 'Favorites');
        await sqliteService.execute(() => {}, 'SELECT 1');
        expect(await cleanCategories(['cache'], 90)).toBe(2);
        expect((await database.getAvatarCache()).map((ref) => ref.id)).toEqual(['avtr_fav']);
        expect((await database.getWorldCache()).map((ref) => ref.id)).toEqual(['wrld_fav']);
        await database.clearAvatarHistory();
        await sqliteService.execute(() => {}, 'SELECT 1');
        expect(await database.getAvatarCache()).toHaveLength(1);
    });
});
