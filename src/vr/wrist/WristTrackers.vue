<template>
    <div class="nf nf-mine nf-c-soft nf-l-glass" :class="w.dark ? 'nf-dark' : 'nf-light'">
        <div class="nf-pane"><div class="nf-flow"></div></div>
        <button type="button" class="t nf-btn" style="left: 32px; top: 26px; width: 104px; height: 52px; font-size: 21px" @click="emit('press', 'trkBack')"><span>Back</span></button>
        <div class="t nf-num" style="left: 156px; top: 34px; font-size: 36px">Batteries</div>
        <template v-for="(r, i) in rows" :key="i">
            <div class="nf-bar" :style="{ left: 34 + r.x + 'px', top: 100 + r.y + r.h - 9 + 'px', width: r.w + 'px' }"><i :style="{ width: Math.max(0, r.pct) + '%', background: tones(r.pct) || 'currentColor' }"></i></div>
            <div class="t nf-cut" :style="{ left: 34 + r.x + 'px', top: 100 + r.y + (r.h - 12 - r.nf * 1.2) / 2 + 'px', width: r.w - 82 + 'px', fontSize: r.nf + 'px', fontWeight: 500 }">{{ r.name }}</div>
            <div class="t nf-num" :style="{ left: 34 + r.x + r.w - 100 + 'px', width: '100px', textAlign: 'right', top: 100 + r.y + (r.h - 12 - r.pf) / 2 + 'px', fontSize: r.pf + 'px', color: r.pct < 0 ? 'inherit' : tones(r.pct) || 'inherit' }">{{ r.pct < 0 ? '--' : r.pct + '%' }}<span v-if="r.charging">+</span></div>
        </template>
        <div v-if="!rows.length" class="t nf-soft" style="left: 0; width: 512px; top: 250px; text-align: center; font-size: 24px">Waiting for SteamVR</div>
    </div>
</template>

<script setup>
    import { computed } from 'vue';

    import { faceTones, pageRows } from './trackers';

    /** Every device with its charge, opened with the Batteries button of the wrist menu. */
    const props = defineProps({ w: { type: Object, required: true } });
    const emit = defineEmits(['press']);
    const tones = computed(() => faceTones(props.w.dark));
    const rows = computed(() => pageRows(props.w.devices || [], 444, 376));
</script>
