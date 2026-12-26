<template>
    <svg class="aurora-logo" :width="size" :height="size" viewBox="0 0 64 64" fill="none" stroke-linecap="round" aria-label="Neon" role="img">
        <circle
            cx="32"
            cy="32"
            :r="small ? 26 : 27"
            stroke="currentColor"
            :stroke-width="w"
            pathLength="100"
            stroke-dasharray="82.6 17.4"
            transform="rotate(-58.7 32 32)" />
        <circle cx="32" cy="32" :r="small ? 12 : 16" stroke="currentColor" :stroke-width="w" />
        <circle v-if="!small" cx="32" cy="32" r="4.6" fill="currentColor" />
    </svg>
</template>

<script setup>
    import { computed } from 'vue';

    /** Neon's mark: a dot, a ring, and the ripple around it, open at the top by 54 degrees (54 is xenon). */
    const props = defineProps({
        size: { type: [Number, String], default: 28 }
    });

    // small sizes drop the dot and get heavier strokes so the mark stays readable
    const small = computed(() => Number(props.size) <= 22);
    const w = computed(() => (small.value ? 7 : Number(props.size) <= 36 ? 5.2 : 4.2));
</script>

<style scoped>
    .aurora-logo {
        flex: none;
        color: var(--foreground);
    }
</style>
