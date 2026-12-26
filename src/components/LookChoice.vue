<template>
    <div class="lc" role="group" :aria-label="t('view.neon.look_style')">
        <button v-for="s in LOOK_STYLES" :key="s" type="button" :class="['is-' + s, { on: look.style === s }]" :aria-pressed="look.style === s" @click="look.style = s">
            <span class="lc-pic" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
            <b>{{ t('view.neon.look_styles.' + s) }}</b>
            <small>{{ t('view.neon.look_styles.' + s + '_what') }}</small>
        </button>
    </div>
</template>

<script setup>
    /** Tiles or lines: the choice that changes the whole app. It shows at once behind the picker. */
    import { useI18n } from 'vue-i18n';

    import { look, LOOK_STYLES } from '../services/neonLook';

    const { t } = useI18n();
</script>

<style scoped>
    .lc {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
    }
    .lc button {
        padding: 10px 10px 12px;
        border: 2px solid var(--border);
        border-radius: 16px;
        text-align: left;
    }
    .lc button:not(.on):hover {
        border-color: var(--input);
    }
    .lc .on {
        border-color: var(--foreground);
    }
    .lc b,
    .lc small {
        display: block;
        padding: 0 4px;
        line-height: 1.3;
    }
    .lc b {
        margin-top: 10px;
        font-size: 1.05rem;
        font-weight: 600;
    }
    .lc small {
        color: var(--muted-foreground);
        font-size: 0.92rem;
    }
    .lc-pic {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        grid-template-rows: repeat(4, 1fr);
        gap: 5px;
        height: 118px;
        padding: 9px;
        border-radius: 9px;
        background:
            radial-gradient(60% 70% at 80% 108%, color-mix(in srgb, var(--look-1) 45%, transparent), transparent),
            radial-gradient(60% 70% at 20% 112%, color-mix(in srgb, var(--look-2) 45%, transparent), transparent),
            var(--background);
        box-shadow: inset 0 0 0 1px var(--border);
    }
    .lc-pic i {
        border-radius: 5px;
        background: color-mix(in srgb, var(--foreground) 13%, transparent);
    }
    .lc-pic i:nth-child(1) {
        grid-row: span 3;
        background: linear-gradient(160deg, var(--look-2), var(--look-1));
    }
    .lc-pic i:nth-child(2) {
        grid-row: span 2;
    }
    .lc-pic i:nth-child(3) {
        grid-row: span 3;
    }
    .lc-pic i:nth-child(4) {
        grid-row: span 2;
    }
    .is-lines .lc-pic {
        column-gap: 11px;
    }
    .is-lines .lc-pic i {
        border-top: 2px solid var(--foreground);
        border-radius: 0;
        background: none;
    }
    .is-lines .lc-pic i:nth-child(1) {
        border: 0;
        background: linear-gradient(160deg, var(--look-2), var(--look-1));
    }
</style>
