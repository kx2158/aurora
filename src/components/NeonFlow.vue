<template>
    <canvas v-if="glass" ref="cv" class="neon-flow" width="360" height="225" aria-hidden="true"></canvas>
</template>

<script setup>
    import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
    import { storeToRefs } from 'pinia';

    import { FLOW_H, FLOW_W, paintFlow } from '../services/flowPaint';
    import { hexRgb, look, lookColors, songColors } from '../services/neonLook';
    import { useAppearanceSettingsStore, useGameStore } from '../stores';

    const { themeMode, isDarkMode } = storeToRefs(useAppearanceSettingsStore());
    const gameStore = useGameStore();
    const cv = ref(null);
    const glass = computed(() => ['system', 'glass', 'glassdark', ''].includes(themeMode.value));

    const small = document.createElement('canvas');
    small.width = FLOW_W;
    small.height = FLOW_H;
    const sctx = small.getContext('2d');
    const img = sctx.createImageData(FLOW_W, FLOW_H);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

    // what is on screen now: a new song or palette fades in instead of jumping
    let shown = null;
    function colorsNow(jump) {
        const goal = lookColors().map(hexRgb);
        if (!shown || jump) shown = goal;
        else shown = shown.map((c, i) => c.map((v, k) => (Math.abs(goal[i][k] - v) < 0.5 ? goal[i][k] : v + (goal[i][k] - v) * 0.06)));
        return shown;
    }

    let time = 40 + Math.random() * 200;
    let last = 0;
    let timer = null;
    let frame = 0;

    function draw() {
        const el = cv.value;
        if (!el) return;
        paintFlow(img.data, time, colorsNow(!pace()), { mood: look.mood, dark: isDarkMode.value });
        sctx.putImageData(img, 0, 0);
        const g = el.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(small, 1, 1, FLOW_W - 2, FLOW_H - 2, 0, 0, el.width, el.height);
    }

    /** How long until the next picture, 0 when it should stand still. */
    function pace() {
        if (!glass.value || document.hidden || reduce.matches || look.motion === 'still') return 0;
        if (document.hasFocus()) return 60;
        // behind another window: slower, and not at all while you are in VRChat
        return gameStore.isGameRunning ? 0 : 200;
    }

    function step() {
        timer = null;
        const wait = pace();
        if (!wait) return;
        const now = performance.now();
        time += Math.min(0.25, (now - last) / 1000) * (look.motion === 'lively' ? 2.2 : 1);
        last = now;
        draw();
        timer = setTimeout(() => (frame = requestAnimationFrame(step)), wait);
    }
    function rest() {
        clearTimeout(timer);
        cancelAnimationFrame(frame); // or every wake in that short moment would leave one more loop running
    }
    function wake() {
        rest();
        last = performance.now();
        draw();
        step();
    }

    watch([glass, isDarkMode, look, songColors], () => nextTick(wake), { deep: true });
    onMounted(() => {
        wake();
        for (const e of ['focus', 'blur']) window.addEventListener(e, wake);
        document.addEventListener('visibilitychange', wake);
        reduce.addEventListener('change', wake);
    });
    onBeforeUnmount(() => {
        rest();
        for (const e of ['focus', 'blur']) window.removeEventListener(e, wake);
        document.removeEventListener('visibilitychange', wake);
        reduce.removeEventListener('change', wake);
    });
</script>

<style>
    .neon-flow {
        position: fixed;
        inset: 0;
        z-index: -1;
        width: 100%;
        height: 100%;
        pointer-events: none;
    }
</style>
