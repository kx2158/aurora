<template>
    <div v-if="show" class="neon-splash" :class="{ out: leaving }" role="presentation" @click="finish">
        <!-- the background stays dark: the only light comes from the tubes. Ripples of lit neon glass run out from a dot, a
             ring lights up around it, and a second ring grows out of the first and opens at the top: the logo -->
        <svg class="stage" viewBox="0 0 900 660" fill="none" stroke-linecap="round" aria-hidden="true">
            <defs>
                <filter id="neon-splash-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5" /></filter>
                <filter id="neon-splash-halo" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="18" /></filter>
            </defs>
            <g class="tube wave w1">
                <circle class="halo" cx="450" cy="300" r="290" />
                <circle class="glow" cx="450" cy="300" r="290" />
                <circle class="glass" cx="450" cy="300" r="290" />
                <circle class="core" cx="450" cy="300" r="290" />
            </g>
            <g class="tube wave w2">
                <circle class="halo" cx="450" cy="300" r="290" />
                <circle class="glow" cx="450" cy="300" r="290" />
                <circle class="glass" cx="450" cy="300" r="290" />
                <circle class="core" cx="450" cy="300" r="290" />
            </g>
            <g class="tube wave w3">
                <circle class="halo" cx="450" cy="300" r="290" />
                <circle class="glow" cx="450" cy="300" r="290" />
                <circle class="glass" cx="450" cy="300" r="290" />
                <circle class="core" cx="450" cy="300" r="290" />
            </g>
            <g class="tube outer">
                <g transform="rotate(-58.7 450 300)">
                    <circle class="halo arc" cx="450" cy="300" r="122" pathLength="100" />
                    <circle class="glow arc" cx="450" cy="300" r="122" pathLength="100" />
                    <circle class="glass arc" cx="450" cy="300" r="122" pathLength="100" />
                    <circle class="core arc" cx="450" cy="300" r="122" pathLength="100" />
                </g>
            </g>
            <g class="tube inner">
                <circle class="halo" cx="450" cy="300" r="72" />
                <circle class="glow" cx="450" cy="300" r="72" />
                <circle class="glass" cx="450" cy="300" r="72" />
                <circle class="core" cx="450" cy="300" r="72" />
            </g>
            <g class="tube dot">
                <circle class="dot-halo" cx="450" cy="300" r="26" />
                <circle class="dot-core" cx="450" cy="300" r="20" />
            </g>
            <text class="word" x="450" y="520" text-anchor="middle">neon</text>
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
        t1 = setTimeout(finish, 4100);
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
        --tube: #9a7bff;
        transform-origin: 450px 300px;
    }
    /* one lit tube, back to front: wide light on the wall, tight glow, coloured glass, white-hot gas */
    .halo {
        stroke: var(--tube);
        stroke-width: 28;
        opacity: 0.6;
        filter: url(#neon-splash-halo);
    }
    .glow {
        stroke: var(--tube);
        stroke-width: 20;
        filter: url(#neon-splash-glow);
    }
    .glass {
        stroke: color-mix(in srgb, var(--tube) 72%, white);
        stroke-width: 16;
    }
    .core {
        stroke: #fff;
        stroke-width: 7;
    }
    /* the ripples are thinner than the logo they leave behind */
    .wave :is(.glow, .glass) {
        stroke-width: 9;
    }
    .wave .core {
        stroke-width: 3;
    }
    .wave {
        animation: wave 1.9s cubic-bezier(0.16, 0.6, 0.3, 1) both;
    }
    .w1 {
        --tube: #5fe9ff;
        animation-delay: 0.3s;
    }
    .w2 {
        --tube: #ff6ad9;
        animation-delay: 0.6s;
    }
    .w3 {
        animation-delay: 0.9s;
    }
    .inner {
        animation: lit 0.9s cubic-bezier(0.3, 0.1, 0.2, 1) 1.45s both;
    }
    .outer {
        animation: grow 1.2s cubic-bezier(0.45, 0, 0.15, 1) 2.2s both;
    }
    .arc {
        stroke-dasharray: 82.6 17.4;
        animation: opening 1.2s cubic-bezier(0.45, 0, 0.15, 1) 2.2s both;
    }
    .dot {
        animation: dot-in 0.45s ease-out both;
    }
    .dot-halo {
        fill: var(--tube);
        filter: url(#neon-splash-halo);
    }
    .dot-core {
        fill: #fff;
    }
    .word {
        fill: #fff;
        font-size: 36px;
        font-weight: 600;
        letter-spacing: 1px;
        animation: word-in 0.7s ease-out 3s both;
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
    @keyframes lit {
        0% {
            transform: scale(0.2);
            opacity: 0;
        }
        30% {
            opacity: 1;
        }
    }
    /* starts exactly on top of the inner ring */
    @keyframes grow {
        0% {
            transform: rotate(-150deg) scale(0.59);
            opacity: 0;
        }
        8% {
            opacity: 1;
        }
    }
    @keyframes opening {
        0%,
        25% {
            stroke-dasharray: 100 0;
        }
    }
    @keyframes word-in {
        from {
            opacity: 0;
            transform: translateY(8px);
        }
    }
    @keyframes dot-in {
        from {
            opacity: 0;
            transform: scale(0.2);
        }
    }
</style>
