import { i18n } from '../plugins/i18n';
import { useModalStore } from '../stores';

/** Opens the automatic backups and the data folder next to each other, so a copy can be put back. */
async function openRestoreFolders() {
    await AppApi.OpenVrcxAppDataFolder();
    const dir = await AppApi.GetNeonBackupFolder?.(30);
    if (dir) {
        await AppApi.OpenFolderAndSelectItem(dir, true);
    }
}

// requires binding of SQLite
class SQLiteService {
    #queue = Promise.resolve();

    /**
     * Runs one task at a time. The whole app shares one connection, so a second BEGIN or a VACUUM
     * fails while a transaction is open.
     *
     * @template T
     * @param {() => Promise<T>} task
     * @returns {Promise<T>}
     */
    exclusive(task) {
        const run = this.#queue.then(task);
        this.#queue = run.catch(() => {});
        return run;
    }

    /**
     * Runs a task inside BEGIN / COMMIT and rolls back when it throws. Do not nest.
     *
     * @template T
     * @param {() => Promise<T>} task
     * @returns {Promise<T>}
     */
    transaction(task) {
        return this.exclusive(async () => {
            await this.executeNonQuery('BEGIN');
            try {
                const result = await task();
                await this.executeNonQuery('COMMIT');
                return result;
            } catch (err) {
                // SQLite may have rolled back by itself already, keep the first error
                await this.executeNonQuery('ROLLBACK').catch(() => {});
                throw err;
            }
        });
    }

    handleSQLiteError(e) {
        if (typeof e.message === 'string' && !window.isVrOverlay) {
            const modalStore = useModalStore();
            if (e.message.includes('database disk image is malformed')) {
                modalStore
                    .confirm({
                        description:
                            'Neon keeps a copy of every day in Documents\\Neon-backups\\auto. Close Neon, delete Neon.sqlite3 and any Neon.sqlite3-wal and Neon.sqlite3-shm in the data folder, copy the newest backup there and rename it to Neon.sqlite3. Confirm to open both folders.',
                        title: 'Your database is corrupted'
                    })
                    .then(({ ok }) => {
                        if (!ok) return;
                        return openRestoreFolders();
                    })
                    .catch(console.error);
            }
            if (e.message.includes('database or disk is full')) {
                modalStore.alert({
                    description: i18n.global.t('message.database.disk_space'),
                    title: 'Disk containing database is full'
                });
            }
            if (
                e.message.includes('database is locked') ||
                e.message.includes('attempt to write a readonly database')
            ) {
                modalStore.alert({
                    description: 'Please close other applications that might be using the database file.',
                    title: 'Database is locked'
                });
            }
            if (e.message.includes('disk I/O error')) {
                modalStore.alert({
                    description: i18n.global.t('message.database.disk_error'),
                    title: 'Disk I/O error'
                });
            }
        }
        throw e;
    }

    async execute(callback, sql, args = null) {
        try {
            if (LINUX) {
                if (args) {
                    args = new Map(Object.entries(args));
                }
                var json = await SQLite.ExecuteJson(sql, args);
                var items = JSON.parse(json);
                items.forEach((item) => {
                    callback(item);
                });
                return;
            }
            var data = await SQLite.Execute(sql, args);
            data.forEach((row) => {
                callback(row);
            });
        } catch (e) {
            this.handleSQLiteError(e);
        }
    }

    async executeNonQuery(sql, args = null) {
        try {
            if (LINUX && args) {
                args = new Map(Object.entries(args));
            }
            return await SQLite.ExecuteNonQuery(sql, args);
        } catch (e) {
            this.handleSQLiteError(e);
        }
    }

    async executeInsert(sql, args = null) {
        try {
            if (LINUX && args) {
                args = new Map(Object.entries(args));
            }
            return await SQLite.ExecuteInsert(sql, args);
        } catch (e) {
            this.handleSQLiteError(e);
        }
    }
}

var self = new SQLiteService();
window.sqliteService = self;

export { self as default, SQLiteService };
