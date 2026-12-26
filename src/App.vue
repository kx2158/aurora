<template>
    <TooltipProvider>
        <NeonFlow></NeonFlow>
        <MacOSTitleBar></MacOSTitleBar>

        <div
            id="x-app"
            class="flex w-screen h-screen overflow-hidden cursor-default [&>.x-container]:pt-[15px]"
            :class="{ 'pt-7': isMacOS }">
            <RouterView></RouterView>
            <Toaster position="top-center" :theme="theme"></Toaster>

            <AlertDialogModal></AlertDialogModal>
            <OpenExternalLinkDialog></OpenExternalLinkDialog>
            <PromptDialogModal></PromptDialogModal>
            <OtpDialogModal></OtpDialogModal>
            <DatabaseUpgradeDialog></DatabaseUpgradeDialog>

            <UpdateDialog></UpdateDialog>
            <NeonLockScreen></NeonLockScreen>
            <NeonSplash></NeonSplash>
            <NeonFirstStart></NeonFirstStart>
        </div>
        <div id="x-dialog-portal" class="x-dialog-portal"></div>
    </TooltipProvider>
</template>

<script setup>
    import { computed, onBeforeMount, onMounted } from 'vue';

    import { addGameLogEvent, getGameLogTable } from './coordinators/gameLogCoordinator';
    import {
        runCheckVRChatDebugLoggingFlow,
        runUpdateIsGameRunningFlow,
        runUpdateIsHmdAfkFlow
    } from './coordinators/gameCoordinator';
    import { Toaster } from './components/ui/sonner';
    import { TooltipProvider } from './components/ui/tooltip';
    import { createGlobalStores } from './stores';
    import { initNoty } from './plugins/noty';
    import { initBadgeGuard } from './services/badgeGuard';
    import { initStealth } from './services/stealthMode';
    import { initChatbox } from './services/neonChatbox';
    import { initDevLock } from './services/devLock';
    import { initUnmuteCounter } from './services/unmuteCounter';
    import { initModules } from './services/neonModules';
    import { backupDatabase } from './services/neonBackup';
    import { initMusicMic, watchGameForMic } from './services/neonMusicMic';
    import { initCover, songChanged } from './services/neonCover';
    import { initLook } from './services/neonLook';
    import { initAccent } from './services/neonAccent';
    import { forgetOldAssistant } from './services/neonLegacy';
    import { initAlarms } from './services/neonAlarms';
    import { deskCommand, initVrBridge, neonCommand } from './services/neonVrBridge';
    import { initInstanceWatch } from './services/neonWatch';
    import { initIntegrations } from './services/neonIntegrations';

    import NeonLockScreen from './components/NeonLockScreen.vue';
    import NeonFirstStart from './components/NeonFirstStart.vue';
    import NeonFlow from './components/NeonFlow.vue';
    import NeonSplash from './components/NeonSplash.vue';
    import AlertDialogModal from './components/ui/alert-dialog/AlertDialogModal.vue';
    import DatabaseUpgradeDialog from './components/dialogs/DatabaseUpgradeDialog.vue';
    import MacOSTitleBar from './components/MacOSTitleBar.vue';
    import OpenExternalLinkDialog from './components/dialogs/OpenExternalLinkDialog.vue';
    import OtpDialogModal from './components/ui/dialog/OtpDialogModal.vue';
    import PromptDialogModal from './components/ui/dialog/PromptDialogModal.vue';
    import UpdateDialog from './components/dialogs/UpdateDialog.vue';

    import '@/styles/globals.css';

    console.log(`isLinux: ${LINUX}`);

    const isMacOS = computed(() => navigator.platform.includes('Mac'));

    const theme = computed(() => {
        return store.appearanceSettings.isDarkMode ? 'dark' : 'light';
    });

    initNoty();
    initChatbox();
    initUnmuteCounter();
    initModules();
    // let the styles pause decorative animations while Neon is hidden or not the window in use
    const markAway = () => document.documentElement.toggleAttribute('data-aura-away', document.hidden || !document.hasFocus());
    window.addEventListener('focus', markAway);
    window.addEventListener('blur', markAway);
    document.addEventListener('visibilitychange', markAway);
    markAway();
    initDevLock();
    initStealth();
    initBadgeGuard();
    initIntegrations();
    initAccent();
    initLook();
    initCover();
    initMusicMic();
    setTimeout(backupDatabase, 30000);
    setTimeout(forgetOldAssistant, 20000);
    initAlarms();
    initVrBridge();
    initInstanceWatch();

    const store = createGlobalStores();
    setTimeout(() => watchGameForMic(() => !!store.game?.isGameRunning), 4000);

    const coordinatorModules = import.meta.glob('./coordinators/*.js', { eager: true });
    const coordinators = Object.fromEntries(
        Object.entries(coordinatorModules).map(([path, module]) => [
            path.replace('./coordinators/', '').replace('Coordinator.js', ''),
            module
        ])
    );

    if (typeof window !== 'undefined') {
        window.$pinia = store;
        window.$coordinators = coordinators;
        window.$bridge = {
            updateIsGameRunning: runUpdateIsGameRunningFlow,
            updateIsHmdAfk: runUpdateIsHmdAfkFlow,
            neonCommand,
            deskCommand,
            songChanged,
            addGameLogEvent
        };
    }

    onBeforeMount(() => {
        store.updateLoop.updateLoop();
    });

    onMounted(async () => {
        if (await store.vrcx.waitForDatabaseInit()) {
            getGameLogTable();
            await store.auth.migrateStoredUsers();
            store.auth.autoLoginAfterMounted();
            store.vrcx.checkAutoBackupRestoreVrcRegistry();
        }

        runCheckVRChatDebugLoggingFlow();
    });
</script>
