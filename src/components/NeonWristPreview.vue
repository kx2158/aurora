<template>
    <div class="nwp" :style="{ width: size + 'px', height: size + 'px' }" aria-hidden="true">
        <div class="nw-root nwp-root" :style="{ transform: 'scale(' + size / 512 + ')', '--nw-fps': w.tone }">
            <WristMenu v-if="kind === 'menu'" :menu-style="menuStyle" :w="w" />
            <WristWatch v-else :variant="variant" :w="w" />
        </div>
    </div>
</template>

<script setup>
    import { computed, onBeforeUnmount, ref } from 'vue';

    import { WATCH_ONLY } from '../services/neonVrStyle';
    import WristMenu from '../vr/wrist/WristMenu.vue';
    import WristWatch from '../vr/wrist/WristWatch.vue';
    import '../vr/wrist/wrist.css';

    const props = defineProps({
        variant: { type: String, required: true },
        // "watch" shows the face on the right wrist, "menu" the menu that opens on the left wrist
        kind: { type: String, default: 'watch' },
        size: { type: Number, default: 150 }
    });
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
            req: 2,
            stat3: { label: 'REQ', value: 2, long: 'REQUESTS', chip: '2 requests', tone: '' },
            trk: [
                { short: 'Head', pct: 71 },
                { short: 'Hip', pct: 52 },
                { short: 'L Foot', pct: 38 },
                { short: 'R Foot', pct: 64 }
            ],
            trkLine: 'Head 71%  Hip 52%  L Foot 38%  R Foot 64%',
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
    .nwp-root {
        left: 0;
        top: 0;
        transform-origin: 0 0;
        z-index: 1;
    }
</style>
