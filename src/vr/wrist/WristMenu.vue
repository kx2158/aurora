<template>
    <div class="wm" :class="['wm-' + m.design, 'wm-on-' + ground, 'wm-c-' + m.corners, dark ? 'wm-dark' : 'wm-light', { 'wm-bare': !m.names }]">
        <div v-if="ground !== 'none'" class="wm-plate"><div v-if="ground === 'glass'" class="wm-flow"></div></div>

        <!-- Halo: the ring of the logo, cut into buttons -->
        <template v-if="m.design === 'halo'">
            <svg class="wm-fill" viewBox="0 0 512 512" fill="none" stroke-linecap="round" aria-hidden="true">
                <g v-for="(a, i) in arcs" :key="i">
                    <path :d="a.track" class="wm-track" stroke-width="7" />
                    <path v-if="a.pct > 0" :d="a.fill" :stroke="a.tone" stroke-width="7" />
                </g>
            </svg>
            <div class="wm-mid" :style="{ width: (lay.hole - 14) * 2 + 'px', '--h': lay.hole / 138 }">
                <b class="wm-time">{{ w.hm }}</b>
                <span>{{ w.fps }} fps</span>
                <span v-if="low" class="wm-low"><b :style="{ color: tone(low.pct) }">{{ low.pct }}%</b> {{ low.short }}</span>
            </div>
            <button v-for="b in lay.cells" :key="b.cmd" type="button" class="wm-b" :class="{ on: b.on, warn: b.warn }" :style="{ '--c': tint(b.i), clipPath: `path('${b.d}')` }" :aria-label="b.label" @click="press(b)">
                <span class="wm-in" :style="{ left: b.cx + 'px', top: b.cy + 'px', width: b.text + 'px' }">
                    <b v-if="b.big" class="wm-num" :style="{ fontSize: (m.names ? (lay.hole > 100 ? 36 : 28) : 46) + 'px' }">{{ b.big }}</b>
                    <NeonIcon v-else :name="b.icon" :size="m.names ? (lay.hole > 100 ? 38 : 27) : 46" :stroke="1.9" />
                    <span v-if="m.names" class="wm-name" :style="{ fontSize: fitText(shown(b), b.text * (twoLines(shown(b)).length > 1 ? 0.84 : 1), lay.hole > 100 ? 21 : 17, 13.5) + 'px' }"><i v-for="l in twoLines(shown(b))" :key="l">{{ l }}</i></span>
                </span>
            </button>
        </template>

        <!-- Record: the cover of the song in a ring of buttons -->
        <template v-else-if="m.design === 'record'">
            <div class="wm-label" :style="{ width: lay.hole * 2 + 'px', height: lay.hole * 2 + 'px' }">
                <img v-if="w.cover" :src="w.cover" alt="" />
                <span v-else class="wm-nocover"><NeonIcon name="music" :size="58" :stroke="1.4" /></span>
                <div>
                    <b :style="{ fontSize: fitText(title, lay.hole * 1.25, 24, 15, 1) + 'px' }">{{ title }}</b>
                    <span>{{ under }}</span>
                </div>
            </div>
            <button v-for="b in lay.cells" :key="b.cmd" type="button" class="wm-b wm-key" :class="{ on: b.on, warn: b.warn }" :style="box(b)" :aria-label="b.label" @click="press(b)">
                <b v-if="b.big" class="wm-num" :style="{ fontSize: b.r * (named ? 0.62 : 0.85) + 'px' }">{{ b.big }}</b>
                <NeonIcon v-else :name="b.icon" :size="b.r * (named ? 0.66 : 0.95)" :stroke="1.9" />
                <span v-if="named" class="wm-name" :style="{ fontSize: fitText(shown(b), b.r * 1.62, 18, 13) + 'px' }"><i v-for="l in twoLines(shown(b))" :key="l">{{ l }}</i></span>
            </button>
        </template>

        <!-- Sleeve: the cover with its title, the buttons below -->
        <template v-else-if="m.design === 'sleeve'">
            <div class="wm-card" :style="{ height: lay.card.h + 'px' }">
                <img v-if="w.cover" :src="w.cover" alt="" :style="{ width: Math.min(236, lay.card.h) + 'px' }" />
                <span v-else class="wm-nocover" :style="{ width: Math.min(236, lay.card.h) + 'px' }"><NeonIcon name="music" :size="Math.min(64, lay.card.h * 0.4)" :stroke="1.4" /></span>
                <div>
                    <b :style="{ fontSize: fitText(title, 440 - Math.min(236, lay.card.h) - (lay.card.h < 180 ? 60 : 0), 32, 18, lay.card.h < 150 ? 1 : 2) + 'px' }">{{ title }}</b>
                    <span>{{ w.artist }}</span>
                    <span v-if="lay.card.h > 130">{{ w.hm }}<template v-if="low">, {{ low.short }} {{ low.pct }}%</template></span>
                </div>
            </div>
            <button v-for="b in lay.cells" :key="b.cmd" type="button" class="wm-b wm-key" :class="{ on: b.on, warn: b.warn }" :style="box(b)" :aria-label="b.label" @click="press(b)">
                <b v-if="b.big" class="wm-num" :style="{ fontSize: Math.min(40, b.h * 0.42) + 'px' }">{{ b.big }}</b>
                <NeonIcon v-else :name="b.icon" :size="Math.min(40, b.h * (m.names ? 0.4 : 0.55))" :stroke="1.9" />
                <span v-if="m.names" class="wm-name" :style="{ fontSize: fitText(shown(b), b.w - 14, 19, 13, 1) + 'px' }"><i>{{ shown(b) }}</i></span>
            </button>
        </template>

        <!-- Sign: icons bent from glass tube, lit when they are on -->
        <template v-else-if="m.design === 'sign'">
            <div v-if="ground === 'none'" class="wm-strip" :class="{ low: !lay.bats.length }"></div>
            <svg class="wm-fill" viewBox="0 0 512 512" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <g v-if="ground !== 'none'" style="color: var(--nf-1)">
                    <path v-for="(s, i) in GLOW" :key="i" d="M428 20H76A56 56 0 0 0 20 76V436A56 56 0 0 0 76 492H436A56 56 0 0 0 492 436V84" :stroke="s.c" :stroke-width="s.w * 0.75" :opacity="s.o" />
                </g>
                <g v-for="(d, i) in clock.digits" :key="'d' + i" :transform="`translate(${46 + d.x * 0.56} 40) scale(0.56)`" :style="{ color: d.color }">
                    <path v-for="(s, k) in GLOW" :key="k" :d="d.path" :stroke="s.c" :stroke-width="s.w * 1.5" :opacity="s.o" />
                </g>
            </svg>
            <div class="wm-side" :style="{ left: 62 + clock.width * 0.56 + 'px', top: '42px' }">{{ w.fps }} fps<br />{{ w.here }} here</div>
            <WristBattery v-if="lay.bats.length" :list="lay.bats" :left="42" :top="108" :width="428" :height="56" :tones="tone" />
            <button v-for="b in lay.cells" :key="b.cmd" type="button" class="wm-b" :class="{ on: b.on, warn: b.warn }" :style="{ ...box(b), '--c': tint(b.i) }" :aria-label="b.label" @click="press(b)">
                <span class="wm-tube" :style="{ '--s': tubeSize(b) + 'px' }">
                    <template v-if="b.big"><b v-for="k in 3" :key="k" class="wm-num">{{ b.big }}</b></template>
                    <template v-else><NeonIcon v-for="(s, k) in [4.6, 2.5, 0.9]" :key="k" :name="b.icon" :size="tubeSize(b)" :stroke="s" /></template>
                </span>
                <span v-if="m.names" class="wm-name" :style="{ fontSize: signFont(b) + 'px' }">
                    <i v-for="l in signLines(b)" :key="l">{{ l }}</i>
                </span>
            </button>
        </template>

        <!-- Bubbles: gas in soap bubbles -->
        <template v-else-if="m.design === 'bubbles'">
            <div class="wm-ball wm-clock" :style="{ ...ball(lay.clock), '--c': 'var(--nf-1)' }">
                <b class="wm-time" :style="{ fontSize: lay.clock.r * 0.62 + 'px' }">{{ w.hm }}</b>
                <span>{{ w.fps }} fps</span>
            </div>
            <div v-for="(d, i) in cups" :key="'c' + i" class="wm-ball wm-cup" :style="{ ...ball(d), '--c': d.tone, '--p': d.pct + '%' }">
                <b>{{ d.pct }}</b><span>{{ d.short }}</span>
            </div>
            <button v-for="b in lay.cells" :key="b.cmd" type="button" class="wm-b wm-ball" :class="{ on: b.on, warn: b.warn }" :style="{ ...box(b), '--c': tint(b.i), '--d': tint(b.i + 2) }" :aria-label="b.label" @click="press(b)">
                <b v-if="b.big" class="wm-num" :style="{ fontSize: b.r * (m.names ? 0.62 : 0.85) + 'px' }">{{ b.big }}</b>
                <NeonIcon v-else :name="b.icon" :size="b.r * (m.names ? 0.66 : 0.9)" :stroke="1.9" />
                <span v-if="m.names" class="wm-name" :style="{ fontSize: fitText(shown(b), b.r * 1.6, 19, 13.5) + 'px' }"><i v-for="l in twoLines(shown(b))" :key="l">{{ l }}</i></span>
            </button>
        </template>

        <!-- Blocks: tiles of different sizes, the first button is the biggest -->
        <template v-else-if="m.design === 'blocks'">
            <b class="wm-time" style="left: 34px; top: 26px; font-size: 62px">{{ w.hm }}</b>
            <div class="wm-side" :style="{ left: 48 + String(w.hm).length * 33 + 'px', top: '34px' }">{{ w.fps }} fps<br />{{ w.here }} here</div>
            <div v-if="ground === 'none' && lay.bats.length" class="wm-strip"></div>
            <WristBattery v-if="lay.bats.length" :list="lay.bats" :left="34" :top="426" :width="444" :height="58" :tones="tone" />
            <button v-for="b in lay.cells" :key="b.cmd" type="button" class="wm-b" :class="['is-' + b.size, { on: b.on, warn: b.warn }]" :style="{ ...box(b), '--c': tint(b.i) }" :aria-label="b.label" @click="press(b)">
                <b v-if="b.big && roomy(b)" class="wm-num" :style="{ fontSize: blockIcon(b) + 'px' }">{{ b.big }}</b>
                <NeonIcon v-else-if="roomy(b)" :name="b.icon" :size="blockIcon(b)" :stroke="b.size === 'big' ? 1.4 : 1.9" />
                <span v-if="m.names" class="wm-name" :style="{ fontSize: blockText(b) + 'px' }"><i v-for="l in !roomy(b) ? twoLines(b.label) : b.size === 'wide' ? [shown(b)] : twoLines(shown(b))" :key="l">{{ l }}</i></span>
            </button>
        </template>

        <!-- Poster: only words -->
        <template v-else>
            <b class="wm-time" style="left: 34px; top: 24px; font-size: 54px">{{ w.hm }}</b>
            <div class="wm-side" :style="{ left: 48 + String(w.hm).length * 29 + 'px', top: '28px' }">{{ w.fps }} fps<br />{{ w.here }} here</div>
            <div v-if="ground === 'none' && lay.bats.length" class="wm-strip"></div>
            <WristBattery v-if="lay.bats.length" :list="lay.bats" :left="34" :top="426" :width="444" :height="56" :tones="tone" />
            <button v-for="b in lay.cells" :key="b.cmd" type="button" class="wm-b" :class="{ on: b.on, warn: b.warn }" :style="{ ...box(b), '--c': tint(b.i), '--f': b.f + 'px' }" :aria-label="b.label" @click="press(b)">
                <svg :width="b.w" :height="b.h" aria-hidden="true"><text :x="b.tx - b.x" :y="b.h / 2" dominant-baseline="central" :textLength="b.tw" lengthAdjust="spacingAndGlyphs" :font-size="b.f">{{ b.label }}</text></svg>
            </button>
        </template>

        <button type="button" class="wm-x" :class="'wm-x-' + m.design" :style="m.design === 'record' ? { top: lay.close.y - 28 + 'px' } : null" aria-label="Close" @click="emit('press', 'wristClose')"><NeonIcon name="close" :size="28" :stroke="2.2" /></button>
    </div>
