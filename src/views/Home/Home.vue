<template>
    <div class="a-page">
        <div class="a-page-inner">
            <header class="nh-head">
                <h1 class="a-title">{{ editing ? t('view.neon.home_edit_title') : greeting }}</h1>
                <template v-if="editing">
                    <button type="button" class="a-btn nh-big" @click="resetHome">{{ t('view.neon.start_over') }}</button>
                    <button type="button" class="a-btn nh-big nh-done" @click="editing = false">{{ t('view.neon.done') }}</button>
                </template>
                <template v-else>
                    <label class="nh-search">
                        <AuroraIcon name="search" :size="17" />
                        <input v-model="searchText" :placeholder="t('view.home.search_placeholder')" :aria-label="t('view.home.search_placeholder')" @keydown.enter.prevent="runSearch" @keydown.esc="searchText = ''" />
                    </label>
                    <button type="button" class="a-btn nh-big" @click="editing = true">{{ t('view.neon.home_edit') }}</button>
                </template>
            </header>

            <section v-if="editing" class="a-card nh-tray" :aria-label="t('view.neon.add_widget')">
                <button v-for="w in tray" :key="w.id" type="button" class="a-btn nh-big" @click="addWidget(w.id)">+ {{ t('view.neon.widget.' + w.id) }}</button>
                <span v-if="!tray.length">{{ t('view.neon.home_all') }}</span>
            </section>

            <div class="nh-grid" :class="{ editing }">
                <section
                    v-for="([id, size], i) in homeLayout"
                    :key="id"
                    class="a-card nh-w"
                    :class="['s' + size, { dragging: drag === id, over: over === id && drag !== id }]"
                    :aria-label="t('view.neon.widget.' + id)"
                    :draggable="editing"
                    @dragstart="onDragStart($event, id)"
                    @dragover="onDragOver($event, id)"
                    @drop.prevent="onDrop(i)"
                    @dragend="drag = over = null">
                    <h2 class="nh-h">
                        {{ t('view.neon.widget.' + id) }}
                        <span class="nh-aside">{{ aside[id] }}</span>
                    </h2>

                    <div v-if="id === 'switches'" class="nh-switches">
                        <button v-for="s in switches" :key="s.id" type="button" :class="{ on: s.on }" :aria-pressed="s.on" @click="s.flip">
                            <span>{{ s.name }}</span>
                            <span class="nh-state">{{ s.on ? t('view.neon.on') : t('view.neon.off') }}</span>
                        </button>
                    </div>

                    <template v-else-if="id === 'battery'">
                        <div v-if="devices.length" class="nh-batteries">
                            <div v-for="d in devices" :key="d.name" class="nh-bat" :class="{ low: d.pct >= 0 && d.pct < 20, mid: d.pct >= 20 && d.pct < 40 }">
                                <span>{{ d.name }}</span>
                                <b>{{ d.pct < 0 ? '--' : d.pct + '%' }}<template v-if="d.charging">+</template></b>
                                <i><em :style="{ width: Math.max(0, d.pct) + '%' }"></em></i>
                            </div>
                        </div>
                        <p v-else class="nh-empty">{{ t('view.neon.battery_empty') }}</p>
                    </template>

                    <template v-else-if="id === 'friends'">
                        <div v-if="online.length" class="nh-list">
                            <button v-for="f in online" :key="f.id" type="button" class="nh-person" @click="showUserDialog(f.id)">
                                <span class="nh-face" aria-hidden="true">{{ initial(f.name) }}</span>
                                <span class="nh-two"><b>{{ f.name }}</b><span>{{ f.ref?.statusDescription || f.ref?.status || '' }}</span></span>
                            </button>
                        </div>
                        <p v-else class="nh-empty">{{ t('view.home.nobody') }}</p>
                    </template>

                    <div v-else-if="id === 'here'" class="nh-bottom">
                        <b class="nh-mid">{{ hereName || t('view.neon.here_empty') }}</b>
                        <span v-if="hereName">{{ t('view.neon.here_people', { n: hereCount }) }}</span>
                    </div>

                    <div v-else-if="id === 'week'" class="nh-bars">
                        <div v-for="(b, k) in stats.bars" :key="b.label" :title="b.ms ? fmtDuration(b.ms) : ''">
                            <i :class="{ now: k === stats.bars.length - 1 }" :style="{ height: barHeight(b.ms) + '%' }"></i><span>{{ b.label }}</span>
                        </div>
                    </div>

                    <div v-else-if="id === 'song'" class="nh-bottom">
                        <b class="nh-mid">{{ sysInfo.song || t('view.neon.song_empty') }}</b>
                        <span v-if="sysInfo.artist">{{ sysInfo.artist }}</span>
                        <div v-if="sysInfo.song" class="nh-media">
                            <button v-for="m in media" :key="m.cmd" type="button" class="a-btn" :aria-label="m.name" @click="neonCommand(m.cmd)"><AuroraIcon :name="m.icon" :size="18" /></button>
                        </div>
                    </div>

                    <div v-else-if="id === 'clock'" class="nh-bottom"><b class="nh-huge">{{ clock }}</b><span>{{ dateText }}</span></div>

                    <div v-else-if="id === 'timer'" class="nh-bottom">
                        <span v-if="nextAlarm">{{ t('view.neon.next_alarm', { time: nextAlarm }) }}</span>
                        <div class="nh-media">
                            <button v-for="m in [15, 30, 60]" :key="m" type="button" class="a-btn" @click="addTimer(m)">{{ m === 60 ? '1 h' : m + ' min' }}</button>
                        </div>
                    </div>

                    <template v-else-if="id === 'worlds'">
                        <div v-if="stats.recent.length" class="nh-list">
                            <button v-for="w in stats.recent.slice(0, 8)" :key="w.id" type="button" class="nh-person" @click="showWorldDialog(w.id)">
                                <span class="nh-two"><b>{{ w.name }}</b><span>{{ t('view.home.visits', { n: w.visits }) }}, {{ fmtDuration(w.time) }}</span></span>
                            </button>
                        </div>
                        <p v-else class="nh-empty">{{ t('view.home.empty') }}</p>
                    </template>

                    <template v-else-if="id === 'met'">
                        <div v-if="stats.met.length" class="nh-list">
                            <button v-for="p in stats.met" :key="p.id" type="button" class="nh-person" @click="showUserDialog(p.id)">
                                <span class="nh-face" aria-hidden="true">{{ initial(p.name) }}</span>
                                <span class="nh-two"><b>{{ p.name }}</b><span>{{ t('view.home.met_in', { n: p.n }) }}</span></span>
                            </button>
                        </div>
                        <p v-else class="nh-empty">{{ t('view.neon.met_empty') }}</p>
                    </template>

                    <div v-else-if="id === 'today'" class="nh-bottom"><b class="nh-huge">{{ fmtDuration(stats.today) }}</b><span>{{ t('view.neon.today_week', { w: fmtDuration(stats.week) }) }}</span></div>
                    <div v-else-if="id === 'total'" class="nh-bottom"><b class="nh-huge">{{ fmtDuration(stats.total) }}</b><span>{{ t('view.neon.total_worlds', { n: stats.worldCount }) }}</span></div>

                    <template v-else-if="id === 'notes'">
                        <div v-if="pendingNotes.length" class="nh-list">
                            <button v-for="f in pendingNotes.slice(0, 6)" :key="f.id" type="button" class="nh-person" @click="addNote(f)">
                                <span class="nh-face" aria-hidden="true">{{ initial(f.name) }}</span>
                                <span class="nh-two"><b>{{ f.name }}</b><span>{{ t('view.home.add_note') }}</span></span>
                            </button>
                        </div>
                        <p v-else class="nh-empty">{{ t('view.neon.notes_empty') }}</p>
                    </template>

                    <template v-else-if="id === 'memories'">
                        <div v-if="stats.memories.length" class="nh-list">
                            <button v-for="m in stats.memories" :key="m.at" type="button" class="nh-person" @click="showWorldDialog(m.id)">
                                <span class="nh-two"><b>{{ m.name }}</b><span>{{ m.at.slice(0, 4) }}, {{ fmtDuration(m.time) }}</span></span>
                            </button>
                        </div>
                        <p v-else class="nh-empty">{{ t('view.neon.memories_empty') }}</p>
                    </template>

                    <div v-if="editing" class="nh-tools">
                        <button type="button" :disabled="!i" :aria-label="t('view.neon.move_back')" @click="moveWidget(i, i - 1)">&larr;</button>
                        <button type="button" :disabled="i === homeLayout.length - 1" :aria-label="t('view.neon.move_on')" @click="moveWidget(i, i + 1)">&rarr;</button>
                        <button type="button" @click="resizeWidget(id)">{{ t('view.neon.size') }}</button>
                        <button type="button" class="nh-del" @click="removeWidget(id)">{{ t('view.neon.remove') }}</button>
                    </div>
                </section>
            </div>
        </div>
    </div>
