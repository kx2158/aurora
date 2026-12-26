<template>
    <div class="nwp" :class="{ plain: fresh }" :style="{ width: size + 'px', height: size + 'px' }">
        <div class="nw-root nwp-root" :class="{ 'nw-new': fresh }" aria-hidden="true" :style="{ transform: 'scale(' + size / 512 + ')', '--nw-fps': w.tone }">
            <WristMenu v-if="kind === 'menu'" :menu-style="menuStyle" :w="w" />
            <WristWatch v-else :variant="variant" :w="w" />
        </div>
        <!-- the menu you put together: the same buttons again, for picking and dragging -->
        <template v-if="kind === 'menu' && variant === 'mine'">
            <button
                v-for="(b, i) in handles"
                :key="b.cmd"
                type="button"
                class="nwp-h"
                draggable="true"
                :aria-label="b.label"
                :style="{ left: b.x * k + 'px', top: b.y * k + 'px', width: b.w * k + 'px', height: b.h * k + 'px' }"
                @click="emit('pick', b.cmd)"
                @dragstart="(e) => { from = i; e.dataTransfer.setData('text/plain', b.cmd); }"
                @dragover.prevent
                @drop.prevent="from >= 0 && emit('reorder', from, i)"
                @dragend="from = -1"></button>
        </template>
    </div>
</template>

