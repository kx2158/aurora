<template>
    <div class="a-page">
        <div class="a-page-inner">
            <h1 class="a-title">{{ t('nav_aurora.space') }}</h1>
            <AuroraSpaceDrag />
            <NeonHeight />
        </div>
    </div>
</template>

<script setup>
    import { useI18n } from 'vue-i18n';

    import NeonHeight from '../../components/NeonHeight.vue';
    import AuroraSpaceDrag from '../../components/NeonSpaceDrag.vue';

    const { t } = useI18n();
</script>
