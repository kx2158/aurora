<template>
    <span class="nwf" :class="low ? 'low' : 'good'">
        <!-- sizes the box; the coloured slices and the specks sit on top of it -->
        <span class="nwf-size">{{ value }}</span>
        <template v-if="!low">
            <!--
                A real gradient across the number, built from solid slices: each slice is the same number, cut to its own strip
                and coloured by mixing the neighbouring colours of the theme. Solid colours render everywhere (clipping text to
                a gradient did not show up in the overlay).
            -->
            <span
                v-for="(s, i) in slices"
                :key="'s' + i"
                class="nwf-slice"
                :style="{ color: s.color, clipPath: s.clip }">{{ value }}</span>
            <!-- glitter: every speck has its own size, place, speed and delay, so they shine one by one -->
            <i v-for="(k, i) in specks" :key="'k' + i" class="nwf-spk" :style="k"></i>
        </template>
    </span>
</template>

<script setup>
    import { computed } from 'vue';

    defineProps({
        value: { type: [String, Number], required: true },
        low: { type: Boolean, default: false }
    });

    const SLICES = 64;
    // mix of the four theme colours at position t (0 to 1)
    const slices = computed(() => {
        const out = [];
        for (let i = 0; i < SLICES; i++) {
            const t = (i + 0.5) / SLICES;
            const seg = Math.min(2, Math.floor(t * 3));
            const u = Math.round((t * 3 - seg) * 100);
            const a = `var(--aur${seg + 1}, #19f5ff)`;
            const b = `var(--aur${seg + 2}, #ff2bd6)`;
            // a slice overlaps its neighbours by a hair so no seam shows between them
            const l = Math.max(0, (i / SLICES) * 100 - 0.2).toFixed(2);
            const r = Math.max(0, 100 - ((i + 1) / SLICES) * 100 - 0.2).toFixed(2);
            out.push({ color: `color-mix(in oklab, ${b} ${u}%, ${a})`, clip: `inset(-20% ${r}% -20% ${l}%)` });
        }
        return out;
    });

    // fixed pseudo-random specks (so the glitter looks the same every time and costs nothing to compute)
    const specks = (() => {
        let seed = 20260;
        const rnd = () => {
            seed = (seed * 1103515245 + 12345) & 0x7fffffff;
            return seed / 0x7fffffff;
        };
        const colors = ['#ffffff', 'var(--aur1, #19f5ff)', '#ffffff', 'var(--aur2, #ff2bd6)', '#ffffff', 'var(--aur4, #3dff9a)'];
        const out = [];
        for (let i = 0; i < 30; i++) {
            const size = 2 + Math.floor(rnd() * 3);
            out.push({
                left: `${(-14 + rnd() * 128).toFixed(1)}%`,
                top: `${(-24 + rnd() * 148).toFixed(1)}%`,
                width: `${size}px`,
                height: `${size}px`,
                background: colors[i % colors.length],
                boxShadow: `0 0 ${size + 2}px ${colors[i % colors.length]}`,
                animationDuration: `${(1.2 + rnd() * 1.6).toFixed(2)}s`,
                animationDelay: `-${(rnd() * 3).toFixed(2)}s`
            });
        }
        return out;
    })();
</script>

<style>
    .nwf {
        position: relative;
        display: inline-block;
    }
    .nwf-size {
        opacity: 0;
    }
    .nwf.low .nwf-size {
        opacity: 1;
        color: #ff4d5e;
        text-shadow: 0 0 14px rgba(255, 77, 94, 0.55);
    }
    .nwf-slice {
        position: absolute;
        left: 0;
        top: 0;
    }
    @keyframes nwf-twinkle {
        0%, 100% { opacity: 0; transform: scale(0.4); }
        45%, 55% { opacity: 1; transform: scale(1); }
    }
    .nwf-spk {
        position: absolute;
        border-radius: 50%;
        opacity: 0;
        pointer-events: none;
        animation-name: nwf-twinkle;
        animation-timing-function: steps(5);
        animation-iteration-count: infinite;
    }
</style>
