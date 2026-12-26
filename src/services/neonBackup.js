/**
 * Automatic safety copies of the whole database (game log, time together, online times, everything).
 * One copy per day, the newest 30 are kept in Documents\Neon-backups\auto.
 */
import sqliteService from './sqlite.js';

const KEEP = 30;

export async function backupDatabase() {
    try {
        const dir = await AppApi.GetNeonBackupFolder(KEEP);
        if (!dir) return;
        const day = new Date().toISOString().slice(0, 10);
        const target = await AppApi.StartNeonBackup(day);
        if (!target) return; // today already has its copy
        // VACUUM INTO makes a consistent copy even while the app is running
        const file = target.replaceAll("'", "''");
        await sqliteService.exclusive(() => sqliteService.executeNonQuery(`VACUUM INTO '${file}'`));
        if (!(await AppApi.FinishNeonBackup(day))) console.warn('Neon backup: the copy could not be put in place');
    } catch (e) {
        console.warn('Neon backup failed', e?.message || e);
    }
}
