import { defineStore } from 'pinia';
import { watch } from 'vue';

import { isRpcWorld } from '../shared/utils';
import { useAdvancedSettingsStore } from './settings/advanced';
import { useAppearanceSettingsStore } from './settings/appearance';
import { useFriendStore } from './friend';
import { useGameLogStore } from './gameLog';
import { useGameStore } from './game';
import { useLocationStore } from './location';
import { useNotificationsSettingsStore } from './settings/notifications';
import { usePhotonStore } from './photon';
import { useSharedFeedStore } from './sharedFeed';
import { useUserStore } from './user';
import { useWristOverlaySettingsStore } from './settings/wristOverlay';
import { loadVrStyle, pointerMode, rightWatch, watchLook, wristMenu } from '../services/neonVrStyle';
import { ensurePendingRequestSetting, loadPendingRequestPanel, pendingRequestAlert, pendingRequestPanel } from '../services/pendingRequests';
import { watchState } from '../services/watchState';

export const useVrStore = defineStore('Vr', () => {
    const friendStore = useFriendStore();
    const advancedSettingsStore = useAdvancedSettingsStore();
    const wristOverlaySettingsStore = useWristOverlaySettingsStore();
    const locationStore = useLocationStore();
    const notificationsSettingsStore = useNotificationsSettingsStore();
    const photonStore = usePhotonStore();
    const appearanceSettingsStore = useAppearanceSettingsStore();
    const gameStore = useGameStore();
    const gameLogStore = useGameLogStore();
    const userStore = useUserStore();
    const sharedFeedStore = useSharedFeedStore();

    watch(
        () => watchState.isFriendsLoaded,
        (isFriendsLoaded) => {
            if (isFriendsLoaded) {
                vrInit();
            }
        },
        { flush: 'sync' }
    );

    // also runs from CEF C# on overlay browser startup
    function vrInit() {
        updateVRConfigVars();
        updateVRLastLocation();
        updateVrNowPlaying();
        // run these methods again to send data to the overlay
        sharedFeedStore.sendSharedFeed();
        friendStore.updateOnlineFriendCounter(true); // force an update
    }

    async function saveOpenVROption() {
        updateVRConfigVars();
        updateVRLastLocation();
        AppApi.ExecuteVrOverlayFunction('notyClear', '');
        updateOpenVR();
    }

    function updateVrNowPlaying() {
        const json = JSON.stringify(gameLogStore.nowPlaying);
        AppApi.ExecuteVrOverlayFunction('nowPlayingUpdate', json);
    }

    function updateVRLastLocation() {
        let progressPie = false;
        if (advancedSettingsStore.progressPie) {
            progressPie = true;
            if (advancedSettingsStore.progressPieFilter) {
                if (!isRpcWorld(locationStore.lastLocation.location)) {
                    progressPie = false;
                }
            }
        }
        let onlineFor = null;
        if (!wristOverlaySettingsStore.hideUptimeFromFeed) {
            onlineFor = userStore.currentUser.$online_for;
        }
        const lastLocation = {
            date: locationStore.lastLocation.date,
            location: locationStore.lastLocation.location,
            name: locationStore.lastLocation.name,
            playerList: Array.from(locationStore.lastLocation.playerList.values()),
            friendList: Array.from(locationStore.lastLocation.friendList.values()),
            progressPie,
            onlineFor
        };
        const json = JSON.stringify(lastLocation);
        AppApi.ExecuteVrOverlayFunction('lastLocationUpdate', json);
    }

    function updateVRConfigVars() {
        let notificationTheme = 'relax';
        if (appearanceSettingsStore.isDarkMode) {
            notificationTheme = 'sunset';
        }

        /**
         * @typedef {object} VrConfigVarsPayload
         * @property {boolean} overlayNotifications
         * @property {boolean} hideDevicesFromFeed
         * @property {boolean} vrOverlayCpuUsage
         * @property {boolean} minimalFeed
         * @property {string} notificationPosition
         * @property {number} notificationTimeout
         * @property {number} photonOverlayMessageTimeout
         * @property {string} notificationTheme
         * @property {boolean} backgroundEnabled
         * @property {boolean} dtHour12
         * @property {boolean} pcUptimeOnFeed
         * @property {string} appLanguage
         * @property {number} notificationOpacity
         * @property {boolean} isWristDisabled
         */

        /** @type {VrConfigVarsPayload} */
        const VRConfigVars = {
            overlayNotifications: notificationsSettingsStore.overlayNotifications,
            hideDevicesFromFeed: wristOverlaySettingsStore.hideDevicesFromFeed,
            vrOverlayCpuUsage: wristOverlaySettingsStore.vrOverlayCpuUsage,
            minimalFeed: wristOverlaySettingsStore.minimalFeed,
            notificationPosition: notificationsSettingsStore.notificationPosition,
            notificationTimeout: notificationsSettingsStore.notificationTimeout,
            photonOverlayMessageTimeout: photonStore.photonOverlayMessageTimeout,
            notificationTheme,
            backgroundEnabled: wristOverlaySettingsStore.vrBackgroundEnabled,
            dtHour12: appearanceSettingsStore.dtHour12,
            pcUptimeOnFeed: wristOverlaySettingsStore.pcUptimeOnFeed,
            appLanguage: appearanceSettingsStore.appLanguage,
            notificationOpacity: advancedSettingsStore.notificationOpacity,
            isWristDisabled: wristOverlaySettingsStore.overlayWrist === false
        };

        /** @type {string} */
        const json = JSON.stringify(VRConfigVars);
        AppApi.ExecuteVrOverlayFunction('configUpdate', json);
    }

    function updateOpenVR() {
        let newState = {
            active: false,
            hmdOverlay: false,
            wristOverlay: false,
            menuButton: false,
            overlayHand: 0
        };
        if (
            gameStore.isSteamVRRunning &&
            notificationsSettingsStore.openVR &&
            ((gameStore.isGameRunning && !gameStore.isGameNoVR) || wristOverlaySettingsStore.openVRAlways)
        ) {
            let hmdOverlay = false;
            if (
                notificationsSettingsStore.overlayNotifications ||
                advancedSettingsStore.progressPie ||
                photonStore.photonEventOverlay ||
                photonStore.timeoutHudOverlay
            ) {
                hmdOverlay = true;
            }
            newState = {
                active: true,
                hmdOverlay,
                // the Y menu needs the wrist overlay even when the feed wrist is switched off
                wristOverlay: wristOverlaySettingsStore.overlayWrist || wristMenu.value,
                menuButton: wristOverlaySettingsStore.overlaybutton,
                overlayHand: parseInt(wristOverlaySettingsStore.overlayHand, 10)
            };
            if (!LINUX) {
                // Neon: the extra bits ride along with the hand number (1-2 hand, 4 Y menu, 8 clickable wrist, 16 request HUD)
                let flags = newState.overlayHand & 3;
                if (wristMenu.value) flags |= 4 | 8;
                if (pendingRequestPanel.value && pendingRequestAlert.value) flags |= 16;
                if (!rightWatch.value) flags |= 32;
                flags |= (pointerMode.value & 3) << 6;
                if (watchLook.value) flags |= 256;
                newState.overlayHand = flags;
            }
        }

        AppApi.SetVR(
            newState.active,
            newState.hmdOverlay,
            newState.wristOverlay,
            newState.menuButton,
            newState.overlayHand
        );
        if (!newState.active) {
            gameStore.setIsHmdAfk(false);
        }

        if (LINUX) {
            window.electron.updateVr(
                newState.active,
                newState.hmdOverlay,
                newState.wristOverlay,
                newState.menuButton,
                newState.overlayHand
            );

            vrInit(); // sometimes this runs before the overlay is ready
        }
    }

    // the Neon wrist and HUD switches change what the overlay host runs
    const syncOpenVR = () => {
        try {
            updateOpenVR();
        } catch {
            // the overlay host is not there (browser preview)
        }
    };
    Promise.all([loadVrStyle(), loadPendingRequestPanel(), ensurePendingRequestSetting()]).then(syncOpenVR);
    watch([() => notificationsSettingsStore.openVR, wristMenu, pendingRequestPanel, pendingRequestAlert, rightWatch, watchLook, pointerMode], syncOpenVR);

    return {
        vrInit,
        saveOpenVROption,
        updateVrNowPlaying,
        updateVRLastLocation,
        updateVRConfigVars,
        updateOpenVR
    };
});
