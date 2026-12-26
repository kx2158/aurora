<template>
    <div class="nx-chat x-container">
        <div class="nx-head">
            <div>
                <h1 class="nx-title">{{ t('view.chatbox.title') }}</h1>
                <p class="nx-meta">{{ t('view.chatbox.subtitle') }}</p>
            </div>
            <div class="nx-switch">
                <button type="button" class="nx-chip" :class="{ on: chatboxStatusHidden }" :title="t('view.chatbox.hide_status_hint')" @click="setChatboxStatusHidden(!chatboxStatusHidden)">
                    {{ chatboxStatusHidden ? t('view.chatbox.show_status') : t('view.chatbox.hide_status') }}
                </button>
                <span class="nx-meta">{{ chatboxEnabled ? 'LIVE' : 'OFF' }}</span>
                <Switch :model-value="chatboxEnabled" :ariaLabel="t('view.chatbox.title')" @update:modelValue="setChatboxEnabled" />
            </div>
        </div>

            <div class="nx-card nx-panel">
                <h2 class="nx-h2">{{ t('view.chatbox.preview') }}</h2>
                <div class="nx-bubble" style="white-space: pre-line">{{ preview || '...' }}</div>
                <span class="nx-meta">{{ preview.length }} / 144</span>
            </div>

        <h2 class="nx-h2">{{ t('view.chatbox.integrations') }}</h2>
        <div class="nx-ints">
            <div v-for="def in INTEGRATIONS" :key="def.id" class="nx-int nx-card" :class="{ on: state[def.id]?.enabled }">
                <div class="nx-int-main">
                    <i :class="['nx-int-icon', def.icon]"></i>
                    <div class="nx-int-text">
                        <b>{{ def.name }}</b>
                        <span class="nx-meta">{{ def.desc }}</span>
                    </div>
                    <button
                        v-if="def.options || def.id === 'medialink' || def.id === 'status'"
                        type="button"
                        class="nx-custom"
                        @click="toggleOpen(def.id)">
                        {{ t('view.chatbox.customize') }} {{ open[def.id] ? 'v' : '>' }}
                    </button>
                    <span v-if="def.id !== 'status'" class="nx-slots" :title="t('view.chatbox.slot_hint')">
                        <button
                            v-for="sl in SLOTS"
                            :key="sl"
                            type="button"
                            class="nx-pill"
                            :class="{ on: state[def.id]?.slot === sl }"
                            @click="setSlot(def.id, sl)">
                            {{ sl.toUpperCase() }}
                        </button>
                    </span>
                    <span class="nx-badge" :class="{ off: !def.desktop }">DESKTOP</span>
                    <span class="nx-badge" :class="{ off: !def.vr }">VR</span>
                    <Switch
                        :model-value="state[def.id]?.enabled"
                        :ariaLabel="def.name"
                        @update:modelValue="(v) => setEnabled(def.id, v)" />
                </div>
                <div v-if="open[def.id]" class="nx-int-opts">
                    <template v-for="(opt, oi) in def.options || []" :key="opt.key || `h${oi}`">
                        <div v-if="opt.type === 'heading'" class="nx-full nx-opt-head">
                            <b>{{ opt.label }}</b>
                            <span v-if="opt.hint" class="nx-meta">{{ opt.hint }}</span>
                        </div>
                        <template v-else>
                        <label class="nx-meta">{{ opt.label }}</label>
                        <select
                            v-if="opt.type === 'select'"
                            class="a-select nx-wide"
                            :value="state[def.id][opt.key]"
                            @change="(e) => setOption(def.id, opt.key, e.target.value)">
                            <option v-for="c in opt.choices" :key="c.value" :value="c.value">{{ c.label }}</option>
                        </select>
                        <Switch
                            v-else-if="opt.type === 'bool'"
                            :model-value="!!state[def.id][opt.key]"
                            :ariaLabel="opt.label"
                            @update:modelValue="(v) => setOption(def.id, opt.key, v)" />
                        <Input
                            v-else
                            :type="opt.type === 'number' ? 'number' : 'text'"
                            :model-value="state[def.id][opt.key]"
                            :class="opt.small ? 'nx-small' : 'nx-wide'"
                            @update:modelValue="(v) => setOption(def.id, opt.key, opt.type === 'number' ? Number(v) : v)" />
                        </template>
                    </template>
                    <p v-if="def.id === 'status'" class="nx-meta nx-full">{{ t('view.chatbox.status_hint') }}</p>
                    <div v-if="def.id === 'status'" class="nx-full nx-pages-in">
                <h2 class="nx-h2">{{ t('view.chatbox.pages') }}</h2>
                <div v-for="(page, i) in pages" :key="i" class="nx-page" :class="{ dim: hiddenOf(i) }">
                    <span class="nx-num">{{ i + 1 }}</span>
                    <span class="nx-order">
                        <button type="button" class="nx-x" :disabled="i === 0" :aria-label="t('view.chatbox.move_up')" @click="movePage(i, i - 1)">&uarr;</button>
                        <button type="button" class="nx-x" :disabled="i === pages.length - 1" :aria-label="t('view.chatbox.move_down')" @click="movePage(i, i + 1)">&darr;</button>
                    </span>
                    <Input
                        :model-value="page"
                        maxlength="144"
                        class="nx-input"
                        @focus="focused = i"
                        @update:modelValue="(v) => editPage(i, v)" />
                    <span class="nx-slots">
                        <button
                            v-for="sl in SLOTS"
                            :key="sl"
                            type="button"
                            class="nx-pill"
                            :class="{ on: slotOf(i) === sl }"
                            @click="setSlotOfPage(i, sl)">
                            {{ sl.toUpperCase() }}
                        </button>
                    </span>
                    <button
                        type="button"
                        class="nx-pill"
                        :class="{ on: !hiddenOf(i) }"
                        :aria-pressed="!hiddenOf(i)"
                        :title="t('view.chatbox.page_visible_hint')"
                        @click="toggleHidden(i)">
                        {{ hiddenOf(i) ? t('view.chatbox.page_hidden') : t('view.chatbox.page_shown') }}
                    </button>
                    <button type="button" class="nx-x" :aria-label="t('common.actions.delete')" @click="removePage(i)">x</button>
                </div>
                <button v-if="pages.length < 12" type="button" class="nx-add" @click="addPage">+ {{ t('view.chatbox.add_page') }}</button>

                <h2 class="nx-h2 nx-mt">{{ t('view.chatbox.insert') }}</h2>
                <div class="nx-chips">
                    <button v-for="tok in shownTokens" :key="tok" type="button" class="nx-chip" @click="insertToken(tok)">{{ '{' + tok + '}' }}</button>
                </div>

                <div class="nx-opts">
                    <label class="nx-meta">{{ t('view.chatbox.afk_minutes') }}</label>
                    <Input type="number" min="1" max="120" :model-value="afkMinutes" class="nx-small" @change="onNumber($event, setAfkMinutes, () => afkMinutes)" />
                    <label class="nx-meta">{{ t('view.settings.aurora.chatbox_interval') }}</label>
                    <Input
                        type="number"
                        min="3"
                        max="60"
                        :model-value="chatboxInterval"
                        class="nx-small"
                        @change="onNumber($event, setChatboxInterval, () => chatboxInterval)" />
                    <label class="nx-meta">{{ t('view.chatbox.pad') }}</label>
                    <Input type="number" min="0" max="30" :model-value="chatboxPad" class="nx-small" @change="onNumber($event, setChatboxPad, () => chatboxPad)" />
                    <label class="nx-meta">{{ t('view.chatbox.typeout') }}</label>
                    <Switch :model-value="chatboxTypeout" :ariaLabel="t('view.chatbox.typeout')" @update:modelValue="setChatboxTypeout" />
                    <template v-if="chatboxTypeout">
                        <label class="nx-meta">{{ t('view.chatbox.type_ms') }}</label>
                        <Input type="number" min="500" max="30000" step="500" :model-value="chatboxTypeMs" class="nx-small" @change="onNumber($event, (v) => setTypewriterTimes('type', v), () => chatboxTypeMs)" />
                        <label class="nx-meta">{{ t('view.chatbox.hold_ms') }}</label>
                        <Input type="number" min="500" max="30000" step="500" :model-value="chatboxHoldMs" class="nx-small" @change="onNumber($event, (v) => setTypewriterTimes('hold', v), () => chatboxHoldMs)" />
                        <label class="nx-meta">{{ t('view.chatbox.erase_ms') }}</label>
                        <Input type="number" min="500" max="30000" step="500" :model-value="chatboxEraseMs" class="nx-small" @change="onNumber($event, (v) => setTypewriterTimes('erase', v), () => chatboxEraseMs)" />
                    </template>
                    <label class="nx-meta">{{ t('view.chatbox.live') }}</label>
                    <Switch :model-value="chatboxLive" :ariaLabel="t('view.chatbox.live')" @update:modelValue="setChatboxLive" />
                    <label class="nx-meta">{{ t('view.chatbox.no_bg') }}</label>
                    <Switch :model-value="chatboxNoBg" :ariaLabel="t('view.chatbox.no_bg')" @update:modelValue="setChatboxNoBg" />
                    <label class="nx-meta">{{ t('view.chatbox.typing_indicator') }}</label>
                    <Switch
                        :model-value="chatboxTypingIndicator"
                        :ariaLabel="t('view.chatbox.typing_indicator')"
                        @update:modelValue="setChatboxTypingIndicator" />
                    <label class="nx-meta">{{ t('view.chatbox.tw_indicator') }}</label>
                    <Switch :model-value="chatboxTwIndicator" :ariaLabel="t('view.chatbox.tw_indicator')" @update:modelValue="setChatboxTwIndicator" />
                    <label class="nx-meta">{{ t('view.chatbox.anim_speed') }}</label>
                    <Input
                        type="number"
                        min="1000"
                        max="5000"
                        step="100"
                        :model-value="chatboxAnimMs"
                        class="nx-small"
                        @change="onNumber($event, setChatboxAnimMs, () => chatboxAnimMs)" />
                    <label class="nx-meta">{{ t('view.settings.aurora.chatbox_notify') }}</label>
                    <Switch :model-value="chatboxNotify" :ariaLabel="t('view.settings.aurora.chatbox_notify')" @update:modelValue="setChatboxNotify" />
                </div>
            </div>
                    <div v-if="def.id === 'medialink'" class="nx-full nx-sessions">
                        <p v-if="!mediaSessions.length" class="nx-meta">{{ t('view.chatbox.no_media') }}</p>
                        <div v-for="m in mediaSessions" :key="m.id" class="nx-session">
                            <b>{{ friendlyApp(m.id) }}</b>
                            <span class="nx-meta nx-trunc">{{ m.title }}{{ m.artist ? ' - ' + m.artist : '' }}</span>
                            <button type="button" class="nx-pill" :class="{ on: !state.medialink.noArtist[m.id] }" @click="flip('noArtist', m.id)">ARTIST</button>
                            <button type="button" class="nx-pill" :class="{ on: !state.medialink.noTitle[m.id] }" @click="flip('noTitle', m.id)">TITLE</button>
                            <button type="button" class="nx-pill" :class="{ on: !state.medialink.hidden[m.id] }" @click="flip('hidden', m.id, true)">SHOW</button>
                            <span class="nx-meta">{{ m.playing ? 'PLAYING' : 'PAUSED' }}</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="nx-cols">
            <div class="nx-right">
                <div class="nx-card nx-panel">
                    <h2 class="nx-h2">{{ t('view.chatbox.send_now') }}</h2>
                    <Input
                        v-model="manual"
                        maxlength="144"
                        :placeholder="t('view.chatbox.manual_ph')"
                        @input="onManualInput"
                        @keydown.enter="sendManual" />
                    <div class="nx-actions">
                        <button type="button" class="nx-add" @click="sendManual">{{ t('view.chatbox.send') }}</button>
                        <span v-if="!gameRunning" class="nx-meta">{{ t('view.chatbox.game_off') }}</span>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
    import { computed, onDeactivated, onMounted, reactive, ref } from 'vue';
    import { useI18n } from 'vue-i18n';

    import { Input } from '@/components/ui/input';
    import { Switch } from '@/components/ui/switch';
    import {
        afkMinutes,
        chatboxEnabled,
        chatboxStatusHidden,
        setChatboxStatusHidden,
        chatboxAnimMs,
        chatboxLive,
        chatboxPad,
        chatboxTypeout,
        chatboxTypeMs,
        chatboxHoldMs,
        chatboxEraseMs,
        setTypewriterTimes,
        chatboxNoBg,
        chatboxTypingIndicator,
        chatboxTwIndicator,
        setChatboxTwIndicator,
        chatboxInterval,
        chatboxNotify,
        chatboxPreview,
        chatboxPages,
        chatboxPageSlots,
        chatboxPageHidden,
        initChatbox,
        sendChatboxNow,
        setChatboxEnabled,
        setChatboxAnimMs,
        liveTypeSend,
        setChatboxLive,
        setChatboxPad,
        setChatboxTypeout,
        setChatboxNoBg,
        setChatboxTypingIndicator,
        setChatboxInterval,
        setChatboxNotify,
        setAfkMinutes,
        setChatboxPages,
        setTyping
    } from '@/services/auroraChatbox';
    import { friendlyApp, initIntegrations, INTEGRATIONS, mediaSessions, setEnabled, setOption, setSlot, state } from '@/services/auroraIntegrations';
    import { moveItem } from '@/services/chatboxPages';
    import { devUnlocked } from '@/services/devLock';
    import { useGameStore } from '@/stores';

    const { t } = useI18n();
    const game = useGameStore();
    const shownTokens = computed(() => (devUnlocked.value ? [...tokens, 'unmutes'] : tokens));
    const tokens = ['time', 'date', 'world', 'players', 'friends', 'uptime', 'window', 'app', 'music', 'song', 'artist', 'cpu', 'ram', 'battery', 'afk', 'sparkle', 'dots', 'cursor', 'spin'];
    const focused = ref(0);
    const manual = ref('');

    onMounted(() => {
        initChatbox();
        initIntegrations();
    });

    const open = reactive({});
    function toggleOpen(id) {
        open[id] = !open[id];
    }
    // the per-session buttons store true for "off" (hidden, noArtist, noTitle)
    function flip(group, id) {
        state.medialink[group][id] = !state.medialink[group][id];
    }

    const pages = computed(() => chatboxPages.value);
    const gameRunning = computed(() => game.isGameRunning);
    const preview = computed(() => chatboxPreview.value || '');

    const SLOTS = ['top', 'rotate', 'bottom'];
    function slotOf(i) {
        return chatboxPageSlots.value[i] || 'rotate';
    }
    function setSlotOfPage(i, sl) {
        const slots = [...chatboxPageSlots.value];
        slots[i] = sl;
        setChatboxPages([...pages.value], slots);
    }
    function hiddenOf(i) {
        return chatboxPageHidden.value[i] === true;
    }
    function toggleHidden(i) {
        const next = [...chatboxPageHidden.value];
        next[i] = !next[i];
        setChatboxPages([...pages.value], chatboxPageSlots.value, next);
    }
    function movePage(from, to) {
        setChatboxPages(
            moveItem(pages.value, from, to),
            moveItem(chatboxPageSlots.value, from, to),
            moveItem(chatboxPageHidden.value, from, to)
        );
    }
    function editPage(i, v) {
        const next = [...pages.value];
        next[i] = v;
        setChatboxPages(next);
    }
    function addPage() {
        setChatboxPages([...pages.value, ''], [...chatboxPageSlots.value, 'rotate'], [...chatboxPageHidden.value, false]);
        focused.value = pages.value.length - 1;
    }
    function removePage(i) {
        setChatboxPages(
            pages.value.filter((_, idx) => idx !== i),
            chatboxPageSlots.value.filter((_, idx) => idx !== i),
            chatboxPageHidden.value.filter((_, idx) => idx !== i)
        );
        focused.value = 0;
    }
    function insertToken(tok) {
        const i = Math.min(focused.value, pages.value.length - 1);
        editPage(i, (pages.value[i] || '') + '{' + tok + '}');
    }
    // applied when you leave the field or press Enter: the setters keep a number inside its limits, and doing that on every
    // key turned a "15" into 35 while it was being typed
    function onNumber(e, set, get) {
        set(e.target.value);
        e.target.value = get();
    }
    // live typing sends every change as it happens; otherwise only the typing bubble shows until Enter
    function onManualInput() {
        if (chatboxLive.value) {
            liveTypeSend(manual.value);
        } else {
            setTyping(!!manual.value.trim());
        }
    }
    // going to another page with half a message must not leave the typing bubble on
    onDeactivated(() => {
        if (manual.value) setTyping(false);
    });
    function sendManual() {
        if (!manual.value.trim()) {
            return;
        }
        sendChatboxNow(manual.value);
        setTyping(false);
        manual.value = '';
    }
