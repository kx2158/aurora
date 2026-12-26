<template>
    <div class="a-page">
        <div class="a-page-inner">
            <h1 class="a-title">{{ t('nav_aurora.space') }}</h1>
            <AuroraSpaceDrag />
            <AuroraHeight />
        </div>
    </div>
</template>

<script setup>
    import { useI18n } from 'vue-i18n';

    import AuroraHeight from '../../components/AuroraHeight.vue';
    import AuroraSpaceDrag from '../../components/AuroraSpaceDrag.vue';

    const { t } = useI18n();
</script>
