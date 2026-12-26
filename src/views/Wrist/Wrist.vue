<template>
    <div class="a-page">
        <div class="a-page-inner">
            <header class="flex flex-wrap items-center gap-3">
                <h1 class="a-title mr-auto">{{ t('nav_aurora.wrist') }}</h1>
                <span class="a-sub">{{ t('view.neon.wrist_live') }}</span>
            </header>

            <section class="a-card">
                <h2 class="wr-h">{{ t('view.neon.wrist_watch') }}</h2>
                <div class="wr-faces">
                    <button v-for="s in faces" :key="s.id" type="button" :class="{ on: wristStyle === s.id }" :aria-pressed="wristStyle === s.id" @click="setWristStyle(s.id)">
                        <NeonWristPreview :variant="s.id" :size="132" />
                        <b>{{ s.name }}</b>
                    </button>
                </div>
                <button type="button" class="a-btn mt-3 min-h-10 px-4" :aria-expanded="classics" @click="classics = !classics">{{ classics ? t('view.neon.wrist_less') : t('view.neon.wrist_classics') }}</button>
                <div class="wr-toggles">
                    <label v-for="o in toggles" :key="o.name"><Switch :model-value="o.on" :aria-label="o.name" @update:model-value="o.set" /><span>{{ o.name }}</span></label>
                </div>
            </section>

            <section class="a-card">
                <div class="mb-4 flex flex-wrap items-center gap-3">
                    <h2 class="wr-h mr-auto mb-0!">{{ t('view.neon.wrist_menu') }}</h2>
                    <template v-if="menuStyle !== 'mine'">
                        <span class="a-sub">{{ t('view.neon.wrist_classic_on') }}</span>
                        <button type="button" class="a-btn min-h-10 px-4" @click="setMenuStyle('mine')">{{ t('view.neon.wrist_use_mine') }}</button>
                    </template>
                    <button v-else type="button" class="a-btn min-h-10 px-4" @click="setWristMine(cleanWrist(null))">{{ t('view.neon.start_over') }}</button>
                </div>
                <div class="wr-edit">
                    <div class="wr-stage">
                        <NeonWristPreview variant="mine" kind="menu" :size="400" @pick="pick" @reorder="reorder" />
                    </div>
                    <div class="wr-side">
                        <div class="min-h-24">
                            <template v-if="picked">
                                <h3>{{ labelOf(picked) }}</h3>
                                <div class="flex flex-wrap gap-2">
                                    <button type="button" class="a-btn min-h-10 px-4" :disabled="at === 0" @click="shift(-1)">{{ t('view.neon.move_back') }}</button>
                                    <button type="button" class="a-btn min-h-10 px-4" :disabled="at === wristMine.buttons.length - 1" @click="shift(1)">{{ t('view.neon.move_on') }}</button>
                                    <button type="button" class="a-btn min-h-10 px-4" @click="takeOff">{{ t('view.neon.remove') }}</button>
                                </div>
                            </template>
                            <template v-else>
                                <h3>{{ t('view.neon.wrist_buttons') }}</h3>
                                <p class="a-sub">{{ t('view.neon.wrist_hint') }}</p>
                            </template>
                        </div>
                        <div>
                            <h3>{{ t('view.neon.wrist_add') }}</h3>
                            <div class="flex flex-wrap gap-2">
                                <button v-for="b in spare" :key="b.cmd" type="button" class="a-btn min-h-9 px-3" :disabled="wristMine.buttons.length >= WRIST_MAX" @click="add(b.cmd)">+ {{ b.label }}</button>
                            </div>
                        </div>
                        <SegRow :label="t('view.neon.wrist_cols')" :options="[2, 3, 4].map((n) => ({ id: n, name: String(n) }))" :model-value="wristMine.cols" @update:model-value="(v) => setWristMine({ cols: v })" />
                        <SegRow :label="t('view.neon.look.corners')" :options="WRIST_OPTIONS.corners.map((id) => ({ id, name: t('view.neon.look_corners.' + id) }))" :model-value="wristMine.corners" @update:model-value="(v) => setWristMine({ corners: v })" />
                        <SegRow :label="t('view.neon.wrist_material')" :options="WRIST_OPTIONS.look.map((id) => ({ id, name: t('view.neon.wrist_mat.' + id) }))" :model-value="wristMine.look" @update:model-value="(v) => setWristMine({ look: v })" />
                        <SegRow :label="t('view.neon.widget.battery')" :options="[{ id: true, name: t('view.neon.show') }, { id: false, name: t('view.neon.hide') }]" :model-value="wristMine.batteries" @update:model-value="(v) => setWristMine({ batteries: v })" />
                    </div>
                </div>
            </section>

            <NeonWristCard />
        </div>
    </div>
