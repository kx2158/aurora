<template>
    <section class="a-card">
        <h2 class="a-h2">{{ t('view.neon.requests_vr') }}</h2>
        <label class="a-row mt-2">
            <input type="checkbox" :checked="pendingRequestAlert" @change="(e) => setPendingRequestAlert(e.target.checked)" />
            <span>{{ t('view.wrist.watcher') }}</span>
        </label>
        <label class="a-row mt-2" :class="{ 'opacity-50': !pendingRequestAlert }">
            <input
                type="checkbox"
                :checked="pendingRequestPanel"
                :disabled="!pendingRequestAlert"
                @change="(e) => setPendingRequestPanel(e.target.checked)" />
            <span>{{ t('view.wrist.hud_on') }}</span>
        </label>
        <p class="a-note">{{ t('view.wrist.hud_note') }}</p>
        <div v-if="pendingRequestAlert && pendingRequestPanel" class="wrist-grid mt-2">
            <button
                v-for="h in HUD_LAYOUTS"
                :key="h.id"
                type="button"
                class="a-chip wrist-pick"
                :class="{ on: hudLayout === h.id }"
                @click="setHudLayout(h.id)">
                <NeonHudPreview :layout="h.id" />
                <strong>{{ h.name }}</strong>
                <small>{{ h.note }}</small>
            </button>
        </div>

        <details class="mt-5">
            <summary class="a-label cursor-pointer">{{ t('view.neon.wrist_classic_menus') }}</summary>
        <div class="wrist-grid">
            <button
                v-for="s in menuStyles"
                :key="'m-' + s.id"
                type="button"
                class="a-chip wrist-pick"
                :class="{ on: menuStyle === s.id }"
                @click="setMenuStyle(s.id)">
                <NeonWristPreview :variant="s.id" kind="menu" :size="150" />
                <strong>{{ s.name }}</strong>
            </button>
        </div>

            <NeonWristColors class="mt-4" />
        </details>

        <details class="mt-4">
            <summary class="a-label cursor-pointer">{{ t('view.wrist.pointer') }}</summary>
            <p class="a-note mb-2">{{ t('view.wrist.pointer_note') }}</p>
            <div class="wrist-grid">
                <button
                    v-for="p in POINTER_MODES"
                    :key="p.id"
                    type="button"
                    class="a-chip wrist-pick"
                    :class="{ on: pointerMode === p.id }"
                    @click="setPointerMode(p.id)">
                    <strong>{{ p.name }}</strong>
                </button>
            </div>
        </details>
    </section>
</template>

<script setup>
    import { useI18n } from 'vue-i18n';

    import NeonHudPreview from './NeonHudPreview.vue';
    import NeonWristColors from './NeonWristColors.vue';
    import NeonWristPreview from './NeonWristPreview.vue';
    import {
        HUD_LAYOUTS,
        MENU_ONLY,
        POINTER_MODES,
        WATCH_ONLY,
        WRIST_STYLES,
        hudLayout,
        loadVrStyle,
        menuStyle,
        pointerMode,
        setHudLayout,
        setMenuStyle,
        setPointerMode
    } from '../services/neonVrStyle';
    import {
        ensurePendingRequestSetting,
        loadPendingRequestPanel,
        pendingRequestAlert,
        pendingRequestPanel,
        setPendingRequestAlert,
        setPendingRequestPanel
    } from '../services/pendingRequests';

    const { t } = useI18n();
    // the cute watch faces have no menu of their own
    const menuStyles = WRIST_STYLES.filter((s) => !WATCH_ONLY.includes(s.id) && !MENU_ONLY.includes(s.id));
    loadVrStyle();
    loadPendingRequestPanel();
    ensurePendingRequestSetting();
</script>

<style scoped>
    .wrist-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
        gap: 8px;
    }
    .wrist-pick {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 2px;
        height: auto;
        padding: 10px 12px;
        text-align: left;
    }
    .wrist-pick small {
        opacity: 0.65;
        font-size: 11px;
        white-space: normal;
    }
</style>
