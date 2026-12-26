import { afterEach, describe, expect, it, vi } from 'vitest';
import { reactive, ref } from 'vue';

import { plainRecord, saveVault } from '../stickerVault';

/** Just enough of the browser's database: like the real one, it refuses what cannot be cloned. */
function fakeDb() {
    const stored = [];
    const tx = {
        objectStore: () => ({
            put(record) {
                stored.push(structuredClone(record));
                setTimeout(() => tx.oncomplete(), 0);
                return {};
            }
        })
    };
    const req = { result: { transaction: () => tx, close() {} } };
    vi.stubGlobal('indexedDB', {
        open() {
            setTimeout(() => req.onsuccess(), 0);
            return req;
        }
    });
    return stored;
}
afterEach(() => vi.unstubAllGlobals());

describe('sticker vault', () => {
    const record = () => ({ key: 'a', fileId: 'file_1', params: { tag: 'sticker', maskTag: 'square' }, base64: 'AAAA', locked: false });

    it('is what broke before: a spread record still holds a Vue proxy the database refuses', () => {
        const list = ref([record()]);
        let error;
        try {
            structuredClone({ ...list.value[0], fileId: null });
        } catch (e) {
            error = e;
        }
        expect(error?.name).toBe('DataCloneError');
    });
    it('saves a changed record from the reactive list (delete and lock)', async () => {
        const stored = fakeDb();
        const list = ref([record()]);
        await saveVault({ ...list.value[0], fileId: null });
        await saveVault({ ...list.value[0], locked: true });
        expect(stored).toEqual([{ ...record(), fileId: null }, { ...record(), locked: true }]);
    });
    it('leaves the record of the page alone', () => {
        const r = reactive(record());
        const copy = plainRecord(r);
        copy.params.tag = 'emoji';
        expect(r.params.tag).toBe('sticker');
    });
});
