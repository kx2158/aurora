<template>
    <div v-if="open" class="fs" role="dialog" aria-modal="true" :aria-label="t('view.neon.first_title')">
        <div v-if="onlyLook" class="fs-box fs-small">
            <section class="fs-pick">
                <h1>{{ t('view.neon.look_new') }}</h1>
                <p>{{ t('view.neon.look_new_sub') }}</p>
                <LookChoice class="fs-look" />
                <SegRow :label="t('view.neon.look_day')" :options="days" :model-value="themeMode" class="mb-5" @update:model-value="setThemeMode" />
                <h2>{{ t('view.neon.first_wrist') }}</h2>
                <div class="fs-menus">
                    <button v-for="d in WRIST_MENUS.slice(0, 2)" :key="d.id" type="button" :class="{ on: wristMine.design === d.id }" :aria-pressed="wristMine.design === d.id" @click="setWristMine({ design: d.id, ground: d.ground })">
                        <NeonWristPreview kind="menu" :cfg="{ design: d.id, ground: d.ground }" :size="190" />
                        <b>{{ d.name }}</b>
                    </button>
                </div>
                <div class="fs-go"><button type="button" class="fs-main" @click="close">{{ t('view.neon.done') }}</button></div>
            </section>
        </div>
        <div v-else class="fs-box">
            <section class="fs-pick">
                <h1>{{ t('view.neon.first_title') }}</h1>
                <p>{{ t('view.neon.first_sub') }}</p>
                <LookChoice class="fs-look" />
                <div class="fs-goals">
                    <button v-for="g in GOALS" :key="g.id" type="button" :class="{ on: goals.includes(g.id) }" :aria-pressed="goals.includes(g.id)" @click="flip(g.id)">
                        <i aria-hidden="true"><svg viewBox="0 0 14 14" fill="none"><path d="M2 7.5 5.5 11 12 3.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg></i>
                        <span><b>{{ t(`view.neon.goal.${g.id}`) }}</b><small>{{ t(`view.neon.goal.${g.id}_what`) }}</small></span>
                    </button>
                </div>
                <div class="fs-go">
                    <button type="button" class="fs-main" @click="finish(goals)">{{ t('view.neon.first_go') }}</button>
                    <button type="button" class="fs-second" @click="finish(GOALS.map((g) => g.id))">{{ t('view.neon.first_all') }}</button>
                    <button type="button" class="fs-second" @click="close">{{ t('view.neon.first_skip') }}</button>
                </div>
            </section>
            <section class="fs-see" :aria-label="t('view.neon.first_get')">
                <h2>{{ t('view.neon.first_home') }}</h2>
                <div class="fs-tiles"><span v-for="[id] in plan.home" :key="id">{{ t('view.neon.widget.' + id) }}</span></div>
                <h2>{{ t('view.neon.first_wrist') }}</h2>
                <NeonWristPreview kind="menu" :cfg="plan.wrist" :size="250" class="mx-auto" />
                <p>{{ t('view.neon.first_ready') }}</p>
                <p>{{ t('view.neon.first_drag') }}</p>
            </section>
        </div>
    </div>
</template>