<script setup>
    import { computed, onBeforeUnmount, ref } from 'vue';
    import { storeToRefs } from 'pinia';

    import { WRIST_BUTTONS } from '../services/neonSetup';
    import { NEW_FACES, WATCH_ONLY, wristMine } from '../services/neonVrStyle';
    import { useAppearanceSettingsStore } from '../stores';
    import { mineGrid } from '../vr/wrist/trackers';
    import WristMenu from '../vr/wrist/WristMenu.vue';
    import WristWatch from '../vr/wrist/WristWatch.vue';
    import '../vr/wrist/wrist.css';
    import '../vr/wrist/neonFaces.css';

    const props = defineProps({
        variant: { type: String, required: true },
        // "watch" shows the face on the right wrist, "menu" the menu that opens on the left wrist
        kind: { type: String, default: 'watch' },
        size: { type: Number, default: 150 }
    });
    const emit = defineEmits(['pick', 'reorder']);
    const { isDarkMode } = storeToRefs(useAppearanceSettingsStore());
    const fresh = computed(() => NEW_FACES.includes(props.variant) || props.variant === 'mine');
    const k = computed(() => props.size / 512);
    let from = -1;
    // sample lights, so you see what a button looks like when its feature is on
    const LIT = ['mmMusic', 'chatbox'];
    const mine = computed(() => ({
        ...wristMine,
        items: wristMine.buttons.map((cmd) => ({ cmd, label: WRIST_BUTTONS.find((b) => b.cmd === cmd).label, on: LIT.includes(cmd), warn: false }))
    }));
    const handles = computed(() => mineGrid(mine.value.items, wristMine.cols, wristMine.batteries ? 178 : 106));
    const SAMPLE = [['Headset', 'Head', 71], ['Left controller', 'L Hand', 88], ['Right controller', 'R Hand', 64], ['Hip', 'Hip', 52], ['L Foot', 'L Foot', 38], ['R Foot', 'R Foot', 17]].map(([name, short, pct]) => ({ name, short, pct, charging: false }));
    // the cute watch faces have no menu of their own, the left wrist keeps the glass look
    const menuStyle = computed(() => (WATCH_ONLY.includes(props.variant) ? 'glass' : props.variant));

    // sample numbers, the same shape the headset page feeds the watch
    const now = ref(new Date());
    const timer = setInterval(() => {
        now.value = new Date();
    }, 1000);
    onBeforeUnmount(() => clearInterval(timer));

    const hist = Array.from({ length: 32 }, (_, i) => 0.25 + 0.18 * Math.sin(i / 3) + 0.05 * Math.cos(i * 1.7));
    const item = (cmd, icon, label, on) => ({ cmd, icon, label, on, warn: false, hasState: true });

    const w = computed(() => {
        const d = now.value;
        const pad = (n) => String(n).padStart(2, '0');
        const sec = pad(d.getSeconds());
        const items = [
            item('stt', 'mic', 'Speech', false),
            item('mmMute', 'mic', 'Mute', false),
            item('mmMusic', 'music', 'Music', true),
            item('chatbox', 'chat', 'Chatbox', true),
            item('requests', 'heart', 'Req. HUD', true),
            item('afk', 'moon', 'AFK', false),
            item('dragToggle', 'arrow', 'Space drag', true),
            item('dragReset', 'refresh', 'Reset space', false),
            item('brb', 'chat', 'BRB', false),
            item('timer15', 'alarm', 'Timer 15m', false)
        ];
        return {
            hm: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
            sec,
            sec2: sec.slice(1),
            dateShort: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase(),
            dayLong: d.toLocaleDateString('en-GB', { weekday: 'long' }),
            place: 'Neon Lounge',
            here: 12,
            fps: 90,
            fpsPct: '100.0',
            ms: '11.1',
            frameMs: '11.1',
            hz: 90,
            tone: '#4fe3a0',
            bars: hist,
            fpsLow: false,
            segs4: (width, top, bottom) => {
                const n = hist.length;
                const pt = (v, i) => `${((i * width) / (n - 1)).toFixed(1)},${(bottom - v * (bottom - top)).toFixed(1)}`;
                return [0, 1, 2, 3].map((q) => {
                    const from = Math.floor((q * (n - 1)) / 4);
                    const to = Math.floor(((q + 1) * (n - 1)) / 4);
                    return hist.slice(from, to + 1).map((v, k) => pt(v, from + k)).join(' ');
                });
            },
            segs: 20,
            line: (width, top, bottom) =>
                hist.map((v, i) => `${((i * width) / (hist.length - 1)).toFixed(1)},${(bottom - v * (bottom - top)).toFixed(1)}`).join(' '),
            micLive: true,
            micWord: 'live',
            micTone: '#4fe3a0',
            req: 0,
            stat3: { label: 'LOWEST', value: '17%', long: 'LOWEST', chip: 'R Foot 17%', tone: '#ff6b7a' },
            dark: isDarkMode.value,
            mine: mine.value,
            devices: SAMPLE,
            dateNice: d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }),
            trk: SAMPLE,
            trkLine: 'R Foot 17%  L Foot 38%  Hip 52%',
            song: 'Now playing',
            playing: true,
            afk: false,
            hudOn: true,
            height: '1.70',
            sttWord: 'off',
            items: items.slice(0, 9),
            items10: items,
            items8: items.slice(0, 8),
            items8i: [...items.slice(0, 4), ...items.slice(5, 7), items[7], items[8]],
            items7: [items[0], items[1], items[3], items[4], items[5], items[6], items[9]],
            quick: [items[0], items[1], items[2], items[3], items[6]],
            media: [
                { cmd: 'mPrev', icon: 'prev', label: 'Previous', on: false },
                { cmd: 'mPlay', icon: 'pause', label: 'Pause', on: false },
                { cmd: 'mNext', icon: 'next', label: 'Next', on: false },
                { cmd: 'mRepeat', icon: 'repeat', label: 'Repeat', on: true, badge: '' }
            ],
            feed: ['12:01 Friend joined', '11:58 Friend online']
        };
    });
    // keep the prop reactive for the template
    void props;
</script>

<style scoped>
    .nwp {
        position: relative;
        overflow: hidden;
        border-radius: 14px;
        background: radial-gradient(circle at 30% 20%, #2a2f3a, #0e1014 70%);
        --vr-accent: var(--primary, #8ab4ff);
        --vr-text: #eceef2;
        --vr-border-strong: rgba(255, 255, 255, 0.18);
        flex: none;
    }
    .nwp.plain {
        background: none;
        border-radius: 0;
    }
    .nwp-h {
        position: absolute;
        z-index: 2;
        border-radius: 14px;
        cursor: grab;
    }
    .nwp-h:hover {
        box-shadow: inset 0 0 0 2px currentColor;
    }
    .nwp-root {
        left: 0;
        top: 0;
        transform-origin: 0 0;
        z-index: 1;
    }
</style>
