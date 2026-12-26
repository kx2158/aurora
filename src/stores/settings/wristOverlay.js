import { defineStore } from 'pinia';
import { ref } from 'vue';

import { useSharedFeedStore } from '../sharedFeed';

import configRepository from '../../services/config';

/** When the VR overlay runs, and what it leaves out. How the wrist looks is in services/neonVrStyle.js. */
export const useWristOverlaySettingsStore = defineStore('WristOverlaySettings', () => {
    const sharedFeed = useSharedFeedStore();

    const hidePrivateFromFeed = ref(false);
    const openVRAlways = ref(false);

    async function initWristOverlaySettings() {
        [hidePrivateFromFeed.value, openVRAlways.value] = await Promise.all([
            configRepository.getBool('VRCX_hidePrivateFromFeed', false),
            configRepository.getBool('openVRAlways', false)
        ]);
    }

    function setHidePrivateFromFeed() {
        hidePrivateFromFeed.value = !hidePrivateFromFeed.value;
        configRepository.setBool('VRCX_hidePrivateFromFeed', hidePrivateFromFeed.value);
        sharedFeed.loadSharedFeed();
    }
    function setOpenVRAlways() {
        openVRAlways.value = !openVRAlways.value;
        configRepository.setBool('openVRAlways', openVRAlways.value);
    }

    initWristOverlaySettings();

    return { hidePrivateFromFeed, openVRAlways, setHidePrivateFromFeed, setOpenVRAlways };
});
