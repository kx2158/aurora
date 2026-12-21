<template>
    <div class="x-container">
        <div class="px-5 pb-6">
            <span class="header">{{ t('nav_aurora.speech') }}</span>
            <div class="mt-5">
                <AuroraSpeech />
            </div>
        </div>
    </div>
</template>

<script setup>
    import { useI18n } from 'vue-i18n';

    import AuroraSpeech from '../../components/AuroraSpeech.vue';

    const { t } = useI18n();
</script>
