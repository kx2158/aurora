<template>
    <div id="x-app" class="flex w-screen h-screen overflow-hidden cursor-default x-app-type">
        <!-- the left wrist: the menu, or the watch while the menu is switched off -->
        <div v-if="!wristDual || wristFaceName === 'menu'" class="nw-root nw-new" :class="[wristClass, { 'nw-layer-base': wristDual }]">
            <template v-if="wristFaceName === 'menu'">
                <WristTrackers v-if="wristPage === 'trackers'" :w="wristData" @press="dashPress" />
                <WristMenu v-else :w="wristData" @press="dashPress" />
                <button v-if="banner" type="button" class="nw-banner top" @click="closeBanner"><NeonIcon :name="banner.icon" :size="26" /><span>{{ banner.text }}</span></button>
                <button v-if="wristPage === 'trackers'" type="button" class="nw-x" aria-label="Close" @click="dashPress('wristClose')"></button>
            </template>
            <template v-else>
                <WristWatch :variant="neonState.wristStyle" :w="wristData" />
                <button v-if="banner" type="button" class="nw-banner" @click="closeBanner"><NeonIcon :name="banner.icon" :size="26" /><span>{{ banner.text }}</span></button>
            </template>
        </div>
        <!-- the buttons of the menu, drawn again on their own so they can float in front of the menu -->
        <div v-if="wristDual && wristFaceName === 'menu'" class="nw-root nw-new nw-layer-top" :class="wristClass">
            <WristTrackers v-if="wristPage === 'trackers'" :w="wristData" @press="dashPress" />
            <WristMenu v-else :w="wristData" @press="dashPress" />
            <button v-if="banner" type="button" class="nw-banner top" @click="closeBanner"><NeonIcon :name="banner.icon" :size="26" /><span>{{ banner.text }}</span></button>
            <button v-if="wristPage === 'trackers'" type="button" class="nw-x" aria-label="Close" @click="dashPress('wristClose')"></button>
        </div>
        <!-- the small watch that stays on the right wrist while the menu lives on the left (base, and its text floating in front) -->
        <div v-if="wristDual" class="nw-root nw-new nw-watch nw-wbase">
            <WristWatch :variant="neonState.wristStyle" :w="wristData" />
        </div>
        <div v-if="wristDual" class="nw-root nw-new nw-wtop">
            <WristWatch :variant="neonState.wristStyle" :w="wristData" />
            <div v-if="banner" class="t nw-banner"><NeonIcon :name="banner.icon" :size="26" /><span>{{ banner.text }}</span></div>
        </div>
        <!-- the friend request HUD: locked to the upper left of your view, in both eyes -->
        <WristHud :layout="neonState.hudLayout" :requests="neonState.requestsOn ? neonState.requests : []" />
        <!-- Neon SteamVR dashboard: big buttons for the laser pointer -->
        <div class="vr-dash" :class="{ 'vr-day': !wristData.dark }">
            <div class="vr-dash-head">
                <span class="vr-dash-clock">{{ clock.hm }}</span>
                <div class="vr-dash-sub">{{ clock.nice }}<br />{{ neonState.nextAlarm ? `Next alarm ${neonState.nextAlarm}` : `${wristData.fps} fps` }}</div>
                <NeonLogo :size="64" />
            </div>
            <div class="vr-tabs" role="tablist">
                <button
                    v-for="t in dashTabs"
                    :key="t.id"
                    type="button"
                    role="tab"
                    class="vr-tab"
                    :class="{ on: dashTab === t.id }"
                    @click="dashTab = t.id">
                    {{ t.label }}
                </button>
            </div>
            <div v-for="g in visibleGroups" :key="g.title" class="vr-group">
                <div class="vr-group-title">{{ g.title }}</div>
                <div class="vr-grid">
                    <!-- avatar height: a real slider, drag it with the laser -->
                    <div v-if="g.slider" class="vr-tile vr-slide">
                        <div class="vr-slide-top">
                            <span class="vr-tile-label">Avatar height</span>
                            <span class="vr-slide-value">{{ vrHeight || '-' }}</span>
                            <button type="button" class="vr-slide-reset" aria-label="Normal size" @click="dashPress('heightNormal')">
                                <NeonIcon name="refresh" :size="22" :stroke="1.8" />
                            </button>
                        </div>
                        <input
                            type="range"
                            class="vr-range"
                            min="-2"
                            max="4"
                            step="0.005"
                            :value="Math.log10(Number(neonState.height) || 1.6)"
                            :style="{ '--fill-to': `${((Math.log10(Number(neonState.height) || 1.6) + 2) / 6) * 100}%` }"
                            @input="(e) => slideHeight(e.target.value)" />
                        <div class="vr-slide-scale"><span>1 cm</span><span>1 m</span><span>100 m</span><span>10 km</span></div>
                    </div>
                    <button
                        v-for="(b, i) in g.buttons"
                        :key="b.cmd"
                        type="button"
                        class="vr-tile"
                        :class="{ on: b.on, warn: b.warn, third: g.thirds, whole: b.whole }"
                        :style="{ '--c': `var(--nf-${(i % 5) + 1})` }"
                        @click="dashPress(b.cmd)">
                        <NeonIcon :name="b.icon" :size="34" :stroke="1.8" />
                        <span class="vr-tile-label">{{ b.label }}</span>
                        <span v-if="b.state !== undefined" class="vr-tile-state">{{ b.state }}</span>
                    </button>
                    <!-- which hand drags: the two empty cells next to the drag buttons, bright = used, dim = not used -->
                    <template v-if="g.hands">
                        <button
                            v-for="side in ['left', 'right']"
                            :key="side"
                            type="button"
                            class="vr-tile half"
                            :class="{ on: handUsed(side) }"
                            :aria-pressed="handUsed(side)"
                            :aria-label="side === 'left' ? 'Left hand' : 'Right hand'"
                            @click="dashPress(side === 'left' ? 'dragHandLeft' : 'dragHandRight')">
                            <NeonIcon name="hand" :size="44" :stroke="1.6" :style="side === 'left' ? 'transform: scaleX(-1)' : ''" />
                            <span class="vr-tile-label">{{ side === 'left' ? 'Left hand' : 'Right hand' }}</span>
                        </button>
                    </template>
                </div>
            </div>
            <div class="vr-music">
                <button type="button" class="vr-mbtn" aria-label="Previous" @click="dashPress('mPrev')">
                    <NeonIcon name="prev" :size="34" />
                </button>
                <button type="button" class="vr-mbtn big" aria-label="Play or pause" @click="dashPress('mPlay')">
                    <NeonIcon name="playpause" :size="38" />
                </button>
                <button type="button" class="vr-mbtn" aria-label="Next" @click="dashPress('mNext')">
                    <NeonIcon name="next" :size="34" />
                </button>
                <button
                    type="button"
                    class="vr-mbtn vr-mrepeat"
                    :class="{ on: neonState.repeat !== 'none' }"
                    aria-label="Repeat"
                    @click="dashPress('mRepeat')">
                    <NeonIcon name="repeat" :size="32" />
                    <i v-if="neonState.repeat === 'track'" class="vr-mbadge">1</i>
                </button>
                <div class="vr-music-text">
                    <span class="vr-eq" :class="{ live: neonState.playing }"><i></i><i></i><i></i><i></i></span>
                    <span class="vr-music-title">{{ musicLine }}</span>
                </div>
            </div>
            <div class="vr-bubble">{{ neonState.preview || 'The chatbox is empty' }}</div>
        </div>
        <!-- HMD Overlay -->
        <div class="hmd">
            <svg class="np-progress-circle">
                <circle
                    class="np-progress-circle-stroke"
                    cx="60"
                    cy="60"
                    stroke="white"
                    r="30"
                    fill="transparent"
                    stroke-width="60"></circle>
            </svg>
            <div class="hud-feed">
                <div v-for="(feed, index) in hudFeed" :key="`hud-${index}-${feed.displayName}-${feed.time}`">
                    <div class="item" :class="{ friend: feed.isFriend, favorite: feed.isFavorite }">
                        <span v-if="feed.isMaster">👑</span><span v-if="feed.isModerator">⚔️</span
                        ><strong class="name" v-text="feed.displayName" :style="{ color: feed.colour }"></strong>
                        <template v-if="feed.type === 'ChangeAvatar'">
                            <span style="margin-left: 10px; color: var(--vr-text-secondary)">ChangeAvatar</span>
                            <span v-if="!feed.inCache" style="color: var(--vr-text-muted); margin-left: 10px"
                                ><Loader2 class="is-loading inline-block h-4 w-4" />
                            </span>
                            <span v-text="feed.avatar.name" style="margin-left: 10px"></span>
                            <span
                                v-if="feed.avatar.releaseStatus === 'public'"
                                style="margin-left: 10px; color: var(--status-online)"
                                >(Public)</span
                            >
                            <span
                                v-else-if="feed.avatar.releaseStatus === 'private'"
                                style="margin-left: 10px; color: var(--status-askme)"
                                >(Private)</span
                            >
                        </template>
                        <template v-else-if="feed.type === 'ChangeStatus'">
                            <span style="margin-left: 10px; color: var(--vr-text-secondary)">ChangeStatus</span>
                            <span v-if="feed.status !== feed.previousStatus">
                                <i
                                    class="x-user-status"
                                    :class="statusClass(feed.previousStatus)"
                                    style="margin-left: 10px; width: 20px; height: 20px"></i>
                                <span>
                                    <ArrowRight class="mx-1 inline-block h-4 w-4" />
                                </span>
                                <i
                                    class="x-user-status"
                                    :class="statusClass(feed.status)"
                                    style="width: 20px; height: 20px"></i>
                            </span>
                            <span
                                v-if="feed.statusDescription !== feed.previousStatusDescription"
                                v-text="feed.statusDescription"
                                style="margin-left: 10px"></span>
                        </template>
                        <template v-else-if="feed.type === 'ChangeGroup'">
                            <span style="margin-left: 10px; color: var(--vr-text-secondary)">ChangeGroup</span>
                            <span v-text="feed.groupName" style="margin-left: 10px"></span>
                        </template>
                        <template v-else-if="feed.type === 'ChatBoxMessage'">
                            <span style="margin-left: 10px; color: var(--vr-text-secondary)">ChatBox</span>
                            <span v-text="feed.text" style="margin-left: 10px; white-space: normal"></span>
                        </template>
                        <template v-else-if="feed.type === 'PortalSpawn'">
                            <span style="margin-left: 10px; color: var(--vr-text-secondary)">PortalSpawn</span>
                            <VrLocation
                                :location="feed.location"
                                :hint="feed.worldName"
                                :grouphint="feed.groupName"
                                :link="false"
                                style="margin-left: 10px"></VrLocation>
                        </template>
                        <template v-else-if="feed.type === 'OnPlayerJoined'">
                            <span style="margin-left: 10px; color: var(--vr-text-secondary)">has joined</span>
                            <span
                                v-if="feed.platform === 'Desktop'"
                                style="color: var(--status-joinme); margin-left: 10px"
                                >Desktop</span
                            >
                            <span
                                v-else-if="feed.platform === 'VR'"
                                style="color: var(--status-joinme); margin-left: 10px"
                                >VR</span
                            >
                            <span
                                v-else-if="feed.platform === 'Quest'"
                                style="color: var(--platform-quest); margin-left: 10px"
                                >Android</span
                            >
                            <span
                                v-else-if="feed.platform === 'iOS'"
                                style="color: var(--platform-ios); margin-left: 10px"
                                >iOS</span
                            >
                            <span v-if="!feed.inCache" style="color: var(--vr-text-muted); margin-left: 10px"
                                ><Download class="inline-block h-4 w-4" />
                            </span>
                            <span v-text="feed.avatar.name" style="margin-left: 10px"></span>
                        </template>
                        <template v-else-if="feed.type === 'SpawnEmoji'">
                            <span style="margin-left: 10px; color: var(--vr-text-secondary)">SpawnEmoji</span>
                            <span v-text="feed.text" style="margin-left: 10px"></span>
                        </template>
                        <span
                            v-else-if="feed.color === 'yellow'"
                            v-text="feed.text"
                            style="color: yellow; margin-left: 10px"></span>
                        <span
                            v-else
                            style="margin-left: 10px; color: var(--vr-text-secondary)"
                            v-text="feed.text"></span>
                        <template v-if="feed.combo > 1">
                            <span class="combo" style="margin-left: 10px">x{{ feed.combo }}</span>
                        </template>
                    </div>
                </div>
            </div>
            <div class="hud-timeout" v-if="hudTimeout.length > 0">
                <div class="hud-timeout-feed">
                    <div v-for="(feed, index) in hudTimeout" :key="`timeout-${index}-${feed.displayName}-${feed.time}`">
                        <p class="item">({{ feed.time }}s) {{ feed.displayName }}</p>
                    </div>
                </div>
                <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    xmlns:xlink="http://www.w3.org/1999/xlink"
                    xml:space="preserve">
                    <path
                        fill="#ED1B24"
                        d="M68.6,96.5L87,78.1c1.6-1.6,1.6-4.1,0-5.7s-4.1-1.6-5.7,0L62.9,90.9L44.5,72.5l18.4-18.4c1.6-1.6,1.6-4.1,0-5.7c-1.6-1.6-4.1-1.6-5.7,0L38.9,66.8l-6.4-6.4L21.2,71.8C11,82,9.7,97.9,17.4,109.5L0,126.9l8.5,8.5L25.9,118c11.6,7.7,27.5,6.4,37.8-3.8L75,102.9C75,102.9,68.6,96.5,68.6,96.5z"></path>
                    <path
                        fill="#ED1B24"
                        d="M102.9,75l11.3-11.3c10.3-10.3,11.5-26.1,3.8-37.8l17.4-17.4L126.9,0l-17.4,17.4C97.9,9.7,82,11,71.8,21.2L60.5,32.5C102,74,60.8,32.9,102.9,75z"></path>
                </svg>
            </div>
        </div>
    </div>
