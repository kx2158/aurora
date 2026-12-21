<template>
    <div class="x-container">
        <div class="px-5 pb-8">
            <span class="header">{{ t('nav_aurora.guide') }}</span>
            <p class="a-note mt-3 mb-4">{{ t('view.guide.intro') }}</p>
            <input v-model="query" class="a-input mb-5 w-full max-w-md" type="search" :placeholder="t('view.guide.search')" />

            <p v-if="!sections.length" class="a-note">{{ t('view.guide.none') }}</p>

            <section v-for="s in sections" :id="`guide-${s.id}`" :key="s.id" class="a-card mb-4">
                <h2 class="a-h2 flex items-center gap-2">
                    <AuroraIcon :name="s.icon" :size="15" />
                    <span class="flex-1">{{ s.title }}</span>
                    <span v-if="s.vr" class="a-pill">{{ t('view.guide.in_vr') }}</span>
                </h2>
                <p class="a-note mb-3">{{ s.about }}</p>
                <ol class="guide-steps">
                    <li v-for="(step, i) in s.steps" :key="i">{{ step }}</li>
                </ol>
            </section>
        </div>
    </div>
</template>

<script setup>
    import { computed, ref } from 'vue';
    import { useI18n } from 'vue-i18n';

    import AuroraIcon from '../../components/AuroraIcon.vue';
    import { searchGuide } from '../../services/neonGuide';

    const { t } = useI18n();
    const query = ref('');
    const sections = computed(() => searchGuide(query.value));
</script>

<style scoped>
    .guide-steps {
        margin: 0;
        padding-left: 1.4rem;
        list-style: decimal;
    }
    .guide-steps li {
        margin: 0 0 0.45rem;
        line-height: 1.5;
        font-size: 0.86rem;
    }
</style>
