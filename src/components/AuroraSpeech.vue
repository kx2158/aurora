<template>
    <section class="a-card stt-card">
        <div class="flex items-center gap-3">
            <h2 class="a-h2 flex-1"><AuroraIcon name="mic" :size="15" /> {{ t('view.speech.title') }}</h2>
            <span class="a-pill" :class="badge.tone">{{ badge.text }}</span>
        </div>
        <p class="a-note mb-4">{{ t('view.speech.desc') }}</p>

        <div class="stt-controls">
            <div v-if="phase === 'download' || phase === 'downloading'" class="stt-group">
                <button type="button" class="a-btn" :disabled="phase === 'downloading'" @click="downloadSttModel">
                    {{ phase === 'downloading' ? t('view.speech.downloading', { n: Math.round(status?.progress || 0) }) : t('view.speech.download') }}
                </button>
                <p class="a-note">{{ t('view.speech.download_note') }}</p>
                <label class="stt-mic">
                    <span class="a-note">{{ t('view.speech.silero') }}</span>
                    <input type="checkbox" :checked="sttSilero" @change="(e) => setSttSilero(e.target.checked)" />
                </label>
                <label class="stt-mic">
                    <span class="a-note">{{ t('view.speech.model') }}</span>
                    <select class="a-input" :value="sttModelId" :disabled="phase === 'downloading'" @change="(e) => setSttModel(e.target.value)">
                        <option value="ultra">{{ t('view.speech.model_ultra') }}</option>
                        <option value="v3">{{ t('view.speech.model_v3') }}</option>
                        <option value="v2">{{ t('view.speech.model_v2') }}</option>
                    </select>
                </label>
            </div>

            <div v-else-if="phase !== 'unavailable'" class="stt-group">
                <div class="flex items-center gap-3">
                    <button type="button" class="a-btn" :disabled="phase === 'busy'" @click="toggleStt">
                        <AuroraIcon name="mic" :size="14" />
                        {{ phase === 'listening' ? t('view.speech.stop') : t('view.speech.talk') }}
                    </button>
                    <div class="stt-meter" :aria-label="t('view.speech.level')">
                        <i :style="{ width: `${Math.round((status?.level || 0) * 100)}%` }"></i>
                    </div>
                </div>
                <label class="a-switch">
                    <input type="checkbox" :checked="sttAutoMic" @change="(e) => setSttAutoMic(e.target.checked)" />
                    <span class="a-switch-track"><span class="a-switch-knob"></span></span>
                    <span class="flex-1">{{ t('view.speech.auto_mic') }}</span>
                </label>
                <p class="a-note">
                    {{ sttAutoMic ? t('view.speech.auto_mic_note', { mic: sttActiveDevice || t('view.speech.mic_default') }) : t('view.speech.auto_mic_off') }}
                </p>
                <label class="stt-mic">
                    <span class="a-note">{{ t('view.speech.mic') }}</span>
                    <select
                        class="a-input"
                        :value="sttDevice"
                        :disabled="phase === 'listening'"
                        @focus="refreshDevices"
                        @change="(e) => setSttDevice(e.target.value)">
                        <option value="">{{ t('view.speech.mic_default') }}</option>
                        <option v-for="d in sttDevices" :key="d.index" :value="d.name">{{ d.name }}</option>
                    </select>
                </label>
                <label class="stt-mic">
                    <span class="a-note">{{ t('view.speech.capture') }}</span>
                    <select
                        class="a-input"
                        :value="sttCapture"
                        :disabled="phase === 'listening'"
                        @change="(e) => setSttCapture(e.target.value)">
                        <option value="rust">{{ t('view.speech.capture_rust') }}</option>
                        <option value="builtin">{{ t('view.speech.capture_builtin') }}</option>
                    </select>
                    <span v-if="status?.captureUsed" class="a-note">
                        {{
                            status.captureUsed === 'rust'
                                ? t('view.speech.capture_info', { info: status.captureInfo || '?' })
                                : t('view.speech.capture_info_builtin')
                        }}
                    </span>
                </label>
                <label class="stt-mic">
                    <span class="a-note">{{ t('view.speech.pause', { n: Math.round(sttPause * 1000) }) }}</span>
                    <input
                        type="range"
                        min="0.1"
                        max="1.5"
                        step="0.05"
                        :value="sttPause"
                        @input="(e) => setSttPause(e.target.value)" />
                </label>
                <label class="stt-mic">
                    <span class="a-note">{{ t('view.speech.hold', { n: sttHoldScale.toFixed(1) }) }}</span>
                    <input
                        type="range"
                        min="0.3"
                        max="3"
                        step="0.1"
                        :value="sttHoldScale"
                        @input="(e) => setSttHoldScale(e.target.value)" />
                </label>
                <label class="stt-mic">
                    <span class="a-note">{{ t('view.speech.sensitivity') }}</span>
                    <select class="a-input" :value="sttSensitivity" @change="(e) => setSttSensitivity(e.target.value)">
                        <option value="high">{{ t('view.speech.sens_high') }}</option>
                        <option value="normal">{{ t('view.speech.sens_normal') }}</option>
                        <option value="low">{{ t('view.speech.sens_low') }}</option>
                    </select>
                </label>
                <label class="stt-mic">
                    <span class="a-note">{{ t('view.speech.model') }}</span>
                    <select class="a-input" :value="sttModelId" :disabled="phase === 'listening'" @change="(e) => setSttModel(e.target.value)">
                        <option value="ultra">{{ t('view.speech.model_ultra') }}</option>
                        <option value="v3">{{ t('view.speech.model_v3') }}</option>
                        <option value="v2">{{ t('view.speech.model_v2') }}</option>
                    </select>
                    <span class="a-note">{{ t('view.speech.model_note') }}</span>
                </label>
                <div class="stt-mic">
                    <button type="button" class="a-btn" @click="openSttRecordings">{{ t('view.speech.recordings') }}</button>
                    <span class="a-note">{{ t('view.speech.recordings_note') }}</span>
                </div>
                <label class="a-switch">
                    <input type="checkbox" :checked="sttFillers" @change="(e) => setSttFillers(e.target.checked)" />
                    <span class="a-switch-track"><span class="a-switch-knob"></span></span>
                    <span class="flex-1">{{ t('view.speech.fillers') }}</span>
                </label>
                <label class="a-switch">
                    <input type="checkbox" :checked="sttSound" @change="(e) => setSttSound(e.target.checked)" />
                    <span class="a-switch-track"><span class="a-switch-knob"></span></span>
                    <span class="flex-1">{{ t('view.speech.sound') }}</span>
                </label>
                <p class="a-note">{{ t('view.speech.sound_note') }}</p>
                <label class="a-switch">
                    <input type="checkbox" :checked="sttTyping" @change="(e) => setSttTyping(e.target.checked)" />
                    <span class="a-switch-track"><span class="a-switch-knob"></span></span>
                    <span class="flex-1">{{ t('view.speech.typing') }}</span>
                </label>
                <label class="a-switch">
                    <input type="checkbox" :checked="sttBoost" @change="(e) => setSttBoost(e.target.checked)" />
                    <span class="a-switch-track"><span class="a-switch-knob"></span></span>
                    <span class="flex-1">{{ t('view.speech.boost') }}</span>
                </label>
                <label class="a-switch">
                    <input type="checkbox" :checked="sttToChatbox" @change="(e) => setSttToChatbox(e.target.checked)" />
                    <span class="a-switch-track"><span class="a-switch-knob"></span></span>
                    <span class="flex-1">{{ t('view.speech.to_chatbox') }}</span>
                </label>
            </div>

            <p v-if="status?.error" class="a-note stt-error">{{ status.error }}</p>
            <p v-if="phase === 'unavailable'" class="a-note">{{ t('view.speech.unavailable') }}</p>

            <ul v-if="sttHistory.length" class="stt-history">
                <li v-for="h in sttHistory" :key="h.at">
                    <span class="stt-text">{{ h.text }}</span>
                    <span class="stt-ms">{{ h.ms }} ms</span>
                </li>
            </ul>
            <p class="a-note">{{ t('view.speech.how') }}</p>
        </div>
    </section>
