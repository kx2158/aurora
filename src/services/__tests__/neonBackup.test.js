import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const executeNonQuery = vi.fn(async () => 0);
vi.mock('../sqlite.js', () => ({ default: { exclusive: (fn) => fn(), executeNonQuery } }));
const { backupDatabase } = await import('../neonBackup');

describe('daily backup', () => {
    let files;
    beforeEach(() => {
        files = new Set();
        executeNonQuery.mockReset();
        executeNonQuery.mockImplementation(async (sql) => {
            const file = /^VACUUM INTO '(.*)'$/.exec(sql)[1].replaceAll("''", "'");
            if (files.has(file)) throw new Error('output file already exists');
            files.add(file);
        });
        vi.stubGlobal('AppApi', {
            GetNeonBackupFolder: async () => 'C:\\b',
            StartNeonBackup: async (day) => {
                if (files.has(`C:\\Xenia's\\${day}`)) return '';
                files.delete(`C:\\Xenia's\\${day}.partial`);
                return `C:\\Xenia's\\${day}.partial`;
            },
            FinishNeonBackup: async (day) => files.delete(`C:\\Xenia's\\${day}.partial`) && !!files.add(`C:\\Xenia's\\${day}`)
        });
    });
    afterEach(() => vi.unstubAllGlobals());

    it('makes one copy a day, and a second start that day touches nothing', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        await backupDatabase();
        await backupDatabase();
        expect(executeNonQuery).toHaveBeenCalledTimes(1);
        expect(warn).not.toHaveBeenCalled();
        expect([...files]).toHaveLength(1);
        expect([...files][0]).not.toContain('partial');
    });
    it('starts over after a copy that was cut short', async () => {
        const day = new Date().toISOString().slice(0, 10);
        files.add(`C:\\Xenia's\\${day}.partial`);
        await backupDatabase();
        expect([...files]).toEqual([`C:\\Xenia's\\${day}`]);
    });
});