<script setup>
    import { computed, onMounted, ref, watch } from 'vue';
    import { storeToRefs } from 'pinia';
    import { useI18n } from 'vue-i18n';

    import configRepository from '../services/config';
    import { setHome } from '../services/neonHome';
    import { buildSetup, GOALS, WRIST_MENUS } from '../services/neonSetup';
    import { loadVrStyle, setWristMine, wristMine } from '../services/neonVrStyle';
    import { useAppearanceSettingsStore } from '../stores';
    import { watchState } from '../services/watchState';
    import { setGoalNav } from './nav-menu/goalNav';
    import LookChoice from './LookChoice.vue';
    import SegRow from './SegRow.vue';
    import NeonWristPreview from './NeonWristPreview.vue';

    const KEY = 'Neon_firstStart';
    const { t } = useI18n();
    const open = ref(false);
    /** Whoever used Neon before the quiet look gets asked once which of the two styles they like. */
    const KEY_LOOK = 'Neon_lookAsked';
    const onlyLook = ref(false);
    const appearance = useAppearanceSettingsStore();
    const { themeMode } = storeToRefs(appearance);
    const { setThemeMode } = appearance;
    const days = computed(() => ['system', 'glass', 'glassdark'].map((id) => ({ id, name: t('view.neon.look_day_' + id) })));
    const goals = ref([]);
    const plan = computed(() => buildSetup(goals.value));
    const flip = (id) => (goals.value = goals.value.includes(id) ? goals.value.filter((g) => g !== id) : [...goals.value, id]);

    let seen = true;
    let asked = true;
    // after the login, so it is the first thing you see in the app itself
    const maybeOpen = () => {
        if ((seen && asked) || !watchState.isLoggedIn) return;
        onlyLook.value = seen;
        open.value = true;
    };
    onMounted(async () => {
        try {
            seen = (await configRepository.getString(KEY, '')) === '1';
            asked = (await configRepository.getString(KEY_LOOK, '')) === '1';
            await loadVrStyle();
        } catch {
            seen = true;
            asked = true;
        }
        maybeOpen();
    });
    watch(() => watchState.isLoggedIn, maybeOpen);
    // Settings can open it again
    window.addEventListener('neon-first-start', () => {
        onlyLook.value = false;
        open.value = true;
    });

    function close() {
        open.value = false;
        seen = true;
        asked = true;
        configRepository.setString(KEY_LOOK, '1').catch(() => {});
        configRepository.setString(KEY, '1').catch(() => {});
    }
    async function finish(ids) {
        const s = buildSetup(ids);
        setHome(s.home);
        setWristMine(s.wrist);
        await setGoalNav(s.nav);
        close();
        window.location.hash = '#/home';
    }
</script>

<style scoped>
    .fs {
        position: fixed;
        inset: 0;
        z-index: 60;
        display: grid;
        padding: 24px;
        overflow: auto;
        background: color-mix(in srgb, var(--background) 72%, transparent);
    }
    .fs-box {
        display: flex;
        flex-wrap: wrap;
        width: min(1120px, 100%);
        margin: auto;
        overflow: hidden;
        border-radius: 32px;
        background: var(--popover);
        color: var(--popover-foreground);
        box-shadow: 0 30px 90px rgba(20, 10, 50, 0.3);
    }
    .fs-pick {
        flex: 1.3 1 460px;
        min-width: 0;
        padding: 36px;
    }
    .fs-small {
        width: min(660px, 100%);
    }
    .fs-look {
        margin: 18px 0;
    }
    .fs-menus {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
        margin: 10px 0 22px;
    }
    .fs-menus button {
        display: grid;
        justify-items: center;
        gap: 10px;
        padding: 14px;
        border: 2px solid var(--border);
        border-radius: 16px;
    }
    .fs-menus .on {
        border-color: var(--foreground);
    }
    .fs-see {
        display: flex;
        flex: 1 1 320px;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
        padding: 36px;
        background: var(--accent);
    }
    h1 {
        font-size: 2.1rem;
        font-weight: 600;
        line-height: 1.12;
        letter-spacing: -0.02em;
    }
    h2 {
        font-size: 1.05rem;
        font-weight: 600;
    }
    .fs-tiles + h2 {
        margin-top: 12px;
    }
    p {
        margin-top: 8px;
        color: var(--muted-foreground);
        line-height: 1.45;
    }
    .fs-goals {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin: 20px 0;
    }
    .fs-goals button {
        display: flex;
        align-items: center;
        gap: 15px;
        min-height: 56px;
        padding: 7px 16px;
        border-radius: 18px;
        background: var(--accent);
        text-align: left;
    }
    .fs-goals i {
        display: grid;
        flex: none;
        place-items: center;
        width: 24px;
        height: 24px;
        border: 2px solid currentColor;
        border-radius: 7px;
    }
    .fs-goals svg {
        width: 13px;
        opacity: 0;
    }
    .fs-goals .on {
        background: var(--foreground);
        color: var(--primary-foreground);
    }
    .fs-goals .on svg {
        opacity: 1;
    }
    .fs-goals b,
    .fs-goals small {
        display: block;
        line-height: 1.25;
    }
    .fs-goals b {
        font-size: 1.05rem;
        font-weight: 600;
    }
    .fs-goals small {
        font-size: 0.92rem;
    }
    .fs-go {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }
    .fs-go button {
        min-height: 48px;
        padding: 0 22px;
        border-radius: 999px;
        font-weight: 600;
    }
    .fs-main {
        background: var(--foreground);
        color: var(--primary-foreground);
    }
    .fs-second {
        background: var(--accent);
    }
    .fs-tiles {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }
    .fs-tiles span {
        padding: 7px 12px;
        border-radius: 10px;
        background: var(--popover);
        font-size: 0.92rem;
    }
</style>