</template>

<script setup>
    import { computed, onBeforeUnmount, onMounted } from 'vue';
    import { useI18n } from 'vue-i18n';

    import {
        downloadSttModel,
        initSpeech,
        refreshDevices,
        openSttRecordings,
        setSttBoost,
        setSttCapture,
        setSttHoldScale,
        setSttSound,
        setSttAutoMic,
        setSttPause,
        setSttFillers,
        setSttTyping,
        sttFillers,
        sttSound,
        sttAutoMic,
        sttActiveDevice,
        sttTyping,
        sttPause,
        sttHoldScale,
        setSttModel,
        setSttSensitivity,
        setSttSilero,
        sttModelId,
        sttSensitivity,
        sttSilero,
        setSttDevice,
        sttBoost,
        sttCapture,
        setSttToChatbox,
        sttDevice,
        sttDevices,
        sttHistory,
        sttPhaseNow,
        sttStatus,
        sttToChatbox,
        toggleStt
    } from '../services/auraSpeech';

    const { t } = useI18n();
    const status = sttStatus;
    const phase = computed(() => sttPhaseNow());
    const badge = computed(() => {
        const map = {
            listening: ['ok', 'listening'],
            busy: ['ok', 'busy'],
            idle: ['', 'ready'],
            download: ['warn', 'no_model'],
            downloading: ['warn', 'downloading_badge'],
            unavailable: ['', 'off']
        };
        const [tone, key] = map[phase.value] || ['', 'off'];
        return { tone, text: t(`view.speech.state_${key}`) };
    });

    onMounted(initSpeech);
    onBeforeUnmount(() => {});
</script>

<style scoped>
    .stt-mic {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    .stt-controls,
    .stt-group {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }
    .stt-meter {
        flex: 1;
        height: 8px;
        border-radius: 99px;
        background: var(--a-line, rgba(255, 255, 255, 0.1));
        overflow: hidden;
    }
    .stt-meter i {
        display: block;
        height: 100%;
        background: var(--a-accent, #b4b4b4);
        transition: width 0.12s linear;
    }
    .stt-error {
        color: #ff8a8a;
    }
    .stt-history {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin: 0;
        padding: 0;
        list-style: none;
    }
    .stt-history li {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        font-size: 0.85rem;
    }
    .stt-ms {
        flex: none;
        color: var(--a-muted);
    }
</style>
