<template>
    <template v-for="(k, i) in strip.tiles" :key="i">
        <div
            style="position: absolute; height: 3px; border-radius: 2px; background: var(--nf-rule, rgba(236, 238, 242, 0.16))"
            :style="{ left: left + k.x + 'px', top: top + k.y + k.h - 3 + 'px', width: k.w + 'px' }">
            <div style="height: 3px; border-radius: 2px" :style="{ width: k.pct + '%', background: k.tone }"></div>
        </div>
        <div class="t" :style="{ left: left + k.x + 'px', top: top + k.y + 'px', width: k.w + 'px', height: k.h - 6 + 'px' }">
            <div
                class="t"
                style="left: 0; top: 0; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.15; color: var(--nf-softc, var(--nw-dim))"
                :style="{ width: k.w + 'px', fontSize: k.nf + 'px' }">
                {{ k.short }}
            </div>
            <div
                class="t"
                style="left: 0; text-align: center; font-weight: 700; line-height: 1; white-space: nowrap"
                :style="{ top: Math.round(k.nf * 1.15) + 2 + 'px', width: k.w + 'px', fontSize: k.pf + 'px', color: k.tone }">
                {{ k.pct }}<span v-if="k.charging" style="font-size: 0.6em">+</span>
            </div>
        </div>
    </template>
</template>

<script setup>
    import { computed } from 'vue';

    import { watchStrip } from './trackers';

    /** The battery row of the watch: one small tile per device, sized to the count and to the room it gets. */
    const props = defineProps({
        list: { type: Array, required: true },
        left: { type: Number, default: 36 },
        top: { type: Number, required: true },
        width: { type: Number, default: 440 },
        height: { type: Number, default: 56 },
        // the glass faces bring their own colours; without them it is green, amber, red
        tones: { type: Function, default: null }
    });
    const strip = computed(() => {
        const s = watchStrip(props.list, props.width, props.height);
        return props.tones ? { ...s, tiles: s.tiles.map((k) => ({ ...k, tone: props.tones(k.pct) || 'currentColor' })) } : s;
    });
</script>
