<template>
    <div class="nw-media" :class="'nw-media-' + kind" :style="box">
        <button v-for="m in w.media" :key="m.cmd" type="button" class="nw-mb" :class="{ on: m.on }" :aria-label="m.label" @click="emit('press', m.cmd)">
            <AuroraIcon :name="m.icon" :size="size" :stroke="1.9" />
            <i v-if="m.badge" class="nw-mbadge">{{ m.badge }}</i>
        </button>
    </div>
</template>

<script setup>
    import AuroraIcon from '../../components/AuroraIcon.vue';

    defineProps({
        w: { type: Object, required: true },
        // pill (glass, slab, pulse), island, cyber, text (readout, strip), grid (orbit)
        kind: { type: String, default: 'pill' },
        box: { type: String, default: '' },
        size: { type: Number, default: 24 }
    });
    const emit = defineEmits(['press']);
</script>