</script>

<style scoped>
    .nx-chat {
        height: 100%;
        overflow-y: auto;
        padding: 28px 32px 48px;
        display: flex;
        flex-direction: column;
        gap: 18px;
        max-width: 1144px;
        margin: 0 auto;
        width: 100%;
    }
    .nx-head {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 16px;
    }
    .nx-title {
        font-size: 1.55rem;
        font-weight: 600;
        letter-spacing: -0.01em;
    }
    .nx-meta {
        font-size: 0.78rem;
        color: var(--muted-foreground);
    }
    .nx-switch {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    .nx-cols {
        display: grid;
        grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
        gap: 16px;
        align-items: start;
    }
    .nx-right {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }
    .nx-card {
        border: 1px solid var(--a-line);
        border-radius: 16px;
        background: color-mix(in oklch, var(--card) 70%, transparent);
    }
    .nx-panel {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 20px 22px;
    }
    .nx-h2 {
        font-size: 0.78rem;
        font-weight: 500;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--muted-foreground);
    }
    .nx-mt {
        margin-top: 10px;
    }
    .nx-page {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 4px;
        border-radius: 12px;
    }
    .nx-num {
        width: 20px;
        text-align: center;
        font-size: 0.78rem;
        color: var(--muted-foreground);
        font-variant-numeric: tabular-nums;
    }
    .nx-input {
        flex: 1;
    }
    .nx-order {
        display: inline-flex;
    }
    .nx-page.dim {
        opacity: 0.55;
    }
    .nx-x:disabled {
        opacity: 0.3;
        cursor: default;
    }
    .nx-x {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        color: var(--muted-foreground);
    }
    .nx-x:hover {
        background: var(--a-soft);
        color: var(--foreground);
    }
    .nx-add {
        align-self: flex-start;
        height: 32px;
        padding: 0 14px;
        font-size: 0.82rem;
        border-radius: 999px;
        border: 1px solid var(--a-line);
    }
    .nx-add:hover {
        background: var(--a-soft);
    }
    .nx-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }
    .nx-chip {
        height: 28px;
        padding: 0 10px;
        font-size: 0.76rem;
        font-family: var(--xr-mono, ui-monospace, monospace);
        border-radius: 8px;
        background: var(--a-soft);
        border: 1px solid var(--a-line);
        color: var(--foreground);
    }
    .nx-chip:hover {
        border-color: var(--a-accent);
    }
    .nx-opts {
        display: grid;
        grid-template-columns: 1fr auto;
        align-items: center;
        gap: 10px 16px;
        margin-top: 8px;
        padding-top: 14px;
        border-top: 1px solid var(--a-line);
    }
    .nx-ints {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 8px;
    }
    .nx-int {
        padding: 12px 16px;
        transition: border-color 0.15s ease;
    }
    .nx-int.on {
        border-color: color-mix(in oklch, var(--a-accent) 45%, transparent);
    }
    .nx-int-main {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
    }
    .nx-int-icon {
        width: 32px;
        height: 32px;
        display: grid;
        place-items: center;
        font-size: 16px;
        border-radius: 10px;
        background: var(--a-soft);
        color: var(--foreground);
    }
    .nx-int-text {
        flex: 1;
        min-width: 180px;
        display: flex;
        flex-direction: column;
    }
    .nx-int-text b {
        font-size: 0.88rem;
        font-weight: 500;
    }
    .nx-custom {
        font-size: 0.78rem;
        color: var(--muted-foreground);
        padding: 4px 8px;
        border-radius: 8px;
    }
    .nx-custom:hover {
        color: var(--foreground);
        background: var(--a-soft);
    }
    .nx-badge {
        font-size: 0.68rem;
        padding: 2px 8px;
        border-radius: 999px;
        border: 1px solid var(--a-line);
        color: var(--muted-foreground);
    }
    .nx-badge.off {
        opacity: 0.35;
    }
    .nx-int-opts {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 10px 16px;
        margin-top: 12px;
        padding-top: 12px;
        border-top: 1px solid var(--a-line);
    }
    .nx-full {
        grid-column: 1 / -1;
    }
    .nx-sessions {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    .nx-session {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.82rem;
    }
    .nx-trunc {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .nx-slots {
        display: inline-flex;
        gap: 2px;
        padding: 2px;
        border-radius: 999px;
        background: var(--a-soft);
    }
    .nx-pill {
        height: 24px;
        padding: 0 9px;
        font-size: 0.7rem;
        border-radius: 999px;
        color: var(--muted-foreground);
    }
    .nx-pill.on {
        background: var(--background);
        color: var(--foreground);
        box-shadow: 0 1px 2px oklch(0 0 0 / 18%);
    }
    .nx-small {
        width: 90px;
    }
    .nx-wide {
        width: 280px;
    }
    .nx-bubble {
        padding: 14px 16px;
        border-radius: 14px;
        background: var(--a-soft);
        border: 1px solid var(--a-line);
        font-size: 0.9rem;
        line-height: 1.45;
        min-height: 64px;
    }
    .nx-actions {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    @media (max-width: 960px) {
        .nx-cols {
            grid-template-columns: minmax(0, 1fr);
        }
    }
    .nx-opt-head {
        display: flex;
        flex-direction: column;
        gap: 2px;
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px solid var(--border);
    }
    .nx-opt-head:first-child {
        margin-top: 0;
        padding-top: 0;
        border-top: none;
    }
    .nx-opt-head b {
        font-size: 0.86rem;
        font-weight: 600;
    }
    .nx-small {
        max-width: 140px;
    }
</style>
