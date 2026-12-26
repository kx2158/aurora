<template>
    <div class="seg-row">
        <h3>{{ label }}</h3>
        <div role="group" :aria-label="label">
            <button v-for="o in options" :key="String(o.id)" type="button" :aria-pressed="o.id === modelValue" :class="{ on: o.id === modelValue }" @click="emit('update:modelValue', o.id)">{{ o.name }}</button>
        </div>
    </div>
</template>

<script setup>
    /** A labelled row of choices, one of them picked. */
    defineProps({
        label: { type: String, required: true },
        options: { type: Array, required: true },
        modelValue: { type: [String, Number, Boolean], required: true }
    });
    const emit = defineEmits(['update:modelValue']);
</script>

<style scoped>
    .seg-row h3 {
        margin-bottom: 7px;
        font-size: 0.95rem;
        font-weight: 600;
    }
    .seg-row > div {
        display: flex;
        gap: 3px;
        padding: 4px;
        border-radius: 999px;
        background: var(--muted);
    }
    .seg-row button {
        flex: 1;
        min-width: 0;
        min-height: 38px;
        padding: 0 8px;
        border-radius: 999px;
        font-size: 0.95rem;
        font-weight: 600;
    }
    .seg-row button:hover:not(.on) {
        background: var(--accent);
    }
    .seg-row button.on {
        background: var(--foreground);
        color: var(--primary-foreground);
    }
</style>
