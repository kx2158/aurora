import { beforeEach, describe, expect, test, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

const mocks = vi.hoisted(() => ({
    configRepository: {
        getString: vi.fn(),
        setString: vi.fn()
    },
    changeLogRemoveLinks: vi.fn((value) => value),
    toast: {
        error: vi.fn(),
        success: vi.fn(),
        warning: vi.fn()
    }
}));

vi.mock('../../services/config', () => ({
    default: mocks.configRepository
}));

vi.mock('../../shared/utils', () => ({
    changeLogRemoveLinks: (...args) => mocks.changeLogRemoveLinks(...args)
}));

vi.mock('vue-sonner', () => ({
    toast: mocks.toast
}));

vi.mock('vue-i18n', () => ({
    useI18n: () => ({
        t: (key) => key,
        locale: require('vue').ref('en')
    })
}));

function flushPromises() {
    return new Promise((resolve) => setTimeout(resolve, 0));
}

import { useVRCXUpdaterStore } from '../vrcxUpdater';

describe('useVRCXUpdaterStore.setAutoUpdateVRCX', () => {
    beforeEach(async () => {
        mocks.configRepository.getString.mockImplementation((key, defaultValue) => {
            if (key === 'VRCX_autoUpdateVRCX') {
                return Promise.resolve('Off');
            }
            if (key === 'VRCX_id') {
                return Promise.resolve('test-vrcx-id');
            }
            return Promise.resolve(defaultValue ?? '');
        });
        mocks.configRepository.setString.mockResolvedValue(undefined);

        globalThis.AppApi = {
            GetVersion: vi.fn().mockResolvedValue('2026.1.0')
        };

        setActivePinia(createPinia());
        useVRCXUpdaterStore();
        await flushPromises();
        vi.clearAllMocks();
    });

    test('sets autoUpdateVRCX to Off, clears pending flag, and persists config', async () => {
        const store = useVRCXUpdaterStore();
        store.pendingVRCXUpdate = true;

        await store.setAutoUpdateVRCX('Off');

        expect(store.autoUpdateVRCX).toBe('Off');
        expect(store.pendingVRCXUpdate).toBe(false);
        expect(mocks.configRepository.setString).toHaveBeenCalledWith('VRCX_autoUpdateVRCX', 'Off');
    });

    test('updates autoUpdateVRCX for non-Off values and keeps pending flag', async () => {
        const store = useVRCXUpdaterStore();
        store.pendingVRCXUpdate = true;

        await store.setAutoUpdateVRCX('Notify');

        expect(store.autoUpdateVRCX).toBe('Notify');
        expect(store.pendingVRCXUpdate).toBe(true);
        expect(mocks.configRepository.setString).toHaveBeenCalledWith('VRCX_autoUpdateVRCX', 'Notify');
    });
});

describe('useVRCXUpdaterStore, updates', () => {
    const asset = (name) => ({
        name,
        state: 'uploaded',
        size: 1,
        content_type: 'application/x-msdownload',
        browser_download_url: `https://example.com/${name}`
    });
    const release = (name, extra = {}) => ({
        name,
        tag_name: name,
        published_at: 'x',
        body: '',
        assets: [asset('Neon_Setup_x64.exe')],
        ...extra
    });
    let config;
    let list;

    async function start(version) {
        globalThis.AppApi = {
            GetVersion: vi.fn().mockResolvedValue(version),
            CheckForUpdateExe: vi.fn().mockResolvedValue(false),
            CheckUpdateProgress: vi.fn().mockResolvedValue(0),
            DownloadUpdate: vi.fn().mockResolvedValue(undefined),
            InstallUpdateNow: vi.fn().mockResolvedValue(undefined),
            CancelUpdate: vi.fn().mockResolvedValue(undefined)
        };
        setActivePinia(createPinia());
        const store = useVRCXUpdaterStore();
        await flushPromises();
        await flushPromises();
        return store;
    }

    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('WINDOWS', true);
        vi.stubGlobal('LINUX', false);
        config = {};
        list = [];
        mocks.configRepository.getString.mockImplementation(async (key, fallback) => config[key] ?? fallback);
        mocks.configRepository.setString.mockImplementation(async (key, value) => {
            config[key] = value;
        });
        vi.stubGlobal('webApiService', {
            execute: vi.fn(async ({ url }) => ({
                status: 200,
                data: JSON.stringify(url.endsWith('/latest') ? list.find((r) => !r.prerelease) : list)
            }))
        });
    });

    test('keeps the chosen update action after a restart, but not one that was made in VRCX', async () => {
        config.VRCX_autoUpdateVRCX = 'Off';
        const store = await start('Neon 2026.1.1.1');
        expect(store.autoUpdateVRCX).toBe('Auto Download');
        await store.setAutoUpdateVRCX('Notify');
        expect((await start('Neon 2026.1.1.1')).autoUpdateVRCX).toBe('Notify');
    });

    test('looking at the nightly tab does not move a stable install to nightlies', async () => {
        list = [release('Neon Nightly 2026.2.1.9', { prerelease: true }), release('Neon 2026.1.1.1')];
        const store = await start('Neon 2026.1.1.1');
        store.branch = 'Nightly';
        await store.loadBranchVersions();
        await store.checkForVRCXUpdate();
        expect(AppApi.DownloadUpdate).not.toHaveBeenCalled();
    });

    test('a nightly takes the newest release of either kind', async () => {
        list = [
            release('UI patch', { prerelease: true, assets: [asset('ui-patch.zip')] }),
            release('Neon Nightly 2026.2.1.9', { prerelease: true }),
            release('Neon 2026.2.2.10')
        ];
        await start('Neon Nightly 2026.2.1.9-abc1234');
        expect(AppApi.DownloadUpdate).toHaveBeenCalledTimes(1);
        expect(webApiService.execute.mock.calls[0][0].url).toContain('per_page');
    });

    test('the dialog lists only releases that can be installed', async () => {
        list = [
            release('UI patch', { prerelease: true, assets: [asset('ui-patch.zip')] }),
            release('Neon Nightly 2026.2.1.9', { prerelease: true }),
            release('Neon 2026.1.1.1'),
            release('Neon 2025.12.1.1')
        ];
        const store = await start('Neon 2026.1.1.1');
        store.branch = 'Nightly';
        await store.loadBranchVersions();
        expect(store.VRCXUpdateDialog.releases.map((r) => r.name)).toEqual([
            'Neon Nightly 2026.2.1.9',
            'Neon 2026.1.1.1'
        ]);
    });

    test('cancelling a download is not reported as a failed update', async () => {
        list = [release('Neon 2026.1.1.1')];
        const store = await start('Neon 2026.1.1.1');
        let fail;
        AppApi.DownloadUpdate.mockReturnValue(new Promise((_, reject) => (fail = reject)));
        list = [release('Neon 2026.1.2.2')];
        const check = store.checkForVRCXUpdate();
        await flushPromises();
        await store.cancelUpdate();
        fail(new Error('cancelled'));
        await check;
        expect(mocks.toast.error).not.toHaveBeenCalled();
    });
});
