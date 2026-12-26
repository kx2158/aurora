<template>
    <div class="nf nf-mine" :class="[w.dark ? 'nf-dark' : 'nf-light', 'nf-c-' + m.corners, 'nf-l-' + m.look]">
        <div class="nf-pane"><div class="nf-flow"></div></div>
        <div class="t nf-num" style="left: 34px; top: 24px; font-size: 54px">{{ w.hm }}</div>
        <div class="t nf-soft" style="left: 196px; top: 27px; font-size: 19px; line-height: 1.3">{{ w.fps }} fps<br />{{ w.here }} here</div>
        <WristBattery v-if="showBattery" :list="w.trk" :left="34" :top="98" :width="444" :height="62" :tones="tones" />
        <button
            v-for="b in grid"
            :key="b.cmd"
            type="button"
            class="t nf-btn"
            :class="{ on: b.on, warn: b.warn }"
            :style="{ left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px', fontSize: b.f + 'px' }"
            @click="emit('press', b.cmd)">
            <span>{{ b.label }}</span>
        </button>
    </div>
</template>

<script setup>
    import { computed } from 'vue';

    import WristBattery from './WristBattery.vue';
    import { faceTones, mineGrid } from './trackers';

    /** The wrist menu you put together yourself in Neon, Wrist menu. */
    const props = defineProps({ w: { type: Object, required: true } });
    const emit = defineEmits(['press']);
    const m = computed(() => props.w.mine);
    const tones = computed(() => faceTones(props.w.dark || m.value.look === 'clear'));
    const showBattery = computed(() => m.value.batteries && !!props.w.trk);
    const grid = computed(() => mineGrid(m.value.items, m.value.cols, showBattery.value ? 178 : 106));
</script>
