<template>
    <AlertDialog :open="open">
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>{{ t('view.space_drag.notice_title') }}</AlertDialogTitle>
                <AlertDialogDescription class="whitespace-normal">
                    {{ t('view.space_drag.notice_body') }}
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <Button @click="close">{{ t('view.space_drag.notice_ok') }}</Button>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<script setup>
    import { onMounted, ref } from 'vue';
    import { useI18n } from 'vue-i18n';

    import {
        AlertDialog,
        AlertDialogContent,
        AlertDialogDescription,
        AlertDialogFooter,
        AlertDialogHeader,
        AlertDialogTitle
    } from '@/components/ui/alert-dialog';
    import { Button } from '@/components/ui/button';

    import configRepository from '../services/config';

    // shown once, the first time Neon starts with this version
    const KEY = 'Neon_spaceDragNoticeSeen';
    const { t } = useI18n();
    const open = ref(false);

    onMounted(async () => {
        try {
            if ((await configRepository.getString(KEY, '')) !== '1') open.value = true;
        } catch {
            // no config yet: stay quiet rather than block the app
        }
    });

    function close() {
        open.value = false;
        configRepository.setString(KEY, '1').catch(() => {});
    }
</script>