</template>

<script setup>
    import { computed, onActivated, onDeactivated, onMounted, ref, watch } from 'vue';
    import { useI18n } from 'vue-i18n';

    import { showUserDialog } from '../../coordinators/userCoordinator';
    import { showWorldDialog } from '../../coordinators/worldCoordinator';
    import { addTimer, nextAlarmTime } from '../../services/auroraAlarms';
    import { chatboxEnabled, setChatboxEnabled, sysInfo } from '../../services/auroraChatbox';
    import { mm, toggleMusicMic } from '../../services/auroraMusicMic';
    import { clearPending, initPendingNotes, pendingNotes } from '../../services/auroraNotes';
    import { dragSettings, updateDragSettings } from '../../services/auroraSpaceDrag';
    import { fmtDuration, loadStats } from '../../services/auroraStats';
    import { neonCommand, vrDevices } from '../../services/auroraVrBridge';
    import { addWidget, homeLayout, loadHome, moveWidget, removeWidget, resetHome, resizeWidget } from '../../services/neonHome';
    import { moveItem, WIDGETS } from '../../services/neonSetup';
    import { allDevices, buildDevices, lowestOf, withBattery } from '../../vr/wrist/trackers';
    import AuroraIcon from '../../components/AuroraIcon.vue';
    import { useFriendStore, useLocationStore } from '../../stores';
    import { useQuickSearchStore } from '../../stores/quickSearch';

    const { t } = useI18n();
    const friendStore = useFriendStore();
    const locationStore = useLocationStore();
    const quickSearchStore = useQuickSearchStore();

    // ---- layout ----
    const editing = ref(false);
    const drag = ref(null);
    const over = ref(null);
    const tray = computed(() => WIDGETS.filter((w) => !homeLayout.value.some((x) => x[0] === w.id)));
    function onDragStart(e, id) {
        drag.value = id;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', id);
    }
    function onDragOver(e, id) {
        if (!drag.value) return;
        e.preventDefault();
        over.value = id;
    }
    function onDrop(to) {
        const from = homeLayout.value.findIndex((x) => x[0] === drag.value);
        if (from !== -1 && moveItem(homeLayout.value, from, to) !== homeLayout.value) moveWidget(from, to);
        drag.value = null;
        over.value = null;
    }

    // ---- search ----
    const searchText = ref('');
    function runSearch() {
        quickSearchStore.open();
        if (searchText.value) quickSearchStore.setQuery(searchText.value);
        searchText.value = '';
    }

    // ---- data ----
    const now = ref(new Date());
    let timer = null;
    const stats = ref({ total: 0, today: 0, week: 0, longest: 0, streak: 0, sessions: 0, worldCount: 0, met: [], memories: [], recent: [], top: [], bars: [] });
    async function refreshStats() {
        try {
            stats.value = await loadStats();
        } catch (e) {
            console.error('Neon stats', e);
        }
    }
    onMounted(() => {
        loadHome();
        initPendingNotes();
    });
    // the page is kept when you leave it: only read the database and move the clock while it is on screen
    onActivated(() => {
        now.value = new Date();
        refreshStats();
        let ticks = 0;
        clearInterval(timer);
        timer = setInterval(() => {
            now.value = new Date();
            if (++ticks % 12 === 0) refreshStats();
        }, 5000);
    });
    onDeactivated(() => {
        clearInterval(timer);
        timer = null;
    });
    watch(() => locationStore.lastLocation?.location, () => timer && refreshStats());

    const clock = computed(() => now.value.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    const dateText = computed(() => now.value.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }));
    const greeting = computed(() => {
        const h = now.value.getHours();
        return t(h < 5 ? 'view.home.night' : h < 12 ? 'view.home.morning' : h < 18 ? 'view.home.afternoon' : 'view.home.evening');
    });
    const online = computed(() => (friendStore.onlineFriends || []).slice(0, 12));
    const onlineCount = computed(() => friendStore.onlineFriendCount ?? online.value.length);
    const hereName = computed(() => locationStore.lastLocation?.name || '');
    const hereCount = computed(() => locationStore.lastLocation?.playerList?.size ?? 0);
    const maxBar = computed(() => Math.max(1, ...stats.value.bars.map((b) => b.ms)));
    const barHeight = (ms) => (ms ? Math.max(5, Math.round((ms / maxBar.value) * 100)) : 2);
    const devices = computed(() => allDevices(buildDevices(vrDevices.value)));
    const nextAlarm = computed(() => nextAlarmTime(undefined, now.value));
    const media = computed(() => [
        { cmd: 'mPrev', icon: 'prev', name: t('view.neon.prev') },
        { cmd: 'mPlay', icon: sysInfo.value.musicPlaying ? 'pause' : 'play', name: t('view.neon.play') },
        { cmd: 'mNext', icon: 'next', name: t('view.neon.next') }
    ]);
    const switches = computed(() => [
        { id: 'mic', name: t('nav_aurora.mic'), on: !!mm.value.running, flip: toggleMusicMic },
        { id: 'chat', name: t('nav_aurora.chatbox'), on: chatboxEnabled.value, flip: () => setChatboxEnabled(!chatboxEnabled.value) },
        { id: 'mute', name: t('view.neon.mute'), on: !!mm.value.micMuted, flip: () => neonCommand('mmMute') },
        { id: 'drag', name: t('view.neon.space_drag'), on: !!dragSettings.value.enabled, flip: () => updateDragSettings({ enabled: !dragSettings.value.enabled }) }
    ]);
    const aside = computed(() => {
        const low = lowestOf(withBattery(devices.value));
        return {
            battery: low && low.pct < 40 ? t('view.neon.battery_low', { name: low.name }) : '',
            friends: onlineCount.value || '',
            week: stats.value.week ? fmtDuration(stats.value.week) : '',
            met: stats.value.met.length || '',
            worlds: stats.value.worldCount || ''
        };
    });

    const initial = (name) => String(name || '?').trim().charAt(0).toUpperCase();
    function addNote(f) {
        showUserDialog(f.id);
        clearPending(f.id);
    }
