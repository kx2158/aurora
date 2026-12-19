<template>
    <section class="a-card">
        <h2 class="a-h2">{{ t('view.week.title') }}</h2>
        <p class="a-note mb-3">{{ t('view.week.desc') }}</p>

        <label class="a-row">
            <input type="checkbox" :checked="weekState.on" @change="(e) => setWeekOn(e.target.checked)" />
            <span>{{ t('view.week.on') }}</span>
        </label>

        <div class="a-label mt-3">{{ t('view.week.token') }}</div>
        <div class="flex gap-2">
            <input
                v-model="token"
                type="password"
                autocomplete="off"
                class="a-input flex-1"
                :placeholder="weekState.hasToken ? t('view.week.token_saved') : 'github_pat_...'" />
            <button type="button" class="a-chip" :disabled="!token.trim()" @click="saveToken">{{ t('view.week.save') }}</button>
        </div>
        <p class="a-note mt-1">{{ t('view.week.token_note') }}</p>

        <p class="a-note mt-3">{{ statusText }}</p>
        <div v-if="weekState.url" class="mt-2">
            <div class="a-label">{{ t('view.week.link') }}</div>
            <div class="flex gap-2">
                <input class="a-input flex-1" readonly :value="weekState.url" @focus="(e) => e.target.select()" />
                <button type="button" class="a-chip" @click="copy">{{ copied ? t('view.week.copied') : t('view.week.copy') }}</button>
            </div>
            <p class="a-note mt-1">{{ t('view.week.link_note') }}</p>
        </div>
    </section>
</template>

<script setup>
    import { computed, ref } from 'vue';
    import { useI18n } from 'vue-i18n';

    import { publishWeekNow, setWeekOn, setWeekToken, weekState } from '../services/auroraWeekPublish';

    const { t } = useI18n();
    const token = ref('');
    const copied = ref(false);

    const statusText = computed(() => {
        const s = weekState.value;
        if (s.status === 'ok') return t('view.week.ok', { hours: s.total, time: new Date(s.last).toLocaleTimeString() });
        return t('view.week.s_' + String(s.status).replace('-', '_'));
    });

    async function saveToken() {
        await setWeekToken(token.value);
        token.value = '';
        if (weekState.value.on) publishWeekNow();
    }

    async function copy() {
        try {
            await navigator.clipboard.writeText(weekState.value.url);
            copied.value = true;
            setTimeout(() => (copied.value = false), 1500);
        } catch {
            // select the text instead
        }
    }
</script>
