<template>
    <div class="nhp" aria-hidden="true">
        <div class="nw-root nhp-root" :style="{ transform: 'scale(0.5)' }">
            <WristHud :layout="layout" :requests="sample" />
        </div>
    </div>
</template>

<script setup>
    import WristHud from '../vr/wrist/WristHud.vue';
    import '../vr/wrist/wrist.css';

    defineProps({
        layout: { type: String, required: true }
    });

    // made-up people, only for the preview
    const sample = [
        { id: 'a', name: 'Mika', ago: '3 days ago' },
        { id: 'b', name: 'Juno', ago: '2 weeks ago' },
        { id: 'c', name: 'Sol', ago: 'today' }
    ];
</script>

<style scoped>
    .nhp {
        position: relative;
        width: 230px;
        height: 150px;
        overflow: hidden;
        border-radius: 10px;
        background: #0c0d11;
    }
    .nhp-root {
        position: absolute;
        left: 0;
        top: 0;
        width: 512px;
        height: 512px;
        transform-origin: 0 0;
    }
    .nhp-root :deep(.nw-hud) {
        left: 0;
    }
</style>