</script>

<style scoped>
    .nh-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px 12px;
    }
    .nh-head h1 {
        margin-right: auto;
    }
    .nh-big {
        min-height: 42px;
        padding-inline: 18px;
        font-weight: 600;
    }
    .nh-done {
        background: var(--foreground) !important;
        color: var(--primary-foreground) !important;
    }
    .nh-search {
        display: flex;
        align-items: center;
        gap: 10px;
        flex: 0 1 300px;
        min-height: 42px;
        padding: 0 16px;
        border-radius: 999px;
        background: var(--g-fill-2, var(--card));
        color: var(--a-muted);
    }
    .nh-search input {
        flex: 1;
        min-width: 0;
        border: 0;
        outline: 0;
        background: none;
        color: var(--foreground);
        font-size: 0.95rem;
    }
    .nh-search input::placeholder {
        color: var(--a-muted);
        opacity: 1;
    }
    .nh-search:focus-within {
        outline: 2px solid var(--ring);
    }
    .nh-tray {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        padding: 14px;
    }
    .nh-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr));
        grid-auto-rows: 172px;
        grid-auto-flow: dense;
        gap: 14px;
    }
    .nh-w {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
        overflow: hidden;
        padding: 18px 20px;
    }
    .s2,
    .s4 {
        grid-column: span 2;
    }
    .s3,
    .s4 {
        grid-row: span 2;
    }
    .editing .nh-w {
        cursor: grab;
        outline: 2px solid color-mix(in srgb, var(--foreground) 45%, transparent);
        outline-offset: -2px;
    }
    .editing .nh-w > :not(.nh-tools, .nh-h) {
        pointer-events: none;
    }
    .nh-w.dragging {
        opacity: 0.4;
    }
    .nh-w.over {
        outline: 4px solid var(--foreground);
        outline-offset: -4px;
    }
    .nh-h {
        display: flex;
        align-items: baseline;
        gap: 8px;
        font-size: 0.95rem;
        font-weight: 600;
        color: var(--a-muted);
    }
    .nh-aside {
        margin-left: auto;
        font-weight: 500;
        white-space: nowrap;
    }
    .nh-bottom {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin-top: auto;
        min-width: 0;
        color: var(--a-muted);
        font-size: 0.95rem;
    }
    .nh-bottom b {
        color: var(--foreground);
        font-weight: 600;
        line-height: 1.12;
    }
    .nh-mid {
        display: -webkit-box;
        overflow: hidden;
        font-size: 1.3rem;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
    }
    .nh-huge {
        font-size: 2.5rem;
        letter-spacing: -0.02em;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }
    .nh-media {
        display: flex;
        gap: 6px;
        margin-top: 6px;
    }
    .nh-media .a-btn {
        flex: 1;
        justify-content: center;
        min-height: 38px;
        padding-inline: 4px;
        white-space: nowrap;
    }
    .nh-switches {
        display: grid;
        flex: 1;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
    }
    .s1 .nh-switches,
    .s3 .nh-switches {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .nh-switches button {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        min-width: 0;
        padding: 11px 12px;
        border-radius: calc(var(--radius) + 2px);
        background: var(--g-fill-2, var(--secondary));
        text-align: left;
        font-size: 0.95rem;
        font-weight: 600;
        line-height: 1.15;
        transition: background-color 0.15s;
    }
    .nh-switches button.on {
        background: var(--foreground);
        color: var(--primary-foreground);
    }
    .nh-state {
        font-size: 0.88rem;
        font-weight: 500;
    }
    .s1 .nh-state {
        display: none;
    }
    .nh-batteries {
        display: grid;
        flex: 1;
        grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
        align-content: space-evenly;
        gap: 10px 20px;
        overflow: auto;
    }
    .nh-bat {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 4px 8px;
        font-size: 0.95rem;
    }
    .nh-bat span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .nh-bat b {
        font-weight: 600;
        font-variant-numeric: tabular-nums;
    }
    .nh-bat i {
        grid-column: 1 / -1;
        height: 5px;
        border-radius: 3px;
        background: var(--a-line);
    }
    .nh-bat em {
        display: block;
        height: 5px;
        border-radius: 3px;
        background: currentColor;
    }
    .nh-bat.mid :is(b, i) {
        color: var(--a-warn);
    }
    .nh-bat.low :is(b, i) {
        color: var(--destructive);
    }
    .nh-empty {
        margin: auto 0;
        color: var(--a-muted);
        font-size: 0.95rem;
    }
    .nh-list {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: 2px;
        min-height: 0;
        margin: 0 -8px -8px;
        overflow: auto;
    }
    .nh-person {
        display: flex;
        align-items: center;
        gap: 11px;
        min-height: 46px;
        padding: 3px 8px;
        border-radius: var(--radius);
        text-align: left;
    }
    .nh-person:hover {
        background: var(--accent);
    }
    .nh-face {
        display: grid;
        flex: none;
        place-items: center;
        width: 34px;
        height: 34px;
        border-radius: 50%;
        background: var(--g-fill-2, var(--secondary));
        font-weight: 700;
    }
    .nh-two {
        display: flex;
        flex-direction: column;
        min-width: 0;
        color: var(--a-muted);
        font-size: 0.9rem;
        line-height: 1.25;
    }
    .nh-two b {
        color: var(--foreground);
        font-size: 0.98rem;
        font-weight: 600;
    }
    .nh-two > * {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .nh-bars {
        display: grid;
        flex: 1;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 10px;
        min-height: 0;
    }
    .nh-bars div {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-end;
        gap: 6px;
        min-height: 0;
        color: var(--a-muted);
        font-size: 0.86rem;
    }
    .nh-bars i {
        flex: 0 1 auto;
        width: 100%;
        max-width: 42px;
        border-radius: 7px;
        background: color-mix(in srgb, var(--foreground) 24%, transparent);
    }
    .nh-bars i.now {
        background: var(--look-1, var(--primary));
    }
    .nh-tools {
        position: absolute;
        inset: auto 8px 8px;
        display: flex;
        gap: 5px;
        padding: 5px;
        border-radius: 999px;
        background: var(--popover);
        box-shadow: 0 4px 18px rgba(20, 10, 50, 0.22);
    }
    .nh-tools button {
        min-width: 34px;
        height: 34px;
        padding: 0 11px;
        border-radius: 999px;
        background: var(--accent);
        font-size: 0.9rem;
        font-weight: 600;
    }
    .nh-tools button:hover:not(:disabled) {
        background: var(--foreground);
        color: var(--primary-foreground);
    }
    .nh-tools button:disabled {
        opacity: 0.35;
    }
    .nh-del {
        margin-left: auto;
    }
    @media (max-width: 760px) {
        .s2,
        .s4 {
            grid-column: auto;
        }
    }
</style>