</template>

<script setup>
    import { ArrowRight, Download, Loader2 } from 'lucide-vue-next';
    import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, toRefs } from 'vue';

    import { clockTime } from './wrist/clock';
    import { useI18n } from 'vue-i18n';

    import Noty from 'noty';

    import { escapeTag, escapeTagRecursive } from '../shared/utils/base/string';
    import { changeHtmlLangAttribute } from '../shared/utils/base/ui';
    import { displayLocation } from '../shared/utils/location';
    import { loadLocalizedStrings } from '../plugins/i18n';
    import { removeFromArray } from '../shared/utils/base/array';
    import { timeToText } from '../shared/utils/base/format';

    import NeonIcon from '../components/NeonIcon.vue';
    import NeonLogo from '../components/NeonLogo.vue';
    import VrLocation from './components/VrLocation.vue';
    import WristHud from './wrist/WristHud.vue';
    import WristMenu from './wrist/WristMenu.vue';
    import WristTrackers from './wrist/WristTrackers.vue';
    import { cleanWrist, WRIST_BUTTONS } from '../services/neonSetup';
    import { allDevices, buildDevices, lowestOf, withBattery } from './wrist/trackers';
    import WristWatch from './wrist/WristWatch.vue';

    import * as workerTimers from 'worker-timers';

    import './vr.css';
    import './dash.css';
    import './wrist/wrist.css';
    import './wrist/neonFaces.css';

    defineOptions({
        name: 'vr'
    });

    // Neon in the headset: a tiny synth blip for events, alarms and the quick controls.
    const sttWord = (phase) =>
        ({ listening: 'Listening', busy: 'Writing', idle: 'Tap to talk', download: 'Get model', downloading: 'Downloading', unavailable: 'Not here' })[phase] || 'Tap to talk';
    const neonState = reactive({ accent: '#b4b4b4', mm: false, mmMuted: false, mmMusicMuted: false, mmSpeak: false, mmApp: '', mmVol: 80, song: '', artist: '', playing: false, repeat: 'none', chatbox: false, sounds: true, afk: false, music: false, preview: '', nextAlarm: '', watchAlert: null, height: 0, drag: true, dragHand: 'left', dragState: 'off', statusHidden: false, requestsOn: true, mine: null, look: null, trackersOn: true, watcherOn: false, requestCount: 0, requests: [], stt: 'unavailable', wristStyle: 'clear', hudLayout: 'pill', vrcMute: -1, vrcVoice: 0 });
    // ---- the wrist opening: the overlay host calls wristShown / wristHidden ----
    const wristPhase = ref('');
    let wristTimer = null;
    let wristFrame = 0;
    function wristHidden() {
        cancelAnimationFrame(wristFrame);
        clearTimeout(wristTimer);
        wristPhase.value = 'closed';
        wristPage.value = 'main';
    }
    function wristClosing() {
        cancelAnimationFrame(wristFrame);
        clearTimeout(wristTimer);
        wristPhase.value = 'closing';
    }
    function wristShown() {
        cancelAnimationFrame(wristFrame);
        clearTimeout(wristTimer);
        wristPhase.value = 'closed';
        wristFrame = requestAnimationFrame(() => {
            wristPhase.value = 'opening';
            wristTimer = setTimeout(() => (wristPhase.value = ''), 2000);
        });
    }

    /** The cover of the song that plays, a small picture from the app. */
    const songCover = ref('');
    let lastWatchAt = 0;
    function neonStateUpdate(json) {
        Object.assign(neonState, { watchAlert: null }, JSON.parse(json));
        // a soft double tick when someone flagged joins
        if (neonState.watchAlert && neonState.watchAlert.at !== lastWatchAt) {
            lastWatchAt = neonState.watchAlert.at;
            showBanner('shield', `${neonState.watchAlert.name}: ${neonState.watchAlert.text}`);
            if (neonState.sounds) {
                blip([
                    [660, 0.08],
                    [520, 0.12]
                ]);
            }
        }
        document.documentElement.style.setProperty('--vr-accent', neonState.accent || '#b4b4b4');
        // the colours of the app's Look: --nf-* for the watch and the menu, --aur* for the glow of the dashboard and the HUD
        (neonState.look?.colors || []).forEach((c, i) => {
            document.documentElement.style.setProperty(`--nf-${i + 1}`, c);
            document.documentElement.style.setProperty(`--aur${i + 1}`, c);
        });
    }
    // quitting needs a second tap within 3 seconds
    const quitArmed = ref(false);
    let quitArmTimer = null;
    // 'main' is the menu, 'trackers' the full battery list
    const wristPage = ref('main');
    function dashPress(cmd) {
        if (cmd === 'trkOpen' || cmd === 'trkBack') {
            wristPage.value = cmd === 'trkOpen' ? 'trackers' : 'main';
            blip([[900, 0.05]]);
            return;
        }
        if (cmd === 'quitGame' && !quitArmed.value) {
            quitArmed.value = true;
            clearTimeout(quitArmTimer);
            quitArmTimer = setTimeout(() => (quitArmed.value = false), 3000);
            blip([[600, 0.06]]);
            return;
        }
        if (cmd === 'quitGame') {
            quitArmed.value = false;
            clearTimeout(quitArmTimer);
        }
        try {
            AppApiVr.NeonCommand(cmd);
        } catch (e) {
            console.error(e);
        }
        blip([[900, 0.05]]);
    }
    const onOffWord = (v) => (v ? 'On' : 'Off');
    // 'left', 'right' or 'both': a hand is bright when it can drag
    const handUsed = (side) => neonState.dragHand === 'both' || neonState.dragHand === side;

    const dragStateWord = computed(() => {
        if (neonState.dragState === 'missing') return 'Not found';
        if (neonState.dragState === 'waiting') return 'In VRChat';
        if (neonState.dragState === 'starting') return 'Starting';
        if (neonState.dragState === 'unbound') return 'Needs binding';
        return onOffWord(neonState.drag);
    });
    const vrHeight = computed(() => {
        const m = Number(neonState.height) || 0;
        if (!m) return '';
        if (m < 1) return `${+(m * 100).toFixed(m < 0.1 ? 1 : 0)} cm`;
        if (m < 1000) return `${+m.toFixed(m < 10 ? 2 : m < 100 ? 1 : 0)} m`;
        return `${+(m / 1000).toFixed(2)} km`;
    });
    // the height slider: shows where you drag at once, sends at most about 12 times a second
    let heightSendAt = 0;
    let heightTimer = null;
    function slideHeight(v) {
        const m = Math.min(10000, Math.max(0.01, 10 ** Number(v)));
        neonState.height = m;
        clearTimeout(heightTimer);
        const go = () => {
            heightSendAt = Date.now();
            dashPress(`height:${m}`);
        };
        const wait = 80 - (Date.now() - heightSendAt);
        if (wait <= 0) go();
        else heightTimer = setTimeout(go, wait);
    }
    // the dashboard is one overlay, so it gets its own tabs: mic and chatbox first, then the play space, then the rest
    const dashTabs = [
        { id: 'main', label: 'Mic and chat' },
        { id: 'space', label: 'Play space' },
        { id: 'more', label: 'Timers and VRChat' }
    ];
    const dashTab = ref('main');
    const dashGroups = computed(() => [
        {
            title: 'Mic',
            tab: 'main',
            thirds: true,
            buttons: [
                { cmd: 'mmToggle', icon: 'sliders', label: 'Mic mix', state: onOffWord(neonState.mm), on: neonState.mm },
                { cmd: 'mmMusic', icon: 'music', label: 'Music', state: onOffWord(neonState.mm && !neonState.mmMusicMuted), on: neonState.mm && !neonState.mmMusicMuted },
                { cmd: 'mmMute', icon: 'muted', label: 'Mute', state: onOffWord(neonState.mmMuted), on: neonState.mmMuted },
                { cmd: 'mmSource', icon: 'refresh', label: 'Music from', state: neonState.mmApp ? neonState.mmApp.slice(0, 12) : 'None' },
                { cmd: 'mmDown', icon: 'quieter', label: 'Quieter' },
                { cmd: 'mmUp', icon: 'louder', label: 'Louder', state: neonState.mmVol + '%' }
            ]
        },
        {
            title: 'Chatbox',
            tab: 'main',
            buttons: [
                { cmd: 'chatbox', icon: 'chat', label: 'Chatbox', state: onOffWord(neonState.chatbox), on: neonState.chatbox },
                { cmd: 'stt', icon: 'wave', label: 'Speech to text', state: sttWord(neonState.stt), on: neonState.stt === 'listening' },
                { cmd: 'requests', icon: 'heart', label: 'Request panel', state: neonState.requestsOn ? 'On' : 'Off', on: neonState.requestsOn },
                { cmd: 'chatboxStatus', icon: 'status', label: 'Status', state: neonState.statusHidden ? 'Hidden' : 'Shown', on: !neonState.statusHidden },
                { cmd: 'brb', icon: 'walk', label: 'Send BRB' },
                { cmd: 'clear', icon: 'chatclear', label: 'Clear' },
                { cmd: 'afk', icon: 'moon', label: 'AFK tag', state: onOffWord(neonState.afk), on: neonState.afk },
                { cmd: 'music', icon: 'songchat', label: 'Song line', state: onOffWord(neonState.music), on: neonState.music }
            ]
        },
        {
            title: 'Timers',
            tab: 'more',
            buttons: [
                { cmd: 'timer5', icon: 'alarm', label: '5 min' },
                { cmd: 'timer15', icon: 'alarm', label: '15 min' },
                { cmd: 'timer30', icon: 'alarm', label: '30 min' },
                { cmd: 'timer60', icon: 'alarm', label: '1 hour' },
                { cmd: 'stopAlarm', icon: 'alarmoff', label: 'Stop alarm', whole: true }
            ]
        },
        {
            title: 'Space drag',
            tab: 'space',
            hands: true,
            thirds: true,
            buttons: [
                { cmd: 'dragToggle', icon: 'grab', label: 'Space drag', state: dragStateWord.value, on: neonState.drag, warn: neonState.dragState === 'missing' },
                { cmd: 'dragReset', icon: 'refresh', label: 'Reset space', state: 'Put it back' },
                { cmd: 'dragBase', icon: 'pin', label: 'Save space', state: 'Keep this spot' },
            ]
        },
        {
            title: 'Size and sounds',
            tab: 'space',
            slider: true,
            thirds: true,
            buttons: [{ cmd: 'sounds', icon: 'speaker', label: 'Beeps', state: onOffWord(neonState.sounds), on: neonState.sounds }]
        },
        {
            title: 'VRChat',
            tab: 'more',
            buttons: [{ cmd: 'quitGame', icon: 'power', label: quitArmed.value ? 'Tap again' : 'Close VRChat', warn: quitArmed.value, whole: true }]
        }
    ]);
    const visibleGroups = computed(() => dashGroups.value.filter((g) => g.tab === dashTab.value));
    const musicLine = computed(() =>
        neonState.song ? `${neonState.artist ? neonState.artist + ' - ' : ''}${neonState.song}` : 'nothing playing'
    );
    // ---- Neon wrist: styles, the Y menu on the left wrist, and the game's frame rate ----
    const fpsState = reactive({ fps: 0, hz: 0 });
    function fpsUpdate(json) {
        const d = JSON.parse(json);
        fpsState.fps = Number(d.fps) || 0;
        fpsState.hz = Number(d.hz) || 0;
    }
    /** The raw OpenVR rows for the watch and the Trackers page. */
    const wristDevices = ref([]);
    const wristFaceName = ref('watch');
    function wristFace(json) {
        const face = JSON.parse(json) === 'menu' ? 'menu' : 'watch';
        if (face !== wristFaceName.value) wristPage.value = 'main';
        wristFaceName.value = face;
    }
    const wristDual = ref(false);
    function setWristDual(json) {
        wristDual.value = JSON.parse(json) === true;
    }
    const wristClass = computed(() => ({ 'nw-night': wristData.value.dark, 'nw-opening': wristPhase.value === 'opening', 'nw-closing': wristPhase.value === 'closing', 'nw-closed': wristPhase.value === 'closed' }));
    const mineCfg = computed(() => {
        const cfg = cleanWrist(neonState.mine);
        const n = neonState;
        const lit = {
            micMuted: n.mm ? n.mmMuted : false,
            mixer: n.mm,
            mixMusic: n.mm && !n.mmMusicMuted,
            playing: n.playing,
            chatbox: n.chatbox,
            stt: n.stt === 'listening',
            songInChatbox: n.music,
            afk: n.afk,
            drag: n.drag,
            requests: n.requestsOn,
            sounds: n.sounds
        };
        const items = cfg.buttons.map((cmd) => {
            const b = WRIST_BUTTONS.find((x) => x.cmd === cmd);
            const armed = cmd === 'quitGame' && quitArmed.value;
            const out = { ...b, label: armed ? 'Tap again' : b.label, on: !!(b.state && lit[b.state]), warn: armed };
            if (cmd === 'mPlay') Object.assign(out, n.playing ? { label: 'Pause', icon: 'pause' } : { icon: 'play' });
            return out;
        });
        return { ...cfg, items };
    });
    const micInfo = computed(() => {
        const n = neonState;
        if (n.mm) {
            if (n.vrcMute === 1) return { live: false, word: 'game muted' };
            if (n.mmMuted) return { live: false, word: 'mic muted' };
            return { live: true, word: n.mmSpeak ? 'talking' : 'quiet' };
        }
        if (n.vrcMute >= 0) {
            return n.vrcMute === 1 ? { live: false, word: 'muted' } : { live: true, word: n.vrcVoice >= 200 ? 'talking' : 'quiet' };
        }
        return { live: false, word: 'off' };
    });
    const wristData = computed(() => {
        const hz = fpsState.hz || 90;
        const fps = fpsState.fps;
        const pct = fps > 0 ? Math.max(0, Math.min(100, (fps / hz) * 100)) : 0;
        const loc = vrState.lastLocation || {};
        // on by default and never tied to the old feed settings: whatever SteamVR reports a battery for is shown
        const devs = buildDevices(wristDevices.value);
        const all = allDevices(devs);
        const charged = neonState.trackersOn ? withBattery(all) : [];
        const low = lowestOf(charged);
        const reqCount = neonState.watcherOn ? neonState.requestCount : 0;
        // the third stat: requests only when the watcher is on, else the device with the least charge, or time online
        let stat3;
        if (neonState.watcherOn) {
            stat3 = { label: 'REQ', value: reqCount };
        } else if (low) {
            stat3 = { label: 'LOWEST', value: `${low.pct}%` };
        } else {
            stat3 = { label: 'ONLINE', value: vrState.onlineForTimer || '--' };
        }
        return {
            hm: clock.hm,
            dateShort: clock.short,
            dayLong: clock.long,
            dateNice: clock.nice,
            place: loc.name || '',
            here: loc.playerList ? loc.playerList.length : 0,
            fps: fps > 0 ? Math.round(fps) : '--',
            fpsPct: pct.toFixed(1),
            // which mic is in use decides what counts: with Neon's music mix running, VRChat hears the mix, so Neon's own
            // mute matters as well as VRChat's; without the mix it is VRChat's own mic state
            micLive: micInfo.value.live,
            micWord: micInfo.value.word,
            stat3,
            mine: mineCfg.value,
            dark: neonState.look?.dark ?? true,
            devices: all,
            trk: charged.length ? charged : null,
            song: musicLine.value,
            title: neonState.song,
            artist: neonState.artist,
            cover: songCover.value,
            afk: neonState.afk
        };
    });

    // an alarm or a flagged join shows as a strip over the watch and the menu for a while; a tap puts it away
    const banner = ref(null);
    let bannerTimer = null;
    function showBanner(icon, text) {
        banner.value = { icon, text };
        clearTimeout(bannerTimer);
        bannerTimer = setTimeout(neonAlarmStop, 20000);
    }
    function neonAlarmStop() {
        banner.value = null;
        clearTimeout(bannerTimer);
    }
    function closeBanner() {
        if (banner.value?.icon === 'alarm') dashPress('stopAlarm');
        neonAlarmStop();
    }
    function neonAlarm(json) {
        const data = JSON.parse(json);
        showBanner('alarm', `${data.time} ${data.label || ''}`.trim());
        const notes = [];
        for (let i = 0; i < 6; i++) {
            notes.push([880, 0.14], [1175, 0.14]);
        }
        blip(notes);
    }
    let neonLastKey = '';
    let audioCtx = null;
    function blip(notes) {
        if (neonState.sounds === false) {
            return;
        }
        try {
            audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
            let t = audioCtx.currentTime;
            for (const [freq, len] of notes) {
                const o = audioCtx.createOscillator();
                const g = audioCtx.createGain();
                o.type = 'square';
                o.frequency.value = freq;
                g.gain.setValueAtTime(0.0001, t);
                g.gain.exponentialRampToValueAtTime(0.05, t + 0.01);
                g.gain.exponentialRampToValueAtTime(0.0001, t + len);
                o.connect(g).connect(audioCtx.destination);
                o.start(t);
                o.stop(t + len + 0.02);
                t += len;
            }
        } catch {
            // no audio available, the animation still plays
        }
    }
    const NEON_REACTIONS = {
        OnPlayerJoined: { notes: [[660, 0.07], [880, 0.1]] },
        OnPlayerLeft: { notes: [[520, 0.08], [380, 0.12]] },
        Online: { notes: [[740, 0.06], [988, 0.06], [1240, 0.1]] },
        Offline: { notes: [[420, 0.1], [300, 0.14]] },
        GPS: { notes: [[600, 0.05], [600, 0.05]] }
    };
    function neonReact(type) {
        const r = NEON_REACTIONS[type];
        if (!r) {
            return;
        }
        blip(r.notes);
    }

    const clock = reactive({ day: '', date: '', short: '', long: '', nice: '', hm: '' });
    let clockTimer = null;
    function tickClock() {
        const now = new Date();
        clock.day = now.toLocaleDateString(undefined, { weekday: 'long' });
        clock.date = now.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
        clock.short = `${now.toLocaleDateString(undefined, { weekday: 'short' })} ${now.toLocaleDateString(undefined, { day: '2-digit' })} ${now.toLocaleDateString(undefined, { month: 'short' })}`
            .replace(/\./g, '')
            .toUpperCase();
        clock.nice = now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
        clock.long = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
        clock.hm = clockTime(now, vrState.config.dtHour12);
    }

    const { locale } = useI18n();

    const vrState = reactive({
        appLanguage: 'en',
        config: {},
        nowPlaying: {
            url: '',
            name: '',
            length: 0,
            startTime: 0,
            elapsed: 0,
            percentage: 0,
            remainingText: '',
            playing: false
        },
        lastLocation: {
            date: 0,
            location: '',
            name: '',
            playerList: [],
            friendList: [],
            progressPie: false,
            onlineFor: 0
        },
        onlineForTimer: '',
        notificationOpacity: 100,
        hudFeed: [],
        hudTimeout: [],
        cleanHudFeedLoopStatus: false
    });

    let isUnmounted = false;
    let updateStatsLoopTimeoutId = null;
    let updateVrElectronLoopTimeoutId = null;
    let cleanHudFeedLoopTimeoutId = null;

    // every press makes the button glow for a moment (dashboard and wrist menu alike)
    function glowOne(b) {
        // the close cross is drawn from its own ::before and ::after, so it keeps out of the glow
        if (b.classList.contains('nw-x')) return;
        // the glow is drawn by the button's own ::before and ::after, which need a positioned button
        if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
        b.classList.remove('vr-glow');
        void b.offsetWidth; // restart the animation when it is pressed again quickly
        b.classList.add('vr-glow');
        setTimeout(() => b.classList.remove('vr-glow'), 1300);
    }
    function glowPress(e) {
        const b = e.target?.closest?.('button');
        if (!b) return;
        glowOne(b);
        // the wrist menu is drawn twice (a flat layer that takes the click and a raised layer you see): glow the same button on both
        const root = b.closest('.nw-root');
        if (!root) return;
        const list = [...root.querySelectorAll('button')];
        const idx = list.indexOf(b);
        document.querySelectorAll('.nw-root').forEach((other) => {
            if (other === root) return;
            const twin = other.querySelectorAll('button');
            if (twin.length === list.length && twin[idx]) glowOne(twin[idx]);
        });
    }

    onMounted(() => {
        document.addEventListener('mousedown', glowPress, true);
        tickClock();
        clockTimer = setInterval(tickClock, 1000);
        window.$vr = {};
        window.$vr.configUpdate = configUpdate;
        window.$vr.updateOnlineFriendCount = () => {}; // sent by the app, no face shows it
        window.$vr.nowPlayingUpdate = nowPlayingUpdate;
        window.$vr.lastLocationUpdate = lastLocationUpdate;
        window.$vr.wristFeedUpdate = wristFeedUpdate;
        window.$vr.neonAlarm = neonAlarm;
        window.$vr.neonState = neonStateUpdate;
        window.$vr.neonCover = (json) => (songCover.value = JSON.parse(json) || '');
        window.$vr.neonMic = (json) => Object.assign(neonState, JSON.parse(json));
        window.$vr.wristShown = wristShown;
        window.$vr.wristFace = wristFace;
        window.$vr.wristDual = setWristDual;
        window.$vr.fpsUpdate = fpsUpdate;
        window.$vr.wristHidden = wristHidden;
        window.$vr.wristClosing = wristClosing;
        window.$vr.neonAlarmStop = neonAlarmStop;
        window.$vr.refreshCustomScript = refreshCustomScript;
        window.$vr.playNoty = playNoty;
        window.$vr.notyClear = notyClear;
        window.$vr.addEntryHudFeed = addEntryHudFeed;
        window.$vr.updateHudFeedTag = updateHudFeedTag;
        window.$vr.updateHudTimeout = updateHudTimeout;

        window.$vr.vrState = vrState;

        if (LINUX) {
            updateVrElectronLoop();
        }
        refreshCustomScript();
        updateStatsLoop();

        nextTick(() => {
            AppApiVr.VrInit();
        });
    });

    onBeforeUnmount(() => {
        document.removeEventListener('mousedown', glowPress, true);
        isUnmounted = true;
        clearInterval(clockTimer);
        cancelAnimationFrame(wristFrame);
        clearTimeout(wristTimer);
        clearTimeout(bannerTimer);
        clearTimeout(heightTimer);
        clearTimeout(quitArmTimer);

        if (updateStatsLoopTimeoutId !== null) {
            workerTimers.clearTimeout(updateStatsLoopTimeoutId);
            updateStatsLoopTimeoutId = null;
        }
        if (updateVrElectronLoopTimeoutId !== null) {
            workerTimers.clearTimeout(updateVrElectronLoopTimeoutId);
            updateVrElectronLoopTimeoutId = null;
        }
        if (cleanHudFeedLoopTimeoutId !== null) {
            workerTimers.clearTimeout(cleanHudFeedLoopTimeoutId);
            cleanHudFeedLoopTimeoutId = null;
        }

        try {
            Noty.closeAll();
        } catch (err) {
            console.error('Error closing Noty notifications:', err);
        }

        if (typeof window.$vr === 'object' && window.$vr) {
            for (const key of Object.keys(window.$vr)) {
                delete window.$vr[key];
            }
        }
        try {
            delete window.$vr;
        } catch {
            window.$vr = undefined;
        }
    });

    /**
     * VR overlay config payload (passed as JSON string).
     *
     * @typedef {object} VrConfigVarsPayload
     * @property {boolean} overlayNotifications
     * @property {string} notificationPosition
     * @property {number} notificationTimeout
     * @property {number} photonOverlayMessageTimeout
     * @property {string} notificationTheme
     * @property {boolean} dtHour12
     * @property {string} appLanguage
     * @property {number} notificationOpacity
     */

    /**
     * @param {string} json
     * @returns {void}
     */
    function configUpdate(json) {
        vrState.config = JSON.parse(json);
        vrState.hudFeed = [];
        vrState.hudTimeout = [];
        tickClock();
        setAppLanguage(vrState.config.appLanguage);
        if (vrState.config.notificationOpacity !== vrState.notificationOpacity) {
            vrState.notificationOpacity = vrState.config.notificationOpacity;
            setNotyOpacity(vrState.notificationOpacity);
        }
    }

    /**
     * @param json
     */
    function nowPlayingUpdate(json) {
        vrState.nowPlaying = JSON.parse(json);
        const circle = /** @type {SVGCircleElement} */ (document.querySelector('.np-progress-circle-stroke'));

        if (vrState.lastLocation.progressPie && vrState.nowPlaying.percentage !== 0) {
            circle.style.opacity = (0.5).toString();
            const circumference = circle.getTotalLength();
            circle.style.strokeDashoffset = (
                circumference -
                (vrState.nowPlaying.percentage / 100) * circumference
            ).toString();
        } else {
            circle.style.opacity = '0';
        }
    }

    /**
     * @param json
     */
    function lastLocationUpdate(json) {
        vrState.lastLocation = JSON.parse(json);
    }

    /**
     * @param json
     */
    function wristFeedUpdate(json) {
        const top = JSON.parse(json)[0];
        if (top) {
            const key = `${top.type}|${top.created_at}|${top.displayName}`;
            if (neonLastKey && key !== neonLastKey) {
                neonReact(top.type);
            }
            neonLastKey = key;
        }
    }

    async function refreshCustomScript() {
        if (document.contains(document.getElementById('vr-custom-script'))) {
            document.getElementById('vr-custom-script').remove();
        }
        const customScript = await AppApiVr.CustomVrScript();
        if (customScript) {
            const head = document.head;
            const $vrCustomScript = document.createElement('script');
            $vrCustomScript.setAttribute('id', 'vr-custom-script');
            $vrCustomScript.type = 'text/javascript';
            $vrCustomScript.textContent = customScript;
            head.appendChild($vrCustomScript);
        }
    }

    /**
     * @param value
     */
    function setNotyOpacity(value) {
        const opacity = (value / 100).toFixed(2);
        let element = document.getElementById('noty-opacity');
        if (!element) {
            document.body.insertAdjacentHTML(
                'beforeend',
                `<style id="noty-opacity">.noty_layout { opacity: ${opacity}; }</style>`
            );
            element = document.getElementById('noty-opacity');
        }
        element.innerHTML = `.noty_layout { opacity: ${opacity}; }`;
    }

    // the home page on the PC shows the batteries too: tell it when something changed
    // (and again every 15 seconds, so an app that was restarted meanwhile hears about them too)
    let devicesSent = '';
    let devicesSentAt = 0;
    function sendDevices(devices) {
        const rows = devices.map((d) => [d[0], d[1], d[2], String(parseInt(d[3], 10)), '', d[5] || '', d[6] || '']);
        const text = JSON.stringify(rows);
        if (text === devicesSent && Date.now() - devicesSentAt < 15000) return;
        devicesSent = text;
        devicesSentAt = Date.now();
        try {
            AppApiVr.NeonCommand(`devices:${text}`);
        } catch {
            // no host in the preview
        }
    }

    async function updateStatsLoop() {
        try {
            if (vrState.lastLocation.onlineFor) {
                vrState.onlineForTimer = timeToText(Date.now() - vrState.lastLocation.onlineFor);
            } else {
                vrState.onlineForTimer = '';
            }

            const devices = await AppApiVr.GetVRDevices();
            wristDevices.value = devices;
            sendDevices(devices);
        } catch (err) {
            console.error(err);
        }
        if (isUnmounted) {
            return;
        }
        updateStatsLoopTimeoutId = workerTimers.setTimeout(() => updateStatsLoop(), 500);
    }

    async function updateVrElectronLoop() {
        try {
            const overlayQueue = await AppApiVr.GetExecuteVrOverlayFunctionQueue();
            if (overlayQueue) {
                overlayQueue.forEach((item) => {
                    // item[0] is the function name, item[1] is already an object
                    const fullFunctionName = item[0];
                    const jsonArg = item[1];

                    if (typeof window.$vr === 'object' && typeof window.$vr[fullFunctionName] === 'function') {
                        window.$vr[fullFunctionName](jsonArg);
                    } else {
                        console.error(`$vr.${fullFunctionName} is not defined or is not a function`);
                    }
                });
            }
        } catch (err) {
            console.error(err);
        }
        if (isUnmounted) {
            return;
        }
        updateVrElectronLoopTimeoutId = workerTimers.setTimeout(() => updateVrElectronLoop(), 500);
    }

    /**
     * @param json
     */
    function playNoty(json) {
        let { noty, message, image } = JSON.parse(json);
        if (typeof noty === 'undefined') {
            console.error('noty is undefined');
            return;
        }
        noty = escapeTagRecursive(noty);
        message = escapeTag(message) || '';
        let text = '';
        let img = '';
        if (image) {
            img = `<img class="noty-img" src="${image}"></img>`;
        }
        switch (noty.type) {
            case 'OnPlayerJoined':
                text = `<strong>${noty.displayName}</strong> has joined`;
                break;
            case 'OnPlayerLeft':
                text = `<strong>${noty.displayName}</strong> has left`;
                break;
            case 'AuraPendingRequest':
                text = `<strong>${noty.displayName}</strong> is here - sent you a friend request ${noty.requestAgo || ''}`;
                break;
            case 'OnPlayerJoining':
                text = `<strong>${noty.displayName}</strong> is joining`;
                break;
            case 'GPS':
                text = `<strong>${noty.displayName}</strong> is in ${displayLocation(
                    noty.location,
                    noty.worldName,
                    noty.groupName
                )}`;
                break;
            case 'Online':
                let locationName = '';
                if (noty.worldName) {
                    locationName = ` to ${displayLocation(noty.location, noty.worldName, noty.groupName)}`;
                }
                text = `<strong>${noty.displayName}</strong> has logged in${locationName}`;
                break;
            case 'Offline':
                text = `<strong>${noty.displayName}</strong> has logged out`;
                break;
            case 'Status':
                text = `<strong>${noty.displayName}</strong> status is now <i>${noty.status}</i> ${noty.statusDescription}`;
                break;
            case 'invite':
                text = `<strong>${noty.senderUsername}</strong> has invited you to ${displayLocation(
                    noty.details.worldId,
                    noty.details.worldName,
                    ''
                )}${message}`;
                break;
            case 'requestInvite':
                text = `<strong>${noty.senderUsername}</strong> has requested an invite ${message}`;
                break;
            case 'inviteResponse':
                text = `<strong>${noty.senderUsername}</strong> has responded to your invite ${message}`;
                break;
            case 'requestInviteResponse':
                text = `<strong>${noty.senderUsername}</strong> has responded to your invite request ${message}`;
                break;
            case 'friendRequest':
                text = `<strong>${noty.senderUsername}</strong> has sent you a friend request`;
                break;
            case 'Friend':
                text = `<strong>${noty.displayName}</strong> is now your friend`;
                break;
            case 'Unfriend':
                text = `<strong>${noty.displayName}</strong> is no longer your friend`;
                break;
            case 'TrustLevel':
                text = `<strong>${noty.displayName}</strong> trust level is now ${noty.trustLevel}`;
                break;
            case 'DisplayName':
                text = `<strong>${noty.previousDisplayName}</strong> changed their name to ${noty.displayName}`;
                break;
            case 'boop':
                text = noty.message;
                break;
            case 'groupChange':
                text = `<strong>${noty.senderUsername}</strong> ${noty.message}`;
                break;
            case 'group.announcement':
                text = noty.message;
                break;
            case 'group.event.created':
                text = noty.message;
                break;
            case 'group.event.starting':
                text = noty.message;
                break;
            case 'group.informative':
                text = noty.message;
                break;
            case 'group.invite':
                text = noty.message;
                break;
            case 'group.joinRequest':
                text = noty.message;
                break;
            case 'group.transfer':
                text = noty.message;
                break;
            case 'group.queueReady':
                text = noty.message;
                break;
            case 'instance.closed':
                text = noty.message;
                break;
            case 'PortalSpawn':
                if (noty.displayName) {
                    text = `<strong>${noty.displayName}</strong> has spawned a portal to ${displayLocation(
                        noty.instanceId,
                        noty.worldName,
                        noty.groupName
                    )}`;
                } else {
                    text = 'User has spawned a portal';
                }
                break;
            case 'AvatarChange':
                text = `<strong>${noty.displayName}</strong> changed into avatar ${noty.name}`;
                break;
            case 'ChatBoxMessage':
                text = `<strong>${noty.displayName}</strong> said ${noty.text}`;
                break;
            case 'Event':
                text = noty.data;
                break;
            case 'External':
                text = noty.message;
                break;
            case 'VideoPlay':
                text = `<strong>Now playing:</strong> ${noty.notyName}`;
                break;
            case 'BlockedOnPlayerJoined':
                text = `Blocked user <strong>${noty.displayName}</strong> has joined`;
                break;
            case 'BlockedOnPlayerLeft':
                text = `Blocked user <strong>${noty.displayName}</strong> has left`;
                break;
            case 'MutedOnPlayerJoined':
                text = `Muted user <strong>${noty.displayName}</strong> has joined`;
                break;
            case 'MutedOnPlayerLeft':
                text = `Muted user <strong>${noty.displayName}</strong> has left`;
                break;
            case 'Blocked':
                text = `<strong>${noty.displayName}</strong> has blocked you`;
                break;
            case 'Unblocked':
                text = `<strong>${noty.displayName}</strong> has unblocked you`;
                break;
            case 'Muted':
                text = `<strong>${noty.displayName}</strong> has muted you`;
                break;
            case 'Unmuted':
                text = `<strong>${noty.displayName}</strong> has unmuted you`;
                break;
            default:
                break;
        }
        if (text) {
            new Noty({
                type: 'alert',
                theme: vrState.config.notificationTheme,
                timeout: vrState.config.notificationTimeout,
                layout: vrState.config.notificationPosition,
                text: `${img}<div class="noty-text">${text}</div>`
            }).show();
        }
    }

    /**
     * @param status
     */
    function statusClass(status) {
        let style = {};
        if (typeof status === 'undefined') {
            return style;
        }
        if (status === 'active') {
            // Online
            style.online = true;
        } else if (status === 'join me') {
            // Join Me
            style.joinme = true;
        } else if (status === 'ask me') {
            // Ask Me
            style.askme = true;
        } else if (status === 'busy') {
            // Do Not Disturb
            style.busy = true;
        }
        return style;
    }

    function notyClear() {
        Noty.closeAll();
    }

    function cleanHudFeedLoop() {
        if (!vrState.cleanHudFeedLoopStatus) {
            return;
        }
        cleanHudFeed();
        if (vrState.hudFeed.length === 0) {
            vrState.cleanHudFeedLoopStatus = false;
            return;
        }
        if (isUnmounted) {
            return;
        }
        cleanHudFeedLoopTimeoutId = workerTimers.setTimeout(() => cleanHudFeedLoop(), 500);
    }

    function cleanHudFeed() {
        const dt = Date.now();
        vrState.hudFeed.forEach((item) => {
            if (item.time + vrState.config.photonOverlayMessageTimeout < dt) {
                removeFromArray(vrState.hudFeed, item);
            }
        });
        if (vrState.hudFeed.length > 10) {
            vrState.hudFeed.length = 10;
        }
        if (!vrState.cleanHudFeedLoopStatus) {
            vrState.cleanHudFeedLoopStatus = true;
            cleanHudFeedLoop();
        }
    }

    /**
     * @param json
     */
    function addEntryHudFeed(json) {
        const data = JSON.parse(json);
        let combo = 1;
        vrState.hudFeed.forEach((item) => {
            if (item.displayName === data.displayName && item.text === data.text) {
                combo = item.combo + 1;
                removeFromArray(vrState.hudFeed, item);
            }
        });
        vrState.hudFeed.unshift({
            time: Date.now(),
            combo,
            ...data
        });
        cleanHudFeed();
    }

    /**
     * @param json
     */
    function updateHudFeedTag(json) {
        const ref = JSON.parse(json);
        vrState.hudFeed.forEach((item) => {
            if (item.userId === ref.userId) {
                item.colour = ref.colour;
            }
        });
    }

    /**
     * @param json
     */
    function updateHudTimeout(json) {
        vrState.hudTimeout = JSON.parse(json);
    }

    /**
     * @param appLanguage
     */
    async function setAppLanguage(appLanguage) {
        if (!appLanguage) {
            return;
        }
        vrState.appLanguage = appLanguage;

        await loadLocalizedStrings(appLanguage);
        changeHtmlLangAttribute(vrState.appLanguage);
        locale.value = vrState.appLanguage;
    }

    const { hudFeed, hudTimeout } = toRefs(vrState);
</script>