</template>

<script setup>
    import { computed, ref } from 'vue';
    import { useI18n } from 'vue-i18n';

    import { Switch } from '@/components/ui/switch';

    import { cleanWrist, moveItem, WRIST_BUTTONS, WRIST_MAX, WRIST_OPTIONS } from '../../services/neonSetup';
    import {
        loadVrStyle,
        MENU_ONLY,
        menuStyle,
        NEW_FACES,
        rightWatch,
        setMenuStyle,
        setRightWatch,
        setVrTrackers,
        setWatchLook,
        setWristMenu,
        setWristMine,
        setWristStyle,
        vrTrackers,
        watchLook,
        WRIST_STYLES,
        wristMenu,
        wristMine,
        wristStyle
    } from '../../services/neonVrStyle';
    import NeonWristCard from '../../components/NeonWristCard.vue';
    import NeonWristPreview from '../../components/NeonWristPreview.vue';
    import SegRow from '../../components/SegRow.vue';

    const { t } = useI18n();
    loadVrStyle();

    const classics = ref(false);
    const faces = computed(() => WRIST_STYLES.filter((s) => !MENU_ONLY.includes(s.id) && (NEW_FACES.includes(s.id) || classics.value || s.id === wristStyle.value)));
    const toggles = computed(() => [
        { name: t('view.wrist.watch'), on: rightWatch.value, set: setRightWatch },
        { name: t('view.neon.watch_look'), on: watchLook.value, set: setWatchLook },
        { name: t('view.neon.watch_battery'), on: vrTrackers.value, set: setVrTrackers },
        { name: t('view.wrist.menu'), on: wristMenu.value, set: setWristMenu }
    ]);

    const picked = ref('');
    const at = computed(() => wristMine.buttons.indexOf(picked.value));
    const labelOf = (cmd) => WRIST_BUTTONS.find((b) => b.cmd === cmd)?.label;
    const spare = computed(() => WRIST_BUTTONS.filter((b) => !wristMine.buttons.includes(b.cmd)));
    const pick = (cmd) => (picked.value = picked.value === cmd ? '' : cmd);
    const reorder = (from, to) => setWristMine({ buttons: moveItem([...wristMine.buttons], from, to) });
    const shift = (d) => reorder(at.value, at.value + d);
    function takeOff() {
        setWristMine({ buttons: wristMine.buttons.filter((b) => b !== picked.value) });
        picked.value = '';
    }
    function add(cmd) {
        setWristMine({ buttons: [...wristMine.buttons, cmd] });
        picked.value = cmd;
    }
</script>

<style scoped>
    .wr-h {
        margin-bottom: 14px;
        font-size: 1.15rem;
        font-weight: 600;
    }
    .wr-faces {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
    }
    .wr-faces button {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 9px;
        padding: 14px 14px 10px;
        border-radius: calc(var(--radius) + 6px);
        background: var(--g-fill-2, var(--secondary));
    }
    .wr-faces button.on {
        background: var(--foreground);
        color: var(--primary-foreground);
    }
    .wr-faces b {
        font-weight: 600;
    }
    .wr-toggles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
        gap: 12px 28px;
        margin-top: 18px;
    }
    .wr-toggles label {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 32px;
        cursor: pointer;
    }
    .wr-edit {
        display: flex;
        flex-wrap: wrap;
        gap: 28px;
        align-items: flex-start;
    }
    .wr-stage {
        position: sticky;
        top: 0;
        display: grid;
        flex: 1 1 420px;
        place-items: center;
        padding: 28px 10px;
        border-radius: calc(var(--radius) + 6px);
        background: color-mix(in srgb, var(--foreground) 22%, transparent);
    }
    .wr-side {
        display: flex;
        flex: 1 1 340px;
        flex-direction: column;
        gap: 18px;
        min-width: 0;
    }
    .wr-side h3 {
        margin-bottom: 8px;
        font-weight: 600;
    }
</style>
