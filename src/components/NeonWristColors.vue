<template>
    <div class="nwc">
        <div class="a-label">{{ t('view.wrist.colors') }}</div>
        <p class="a-note mb-2">{{ t('view.wrist.colors_note') }}</p>
        <div class="flex flex-wrap items-center gap-2">
            <button
                v-for="p in ACCENT_PRESETS"
                :key="p.hex"
                type="button"
                class="nwc-sw"
                :class="{ on: mode === 'accent' && accent === p.hex }"
                :style="{ background: p.hex }"
                :aria-label="p.name"
                @click="pick(p)"></button>
            <button
                type="button"
                class="nwc-sw nwc-rainbow"
                :class="{ on: mode === 'rainbow' }"
                :aria-label="t('view.wrist.rainbow')"
                @click="setPaletteMode('rainbow')"></button>
            <button
                type="button"
                class="nwc-sw nwc-custom"
                :class="{ on: mode === 'custom' }"
                :style="{ background: customGradient }"
                :aria-label="t('view.wrist.custom_gradient')"
                @click="setPaletteMode('custom')"></button>
        </div>
        <div class="nwc-name">{{ currentName }}</div>
        <div v-if="mode === 'custom'" class="nwc-pick mt-2">
            <label v-for="(c, i) in customColors" :key="i" class="nwc-col">
                <input type="color" :value="c" @input="(e) => setCustomColor(i, e.target.value)" />
                <span>{{ i + 1 }}</span>
            </label>
        </div>
    </div>
</template>

<script setup>
    import { computed } from 'vue';
    import { useI18n } from 'vue-i18n';

    import { ACCENT_PRESETS, accent, setAccent } from '../services/auroraAccent';
    import { customColors, customPalette, rainbowTheme, setCustomColor, setPaletteMode } from '../services/neonVrStyle';

    const { t } = useI18n();
    const mode = computed(() => (customPalette.value ? 'custom' : rainbowTheme.value ? 'rainbow' : 'accent'));
    const customGradient = computed(() => `linear-gradient(135deg, ${customColors.value.join(', ')})`);
    const currentName = computed(() => {
        if (mode.value === 'rainbow') return t('view.wrist.rainbow');
        if (mode.value === 'custom') return t('view.wrist.custom_gradient');
        return ACCENT_PRESETS.find((p) => p.hex === accent.value)?.name || accent.value;
    });

    function pick(p) {
        setAccent(p.hex);
        setPaletteMode('accent');
    }
</script>

<style scoped>
    .nwc-sw {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        border: 2px solid transparent;
        box-shadow: none;
    }
    .nwc-sw.on {
        border-color: var(--foreground);
    }
    .nwc-rainbow {
        background: conic-gradient(#ff2b6d, #ffe600, #2bff88, #2b9bff, #b22bff, #ff2b6d);
    }
    .nwc-name {
        margin-top: 6px;
        font-size: 12px;
        opacity: 0.7;
    }
    .nwc-pick {
        display: flex;
        gap: 10px;
    }
    .nwc-col {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        font-size: 11px;
        opacity: 0.9;
    }
    .nwc-col input {
        width: 38px;
        height: 30px;
        padding: 0;
        border: 0;
        background: none;
    }
</style>
