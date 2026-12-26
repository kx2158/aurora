<template>
    <div class="nw-face">
        <div class="nw-shell nw-glass-shell" style="border-radius: 64px">
            <div class="nw-glow g1"></div>
            <div class="nw-glow g2"></div>
            <div class="nw-sheen"></div>
            <div class="t" style="left: 150px; top: 26px; font-size: 30px; font-weight: 600">Batteries</div>
            <button class="t pill" style="left: 36px; top: 22px; width: 100px; height: 44px; font-size: 16px" @click="emit('press', 'trkBack')">&lsaquo; Menu</button>
            <template v-if="w.trkRows.length">
                <div
                    v-for="(r, i) in w.trkRows"
                    :key="'b' + i"
                    style="position: absolute; height: 6px; border-radius: 3px; background: rgba(236, 238, 242, 0.12)"
                    :style="{ left: 36 + r.x + 'px', top: 96 + r.y + r.h - 12 + 'px', width: r.w + 'px' }">
                    <div style="height: 6px; border-radius: 3px" :style="{ width: Math.max(0, r.pct) + '%', background: r.tone }"></div>
                </div>
                <div
                    v-for="(r, i) in w.trkRows"
                    :key="'r' + i"
                    class="t"
                    :style="{ left: 36 + r.x + 'px', top: 96 + r.y + 'px', width: r.w + 'px', height: r.h - 14 + 'px' }">
                    <div
                        class="t"
                        :style="{
                            left: '4px',
                            top: Math.max(0, Math.round((r.h - 14 - r.nf) / 2) - 2) + 'px',
                            width: r.w - 96 + 'px',
                            fontSize: r.nf + 'px',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }">
                        {{ r.name }}
                    </div>
                    <div
                        class="t m"
                        :style="{
                            right: '4px',
                            top: Math.max(0, Math.round((r.h - 14 - r.pf) / 2) - 2) + 'px',
                            fontSize: r.pf + 'px',
                            fontWeight: 700,
                            color: r.tone,
                            whiteSpace: 'nowrap'
                        }">
                        {{ r.pct < 0 ? '--' : r.pct + '%' }}<span v-if="r.charging" style="font-size: 0.55em"> chg</span>
                    </div>
                </div>
            </template>
            <div v-else class="t" style="left: 36px; width: 440px; top: 230px; text-align: center; font-size: 20px; color: var(--nw-dim)">SteamVR has not reported any devices yet</div>
        </div>
    </div>
</template>

<script setup>
    defineProps({ w: { type: Object, required: true } });
    const emit = defineEmits(['press']);
</script>
