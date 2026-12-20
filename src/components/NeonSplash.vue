<template>
    <div v-if="show" class="neon-splash" :class="{ out: leaving }" role="presentation" @click="finish">
        <!-- northern lights in neon colours, they swell when the ring closes (the recording moment) -->
        <div class="aurora" aria-hidden="true">
            <span class="band b1"></span>
            <span class="band b2"></span>
            <span class="band b3"></span>
            <span class="band b4"></span>
        </div>
        <div class="stage">
            <!-- a wave in VRChat: ripples spread from the dot -->
            <span class="ripple r1"></span>
            <span class="ripple r2"></span>
            <span class="ripple r3"></span>
            <svg class="mark" viewBox="0 0 64 64" width="168" height="168" fill="none" aria-hidden="true">
                <!-- ... and Neon records it: the ring closes around the dot -->
                <circle class="ring" cx="32" cy="32" r="19" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" pathLength="100" />
                <circle class="dot" cx="32" cy="32" r="3" fill="currentColor" />
            </svg>
            <div class="word">neon</div>
        </div>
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
        t1 = setTimeout(finish, 3600);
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
        background: #0b0c0f;
        color: #f2f3f5;
        cursor: default;
        transition: opacity 0.45s ease;
    }
    .neon-splash.out {
        opacity: 0;
        pointer-events: none;
    }
    .aurora {
        position: absolute;
        inset: 0;
        overflow: hidden;
        pointer-events: none;
        opacity: 0;
        animation: aurora-life 3.6s ease-in-out forwards;
    }
    .band {
        position: absolute;
        left: -20%;
        width: 140%;
        height: 46%;
        border-radius: 50%;
        filter: blur(70px);
        mix-blend-mode: screen;
        opacity: 0.75;
    }
    .b1 {
        top: 4%;
        background: linear-gradient(90deg, transparent 0%, #19f5ff 35%, #3dff9a 70%, transparent 100%);
        animation: drift-a 7s ease-in-out infinite alternate;
    }
    .b2 {
        top: 26%;
        background: linear-gradient(90deg, transparent 0%, #ff2bd6 30%, #7b5cff 75%, transparent 100%);
        animation: drift-b 8s ease-in-out infinite alternate;
    }
    .b3 {
        top: 48%;
        background: linear-gradient(90deg, transparent 0%, #7b5cff 25%, #19f5ff 65%, transparent 100%);
        animation: drift-a 9s ease-in-out infinite alternate-reverse;
    }
    .b4 {
        top: 62%;
        background: linear-gradient(90deg, transparent 0%, #3dff9a 35%, #ff2bd6 80%, transparent 100%);
        animation: drift-b 6.5s ease-in-out infinite alternate-reverse;
    }
    .stage {
        position: relative;
        display: grid;
        place-items: center;
        width: 320px;
        height: 320px;
    }
    .mark {
        position: relative;
        overflow: visible;
    }
    .dot {
        transform-box: fill-box;
        transform-origin: center;
        filter: drop-shadow(0 0 6px currentColor);
        animation: dot-pulse 0.9s ease-in-out 0.15s 2 both;
    }
    .ring {
        stroke-dasharray: 100;
        stroke-dashoffset: 100;
        transform: rotate(-90deg);
        transform-origin: 32px 32px;
        filter: drop-shadow(0 0 5px currentColor);
        animation: ring-draw 0.7s cubic-bezier(0.4, 0, 0.2, 1) 1.75s forwards;
    }
    .ripple {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 40px;
        height: 40px;
        margin: -20px 0 0 -20px;
        border-radius: 50%;
        border: 1.5px solid currentColor;
        opacity: 0;
        animation: ripple 1.1s ease-out forwards;
    }
    .r1 {
        animation-delay: 1.05s;
    }
    .r2 {
        animation-delay: 1.25s;
    }
    .r3 {
        animation-delay: 1.45s;
    }
    .word {
        position: absolute;
        bottom: 6px;
        font-weight: 200;
        font-size: 15px;
        letter-spacing: 0.7em;
        padding-left: 0.7em;
        text-transform: uppercase;
        opacity: 0;
        animation: word-in 0.6s ease 2.2s forwards;
    }
    @keyframes aurora-life {
        0% {
            opacity: 0;
        }
        35% {
            opacity: 0.55;
        }
        66% {
            opacity: 1;
            filter: saturate(1.35) brightness(1.15);
        }
        100% {
            opacity: 0.6;
        }
    }
    @keyframes drift-a {
        from {
            transform: translate(-6%, -4%) rotate(-4deg) scaleY(0.85);
        }
        to {
            transform: translate(7%, 5%) rotate(3deg) scaleY(1.15);
        }
    }
    @keyframes drift-b {
        from {
            transform: translate(6%, 3%) rotate(4deg) scaleY(1.1);
        }
        to {
            transform: translate(-7%, -5%) rotate(-3deg) scaleY(0.8);
        }
    }
    @keyframes dot-pulse {
        0%,
        100% {
            transform: scale(1);
            opacity: 0.85;
        }
        50% {
            transform: scale(2.1);
            opacity: 1;
        }
    }
    @keyframes ripple {
        0% {
            transform: scale(0.4);
            opacity: 0.7;
        }
        100% {
            transform: scale(6);
            opacity: 0;
        }
    }
    @keyframes ring-draw {
        to {
            stroke-dashoffset: 0;
        }
    }
    @keyframes word-in {
        from {
            opacity: 0;
            transform: translateY(6px);
        }
        to {
            opacity: 0.7;
            transform: none;
        }
    }
</style>
