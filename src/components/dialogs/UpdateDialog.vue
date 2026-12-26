<template>
    <Dialog v-model:open="UpdateDialog.visible">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{{ t('dialog.vrcx_updater.header') }}</DialogTitle>
            </DialogHeader>
            <div class="mt-4">
                <template v-if="updateInProgress">
                    <Progress :model-value="updateProgress" class="w-full" />
                    <div class="mt-2 text-xs" v-text="updateProgressText()"></div>
                    <br />
                </template>
                <template v-else>
                    <div v-if="UpdateDialog.updatePending" style="margin-bottom: 16px">
                        <span>{{ pendingNeonInstall }}</span>
                        <br />
                        <span>{{ t('dialog.vrcx_updater.ready_for_update') }}</span>
                    </div>
                    <Tabs :model-value="branch" class="w-full" @update:modelValue="handleBranchChange">
                        <TabsList class="grid w-full grid-cols-2">
                            <TabsTrigger value="Stable">{{ t('dialog.vrcx_updater.branch_stable') }}</TabsTrigger>
                            <TabsTrigger value="Nightly">{{ t('dialog.vrcx_updater.branch_nightly') }}</TabsTrigger>
                        </TabsList>
                        <TabsContent value="Nightly">
                            <Alert variant="destructive">
                                <AlertCircle class="text-muted-foreground" />
                                <AlertTitle>{{ t('dialog.vrcx_updater.nightly_title') }}</AlertTitle>
                                <AlertDescription>
                                    {{ t('dialog.vrcx_updater.nightly_notice') }}
                                </AlertDescription>
                            </Alert>
                        </TabsContent>
                    </Tabs>
                    <FieldGroup class="mt-3">
                        <Field>
                            <FieldLabel>{{ t('dialog.vrcx_updater.release') }}</FieldLabel>
                            <FieldContent>
                                <Select
                                    :model-value="UpdateDialog.release"
                                    @update:modelValue="(v) => (UpdateDialog.release = v)">
                                    <SelectTrigger class="w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem
                                            v-for="item in UpdateDialog.releases"
                                            :key="item.name"
                                            :value="item.name">
                                            {{ item.tag_name }}
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </FieldContent>
                        </Field>
                    </FieldGroup>
                    <div
                        v-if="!UpdateDialog.updatePending && UpdateDialog.release === appVersion"
                        class="mt-3 text-xs text-muted-foreground">
                        <span>{{ t('dialog.vrcx_updater.latest_version') }}</span>
                    </div>
                </template>
            </div>

            <DialogFooter>
                <Button variant="secondary" class="mr-2" v-if="updateInProgress" @click="cancelUpdate">
                    {{ t('dialog.vrcx_updater.cancel') }}
                </Button>
                <Button
                    variant="default"
                    v-if="UpdateDialog.release !== pendingNeonInstall"
                    :disabled="
                        updateInProgress || !UpdateDialog.release || UpdateDialog.release === appVersion
                    "
                    @click="installNeonUpdate">
                    {{ t('dialog.vrcx_updater.download') }}
                </Button>
                <Button variant="default" v-if="!updateInProgress && pendingNeonInstall" @click="restartNeon(true)">
                    {{ t('dialog.vrcx_updater.install') }}
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<script setup>
    import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
    import { Field, FieldContent, FieldGroup, FieldLabel } from '@/components/ui/field';
    import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
    import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
    import { AlertCircle } from 'lucide-vue-next';
    import { Button } from '@/components/ui/button';
    import { Progress } from '@/components/ui/progress';
    import { storeToRefs } from 'pinia';
    import { useI18n } from 'vue-i18n';

    import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
    import { useNeonUpdaterStore } from '../../stores';

    const NeonUpdaterStore = useNeonUpdaterStore();

    const {
        appVersion,
        branch,
        UpdateDialog,
        pendingNeonInstall,
        updateInProgress,
        updateProgress
    } = storeToRefs(NeonUpdaterStore);
    const { installNeonUpdate, loadBranchVersions, restartNeon, updateProgressText, cancelUpdate } = NeonUpdaterStore;

    const { t } = useI18n();

    const handleBranchChange = (value) => {
        if (!value || value === branch.value) {
            return;
        }
        branch.value = value;
        loadBranchVersions();
    };
</script>
