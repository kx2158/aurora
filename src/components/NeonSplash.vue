<template>
    <div v-if="show" class="neon-splash" :class="{ out: leaving }" role="presentation" @click="finish">
        <!-- the background stays dark: the only light comes from the tubes. A dot pulses, ripples of lit neon glass run out
             from it, then the last ring flickers on like a sign -->
        <svg class="stage" viewBox="0 0 900 660" fill="none" aria-hidden="true">
            <defs>
                <filter id="neon-splash-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5" /></filter>
                <filter id="neon-splash-halo" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="18" /></filter>
            </defs>
            <g class="tube wave w1">
                <circle class="halo" cx="450" cy="330" r="300" />
                <circle class="glow" cx="450" cy="330" r="300" />
                <circle class="glass" cx="450" cy="330" r="300" />
                <circle class="core" cx="450" cy="330" r="300" />
            </g>
            <g class="tube wave w2">
                <circle class="halo" cx="450" cy="330" r="300" />
                <circle class="glow" cx="450" cy="330" r="300" />
                <circle class="glass" cx="450" cy="330" r="300" />
                <circle class="core" cx="450" cy="330" r="300" />
            </g>
            <g class="tube wave w3">
                <circle class="halo" cx="450" cy="330" r="300" />
                <circle class="glow" cx="450" cy="330" r="300" />
                <circle class="glass" cx="450" cy="330" r="300" />
                <circle class="core" cx="450" cy="330" r="300" />
            </g>
            <g class="tube ring">
                <circle class="halo" cx="450" cy="330" r="78" />
                <circle class="glow" cx="450" cy="330" r="78" />
                <circle class="glass" cx="450" cy="330" r="78" />
                <circle class="core" cx="450" cy="330" r="78" />
            </g>
            <g class="tube dot">
                <circle class="dot-halo" cx="450" cy="330" r="22" />
                <circle class="dot-glow" cx="450" cy="330" r="15" />
                <circle class="dot-core" cx="450" cy="330" r="10" />
            </g>
            <text class="word" x="450" y="490" text-anchor="middle">neon</text>
        </svg>
    </div>
</template>

<script>
    // shown once per start of the app, not again when the window just reloads a page
    let alreadyShown = false;
</script>

<script setup>
    import { onBeforeUnmount, onMounted, ref } from 'vue';

    const reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const show = ref(!alreadyShown && !reduce);
    const leaving = ref(false);
    let t1 = null;
    let t2 = null;

    function finish() {
        if (!show.value || leaving.value) return;
        leaving.value = true;
        t2 = setTimeout(() => {
            show.value = false;
        }, 450);
    }

    onMounted(() => {
        if (!show.value) return;
        alreadyShown = true;
        t1 = setTimeout(finish, 3800);
    });
    onBeforeUnmount(() => {
        clearTimeout(t1);
        clearTimeout(t2);
    });
</script>

<style scoped>
    .neon-splash {
        position: fixed;
        inset: 0;
        z-index: 100000;
        display: grid;
        place-items: center;
        background: #070708;
        cursor: default;
        transition: opacity 0.45s ease;
    }
    .neon-splash.out {
        opacity: 0;
        pointer-events: none;
    }
    .stage {
        width: min(900px, 100vw);
        max-height: 100vh;
        overflow: visible;
    }
    .tube {
        --tube: #ff2bd6;
        transform-box: fill-box;
        transform-origin: center;
    }
    /* one lit tube, back to front: wide light on the wall, tight glow, coloured glass, white-hot gas */
    .halo {
        stroke: var(--tube);
        stroke-width: 26;
        opacity: 0.6;
        filter: url(#neon-splash-halo);
    }
    .glow {
        stroke: var(--tube);
        stroke-width: 13;
        filter: url(#neon-splash-glow);
    }
    .glass {
        stroke: var(--tube);
        stroke-width: 9;
    }
    .core {
        stroke: #fff;
        stroke-width: 3.6;
    }
    .wave {
        animation: wave 1.9s cubic-bezier(0.16, 0.6, 0.3, 1) both;
    }
    .w1 {
        --tube: #19f5ff;
        animation-delay: 0.45s;
    }
    .w2 {
        --tube: #7b5cff;
        animation-delay: 0.75s;
    }
    .w3 {
        animation-delay: 1.05s;
    }
    .ring {
        animation: strike 1s linear 1.7s both;
    }
    .dot {
        animation: dot-in 0.45s ease-out both;
    }
    .dot-halo {
        fill: var(--tube);
        filter: url(#neon-splash-halo);
    }
    .dot-glow {
        fill: var(--tube);
        filter: url(#neon-splash-glow);
    }
    .dot-core {
        fill: #fff;
    }
    .word {
        fill: #fff;
        font-size: 34px;
        font-weight: 600;
        letter-spacing: 2px;
        animation: strike 1s linear 2.1s both;
    }
    @keyframes wave {
        0% {
            transform: scale(0.05);
            opacity: 0;
        }
        8% {
            opacity: 1;
        }
        60% {
            opacity: 0.85;
        }
        100% {
            transform: scale(1);
            opacity: 0;
        }
    }
    @keyframes strike {
        0% {
            opacity: 0;
        }
        6% {
            opacity: 0.9;
        }
        12%,
        30% {
            opacity: 0.12;
        }
        36% {
            opacity: 1;
        }
        42% {
            opacity: 0.35;
        }
        55%,
        100% {
            opacity: 1;
        }
    }
    @keyframes dot-in {
        from {
            opacity: 0;
            transform: scale(0.2);
        }
    }
</style>