</template>

<script setup>
    import { computed } from 'vue';

    import NeonIcon from '../../components/NeonIcon.vue';
    import WristBattery from './WristBattery.vue';
    import { fitText, menuLayout, twoLines } from './menuLayouts';
    import { faceTones, lowestOf } from './trackers';
    import { tubeDigits } from './tubes';
    import './wristMenu.css';

    /**
     * The menu on the left wrist, in seven designs that all carry the buttons you picked. In the headset it is drawn twice:
     * a base that catches the laser, and the buttons again on a layer that floats in front of it.
     */
    const props = defineProps({ w: { type: Object, required: true } });
    const emit = defineEmits(['press']);
    const press = (b) => emit('press', b.cmd);

    const m = computed(() => props.w.mine);
    const ground = computed(() => m.value.ground);
    // a neon sign needs the dark, whatever Windows is set to
    const dark = computed(() => props.w.dark || m.value.design === 'sign' || ground.value === 'dark');
    const tone = computed(() => {
        const f = faceTones(dark.value || ground.value === 'none');
        return (pct) => f(pct) || 'currentColor';
    });
    const lay = computed(() => menuLayout(m.value, props.w.trk));
    const low = computed(() => lowestOf(lay.value.bats));

    // the middle of the record and the sleeve: the song, or the time when nothing plays
    const title = computed(() => props.w.title || props.w.hm);
    const under = computed(() => (props.w.title ? props.w.artist : low.value ? `${low.value.short} ${low.value.pct}%` : ''));
    const named = computed(() => m.value.names && !lay.value.small);

    const tint = (i) => `var(--nf-${(i % 5) + 1})`;
    // a timer already shows its number large, so only the unit goes under it
    const shown = (b) => (b.big ? b.unit : b.label);
    const box = (b) => ({ left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
    const ball = (b) => ({ left: b.x - b.r + 'px', top: b.y - b.r + 'px', width: b.r * 2 + 'px', height: b.r * 2 + 'px' });

    /** A glass tube is four strokes on top of each other: halo, glow, colour, hot core. */
    const GLOW = [
        { w: 17, o: 0.14, c: 'currentColor' },
        { w: 11, o: 0.34, c: 'currentColor' },
        { w: 7, o: 1, c: 'currentColor' },
        { w: 2.6, o: 0.95, c: '#fff' }
    ];
    const clock = computed(() => tubeDigits(props.w.hm));
    // one line while it stays readable, the picture needs the room more
    const signOne = (b) => b.h <= 100 || fitText(shown(b), b.w - 6, 21, 1, 1) >= 16;
    const signLines = (b) => (signOne(b) ? [shown(b)] : twoLines(shown(b)));
    const signFont = (b) => fitText(shown(b), b.w - 10, b.h > 90 ? 21 : 18, 14, signOne(b) ? 1 : 2);
    const tubeSize = (b) => Math.round(Math.min(m.value.names ? b.h - 20 - signLines(b).length * signFont(b) * 1.1 : b.h - 16, b.w - 24, 84));

    /** Is there room for a picture above the name? Without it the words stay large. */
    const roomy = (b) => !m.value.names || b.size !== 'small' || b.h - twoLines(shown(b)).length * 21 > 42;
    const blockIcon = (b) => (b.size === 'big' ? Math.min(112, b.h * 0.52) : Math.min(m.value.names ? 44 : 60, m.value.names && b.size === 'small' ? b.h - twoLines(shown(b)).length * 21 - 14 : b.h * 0.6));
    const blockText = (b) => (b.size === 'big' ? fitText(shown(b), b.w - 36, 34, 20) : fitText(shown(b), b.w - 20, b.size === 'wide' ? 24 : 20, 14, b.size === 'wide' ? 1 : 2));

    /** One arc per device around the clock of the halo, with the same opening at the top. */
    const arcs = computed(() => {
        const list = lay.value.bats;
        const r = lay.value.hole - 13;
        const step = 306 / Math.max(1, list.length);
        const at = (deg) => [256 + r * Math.sin((deg * Math.PI) / 180), 256 - r * Math.cos((deg * Math.PI) / 180)].map((v) => v.toFixed(1)).join(' ');
        const arc = (a, b) => `M${at(a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${at(b)}`;
        return list.map((d, i) => {
            const a = 27 + i * step + 5;
            const b = 27 + (i + 1) * step - 5;
            return { pct: d.pct, tone: tone.value(d.pct), track: arc(a, b), fill: arc(a, a + ((b - a) * Math.max(4, d.pct)) / 100) };
        });
    });
    /** One little bubble per device along the bottom, filled as high as its charge. */
    const cups = computed(() => {
        const list = lay.value.bats.slice(0, 9);
        const r = Math.min(35, (500 - 6 * (list.length - 1)) / Math.max(1, list.length) / 2);
        const all = list.length * r * 2 + (list.length - 1) * 6;
        return list.map((d, i) => ({ ...d, r, x: (512 - all) / 2 + r + i * (r * 2 + 6), y: 470, tone: tone.value(d.pct) === 'currentColor' ? `var(--nf-${(i % 5) + 1})` : tone.value(d.pct) }));
    });
</script>
