<template>
    <div class="a-page">
        <div class="a-page-inner">
            <header class="flex items-center gap-3">
                <h1 class="a-title mr-auto">{{ t('nav_aurora.look') }}</h1>
                <button type="button" class="a-btn min-h-10 px-4 font-semibold" @click="resetLook">{{ t('view.neon.start_over') }}</button>
            </header>
            <p v-if="!onGlass" class="a-card">
                {{ t('view.neon.look_other_theme') }}
                <button type="button" class="a-btn ml-2" @click="setThemeMode('system')">{{ t('view.neon.look_use') }}</button>
            </p>
            <section class="a-card">
                <h2 class="lk-h">{{ t('view.neon.look_style') }}</h2>
                <LookChoice />
            </section>
            <div class="lk">
                <section class="a-card">
                    <h2 class="lk-h">{{ t('view.neon.look_colors') }}</h2>
                    <button v-for="p in PALETTES" :key="p.id" type="button" class="lk-pal" :class="{ on: look.palette === p.id }" :aria-pressed="look.palette === p.id" @click="look.palette = p.id">
                        <span aria-hidden="true" :style="{ background: swatch(p) }"></span>
                        <span>
                            <b>{{ p.name }}</b>
                            <small>{{ t('view.neon.palette.' + p.id) }}</small>
                        </span>
                    </button>
                    <div v-if="look.palette === 'own'" class="lk-own">
                        <input v-for="(c, i) in look.own" :key="i" type="color" :value="c" :aria-label="t('view.neon.look_color_n', { n: i + 1 })" @input="(e) => (look.own[i] = e.target.value)" />
                    </div>
                </section>
                <section class="a-card lk-rows">
                    <SegRow :label="t('view.neon.look_day')" :options="days" :model-value="day" @update:model-value="setThemeMode" />
                    <SegRow v-for="k in Object.keys(LOOK_OPTIONS)" :key="k" v-model="look[k]" :label="t(`view.neon.look.${k}`)" :options="LOOK_OPTIONS[k].map((id) => ({ id, name: t(`view.neon.look_${k}.${id}`) }))" />
                </section>
            </div>
        </div>
    </div>
</template>

<script setup>
    import { computed } from 'vue';
    import { storeToRefs } from 'pinia';
    import { useI18n } from 'vue-i18n';

    import { LOOK_OPTIONS, look, lookColors, PALETTES, resetLook } from '../../services/neonLook';
    import LookChoice from '../../components/LookChoice.vue';
    import SegRow from '../../components/SegRow.vue';
    import { useAppearanceSettingsStore } from '../../stores';

    const { t } = useI18n();
    const appearance = useAppearanceSettingsStore();
    const { themeMode } = storeToRefs(appearance);
    const { setThemeMode } = appearance;

    const days = computed(() => ['system', 'glass', 'glassdark'].map((id) => ({ id, name: t('view.neon.look_day_' + id) })));
    const onGlass = computed(() => days.value.some((d) => d.id === themeMode.value));
    const day = computed(() => (onGlass.value ? themeMode.value : ''));
    function swatch(p) {
        const [a, b, c] = p.colors || lookColors({ palette: p.id, own: look.own });
        return `linear-gradient(100deg, ${a}, ${b} 48%, ${c})`;
    }
</script>

<style scoped>
    .lk {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
        gap: 16px;
        align-items: start;
    }
    .lk-h {
        margin-bottom: 10px;
        font-size: 1.15rem;
        font-weight: 600;
    }
    .lk-pal {
        display: flex;
        align-items: center;
        gap: 15px;
        width: 100%;
        min-height: 64px;
        padding: 8px 12px;
        border-radius: calc(var(--radius) + 2px);
        text-align: left;
    }
    .lk-pal:hover:not(.on) {
        background: var(--accent);
    }
    .lk-pal.on {
        background: var(--foreground);
        color: var(--primary-foreground);
    }
    .lk-pal > span:first-child {
        flex: none;
        width: 84px;
        height: 44px;
        border-radius: 22px;
    }
    .lk-pal b,
    .lk-pal small {
        display: block;
        line-height: 1.25;
    }
    .lk-pal b {
        font-size: 1.05rem;
        font-weight: 600;
    }
    .lk-pal small {
        font-size: 0.92rem;
    }
    .lk-own {
        display: flex;
        gap: 10px;
        padding: 12px 12px 4px;
    }
    .lk-own input {
        flex: 1;
        min-width: 0;
        height: 44px;
        cursor: pointer;
    }
    .lk-rows {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }
</style>
