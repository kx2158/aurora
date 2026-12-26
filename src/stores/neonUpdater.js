import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { toast } from 'vue-sonner';
import { useI18n } from 'vue-i18n';

import { logWebRequest } from '../services/appConfig';
import { branches } from '../shared/constants';
import { FORK } from '../shared/constants/fork';
import { changeLogRemoveLinks } from '../shared/utils';

import configRepository from '../services/config';

import * as workerTimers from 'worker-timers';

const AUTO_UPDATE_OPTIONS = ['Off', 'Notify', 'Auto Download'];

export const useNeonUpdaterStore = defineStore('VRCXUpdater', () => {
    const { t } = useI18n();

    const arch = ref('x64');
    const noUpdater = ref(false);
    const isMacOS = computed(() => navigator.platform.includes('Mac'));

    const appVersion = ref('');
    const autoUpdateNeon = ref('Auto Download');
    const latestAppVersion = ref('');
    const branch = ref('Stable');
    const neonId = ref('');
    const checkingForNeonUpdate = ref(false);
    const UpdateDialog = ref({
        visible: false,
        updatePending: false,
        updatePendingIsLatest: false,
        release: '',
        releases: []
    });
    const changeLogDialog = ref({
        visible: false,
        buildName: '',
        changeLog: ''
    });
    const pendingNeonUpdate = ref(false);
    const pendingNeonInstall = ref('');
    const updateInProgress = ref(false);
    const updateProgress = ref(0);
    let updateCancelled = false;

    async function initNeonUpdaterSettings() {
        if (LINUX) {
            arch.value = await window.electron.getArch();
            noUpdater.value = await window.electron.getNoUpdater();
            console.log('Architecture:', arch.value);
        }
        if (isMacOS.value) {
            noUpdater.value = true;
        }
        if (!FORK.updaterEnabled) {
            // personal fork: never contact the original update server
            noUpdater.value = true;
        }

        const VRCX_id = await configRepository.getString('VRCX_id', '');

        // Neon keeps itself up to date unless that was changed in Neon itself. A choice made in VRCX does not count.
        const chosen = await configRepository.getString('Neon_autoUpdate', 'Auto Download');
        autoUpdateNeon.value = AUTO_UPDATE_OPTIONS.includes(chosen) ? chosen : 'Auto Download';
        if (noUpdater.value) {
            autoUpdateNeon.value = 'Off';
        }

        appVersion.value = await AppApi.GetVersion();
        neonId.value = VRCX_id;

        await initBranch();
        await loadNeonId();

        if (autoUpdateNeon.value !== 'Off') {
            await checkForNeonUpdate();
        }
    }

    const currentVersion = computed(() => appVersion.value.replace(' (Linux)', ''));

    /**
     * @param {string} value
     */
    async function setAutoUpdateNeon(value) {
        if (value === 'Off') {
            pendingNeonUpdate.value = false;
        }
        autoUpdateNeon.value = value;
        await configRepository.setString('VRCX_autoUpdateVRCX', value);
        await configRepository.setString('Neon_autoUpdate', value);
    }
    /**
     * @param {string} value
     */
    function setLatestAppVersion(value) {
        latestAppVersion.value = value;
    }
    /**
     * @param {string} value
     */
    function setBranch(value) {
        branch.value = value;
        configRepository.setString('VRCX_branch', value);
    }

    /** The kind of build that is running. Looking at the other tab in the update dialog does not change it. */
    function installedBranch() {
        return currentVersion.value.includes('Nightly') ? 'Nightly' : 'Stable';
    }

    async function initBranch() {
        if (!appVersion.value) {
            return;
        }
        branch.value = installedBranch();
        await configRepository.setString('VRCX_branch', branch.value);
    }

    async function loadNeonId() {
        if (!neonId.value) {
            neonId.value = crypto.randomUUID();
            await configRepository.setString('VRCX_id', neonId.value);
        }
    }
    /**
     * Compares version numbers like "Neon 2026.10.31.7" and "Neon 2026.09.16" by their numbers only.
     * @param {string} a
     * @param {string} b
     * @returns {boolean} true when a is newer than b
     */
    function isNewerVersion(a, b) {
        const nums = (v) => (String(v).match(/\d+/g) || []).slice(0, 4).map(Number); // not the digits of a nightly's git hash
        const x = nums(a);
        const y = nums(b);
        for (let i = 0; i < Math.max(x.length, y.length); i++) {
            const d = (x[i] || 0) - (y[i] || 0);
            if (d !== 0) {
                return d > 0;
            }
        }
        return false;
    }
    function getAssetOfInterest(assets) {
        let downloadUrl = '';
        let hashString = '';
        let size = 0;
        for (const asset of assets) {
            if (asset.state !== 'uploaded') {
                continue;
            }
            if (
                WINDOWS &&
                (asset.name.endsWith('Setup_x64.exe') || asset.name.endsWith('Setup.exe')) &&
                (asset.content_type === 'application/x-msdownload' ||
                    asset.content_type === 'application/x-msdos-program')
            ) {
                downloadUrl = asset.browser_download_url;
                if (asset.digest && asset.digest.startsWith('sha256:')) {
                    hashString = asset.digest.replace('sha256:', '');
                }
                size = asset.size;
                break;
            }
            if (
                LINUX &&
                asset.name.endsWith(`${arch.value}.AppImage`) &&
                asset.content_type === 'application/octet-stream'
            ) {
                downloadUrl = asset.browser_download_url;
                if (asset.digest && asset.digest.startsWith('sha256:')) {
                    hashString = asset.digest.replace('sha256:', '');
                }
                size = asset.size;
                break;
            }
        }
        return { downloadUrl, hashString, size };
    }
    async function checkForNeonUpdate() {
        if (!FORK.updaterEnabled) {
            return false;
        }
        if (
            !currentVersion.value ||
            currentVersion.value === 'Neon Nightly Build' ||
            currentVersion.value === 'Neon Build'
        ) {
            // ignore custom builds
            return false;
        }
        const url = branches[installedBranch()].urlLatest;
        checkingForNeonUpdate.value = true;
        let response;
        let json;
        try {
            response = await webApiService.execute({
                url,
                method: 'GET',
                headers: {
                    Accept: 'application/vnd.github+json'
                }
            });
            json = JSON.parse(response.data);
        } catch (error) {
            console.error('Failed to check for an update', error);
            return false;
        } finally {
            checkingForNeonUpdate.value = false;
        }
        if (response.status !== 200) {
            toast.error(
                t('message.vrcx_updater.failed', {
                    message: `${response.status} ${response.data}`
                })
            );
            return false;
        }
        pendingNeonUpdate.value = false;
        logWebRequest('[EXTERNAL GET]', url, `(${response.status})`, json);
        // nightly: the newest of everything, so a stable release that is newer wins too
        if (Array.isArray(json)) {
            json = json.filter((r) => !r.draft && r.assets?.length).reduce((a, b) => (!a || isNewerVersion(b.name, a.name) ? b : a), null);
        }
        if (json === Object(json) && json.name && json.published_at) {
            changeLogDialog.value.buildName = json.name;
            changeLogDialog.value.changeLog = changeLogRemoveLinks(json.body);
            const releaseName = json.name;
            setLatestAppVersion(releaseName);
            UpdateDialog.value.updatePendingIsLatest = false;
            if (autoUpdateNeon.value === 'Off') {
                return true;
            }
            if (releaseName === pendingNeonInstall.value) {
                // update already downloaded
                UpdateDialog.value.updatePendingIsLatest = true;
            } else if (isNewerVersion(releaseName, currentVersion.value)) {
                const { downloadUrl, hashString, size } = getAssetOfInterest(json.assets);
                if (!downloadUrl) {
                    return true;
                }
                pendingNeonUpdate.value = true;
                if (autoUpdateNeon.value === 'Auto Download') {
                    await downloadNeonUpdate(downloadUrl, hashString, size, releaseName);
                }
            }
            return true;
        }
        return false;
    }
    async function showNeonUpdateDialog() {
        const D = UpdateDialog.value;
        D.visible = true;
        D.updatePendingIsLatest = false;
        D.updatePending = await AppApi.CheckForUpdateExe();
        if (updateInProgress.value) {
            return;
        }
        await loadBranchVersions();
    }

    async function loadBranchVersions() {
        if (!FORK.updaterEnabled) {
            return;
        }
        const D = UpdateDialog.value;
        const url = branches[branch.value].urlReleases;
        checkingForNeonUpdate.value = true;
        let response;
        let json;
        try {
            response = await webApiService.execute({
                url,
                method: 'GET',
                headers: {
                    Accept: 'application/vnd.github+json'
                }
            });
            json = JSON.parse(response.data);
        } catch (error) {
            console.error('Failed to check for an update', error);
            return;
        } finally {
            checkingForNeonUpdate.value = false;
        }
        if (response.status !== 200) {
            toast.error(
                t('message.vrcx_updater.failed', {
                    message: `${response.status} ${response.data}`
                })
            );
            return;
        }
        logWebRequest('[EXTERNAL GET]', url, `(${response.status})`, json);
        const releases = [];
        if (typeof json !== 'object' || json.message) {
            toast.error(
                t('message.vrcx_updater.failed', {
                    message: json.message
                })
            );
            return;
        }
        for (const release of json) {
            if (release.prerelease && branch.value !== 'Nightly') {
                continue;
            }
            // only what can be installed: a real installer (not the UI patch) and not older than this version,
            // the native side refuses to go back
            if (
                getAssetOfInterest(release.assets).downloadUrl &&
                !isNewerVersion(currentVersion.value, release.name)
            ) {
                releases.push(release);
            }
        }
        D.releases = releases;
        D.release = releases[0]?.name ?? '';
        UpdateDialog.value.updatePendingIsLatest = false;
        if (D.release === pendingNeonInstall.value) {
            // update already downloaded and latest version
            UpdateDialog.value.updatePendingIsLatest = true;
        }
        setBranch(branch.value);
    }
    async function downloadNeonUpdate(downloadUrl, hashString, size, releaseName) {
        if (updateInProgress.value) {
            return;
        }
        try {
            updateInProgress.value = true;
            updateCancelled = false;
            await downloadFileProgress();
            await AppApi.DownloadUpdate(downloadUrl, hashString, size);
            pendingNeonInstall.value = releaseName;
            if (!LINUX) {
                // install on the spot, silently, no restart prompt
                await AppApi.InstallUpdateNow();
            }
        } catch (err) {
            if (!updateCancelled) {
                console.error(err);
                toast.error(`${t('message.vrcx_updater.failed_install')} ${err}`);
            }
        } finally {
            updateInProgress.value = false;
            updateProgress.value = 0;
        }
    }
    async function downloadFileProgress() {
        updateProgress.value = await AppApi.CheckUpdateProgress();
        if (updateInProgress.value) {
            workerTimers.setTimeout(() => downloadFileProgress(), 150);
        }
    }
    function installNeonUpdate() {
        for (const release of UpdateDialog.value.releases) {
            if (release.name !== UpdateDialog.value.release) {
                continue;
            }
            const { downloadUrl, hashString, size } = getAssetOfInterest(release.assets);
            if (!downloadUrl) {
                return;
            }
            const releaseName = release.name;
            downloadNeonUpdate(downloadUrl, hashString, size, releaseName);
            break;
        }
    }
    async function showChangeLogDialog(options = {}) {
        const { prefetch = false } = options;

        if (prefetch) {
            const loaded = await ensureChangeLogReady();
            if (!loaded) {
                return { shown: false, checkedForUpdates: true };
            }
            changeLogDialog.value.visible = true;
            return { shown: true, checkedForUpdates: true };
        }

        changeLogDialog.value.visible = true;
        void ensureChangeLogReady();
        return { shown: true, checkedForUpdates: true };
    }

    async function ensureChangeLogReady() {
        if (changeLogDialog.value.buildName && changeLogDialog.value.changeLog) {
            return true;
        }
        return checkForNeonUpdate();
    }
    function restartNeon(isUpgrade) {
        if (!LINUX) {
            AppApi.RestartApplication(isUpgrade);
        } else {
            window.electron.restartApp();
        }
    }
    function updateProgressText() {
        if (updateProgress.value === 100) {
            return t('message.vrcx_updater.checking_hash');
        }
        return `${updateProgress.value}%`;
    }
    async function cancelUpdate() {
        updateCancelled = true;
        await AppApi.CancelUpdate();
        updateInProgress.value = false;
        updateProgress.value = 0;
    }

    initNeonUpdaterSettings();

    return {
        appVersion,
        autoUpdateNeon,
        latestAppVersion,
        branch,
        currentVersion,
        neonId,
        checkingForNeonUpdate,
        UpdateDialog,
        changeLogDialog,
        pendingNeonUpdate,
        pendingNeonInstall,
        updateInProgress,
        updateProgress,
        noUpdater,

        setAutoUpdateNeon,
        setBranch,

        checkForNeonUpdate,
        loadBranchVersions,
        installNeonUpdate,
        showNeonUpdateDialog,
        showChangeLogDialog,
        restartNeon,
        updateProgressText,
        cancelUpdate
    };
});
