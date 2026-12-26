<template>
    <div class="nf" :class="[w.dark ? 'nf-dark' : 'nf-light', 'nf-' + variant]">
        <template v-if="variant === 'clear'">
            <div class="nf-pane"><div class="nf-flow"></div></div>
            <div class="t nf-soft" style="left: 44px; top: 40px; font-size: 21px">{{ w.dateNice }}</div>
            <div class="t nf-soft nf-cut" style="right: 44px; top: 40px; width: 240px; text-align: right; font-size: 21px">{{ w.place }}</div>
            <div class="t nf-time" style="left: 0; width: 512px; top: 78px; font-size: 178px">{{ w.hm }}</div>
            <div v-for="(s, i) in stats" :key="i" class="t" style="top: 282px; width: 136px; text-align: center" :style="{ left: 36 + i * 152 + 'px' }">
                <div class="nf-num"  :style="{ fontSize: fit(s.value, 40) + 'px', color: s.tone, lineHeight: '44px' }">{{ s.value }}</div>
                <div class="nf-soft" style="font-size: 19px">{{ s.label }}</div>
            </div>
            <WristBattery v-if="w.trk" :list="w.trk" :left="40" :top="398" :width="432" :height="62" :tones="tones" />
            <div v-else class="t nf-soft nf-cut" style="left: 44px; width: 424px; top: 420px; text-align: center; font-size: 22px">{{ w.song }}</div>
        </template>

        <template v-else-if="variant === 'ripple'">
            <div class="nf-pane"><div class="nf-flow"></div></div>
            <svg width="512" height="512" viewBox="0 0 512 512" fill="none" stroke-linecap="round" aria-hidden="true" style="position: absolute; left: 0; top: 0">
                <!-- the logo as a dial: both rings leave the same 54 degree opening at the top -->
                <circle cx="256" cy="256" r="218" class="nf-track" stroke-width="16" pathLength="100" stroke-dasharray="83 17" transform="rotate(-59.4 256 256)" />
                <circle
                    v-if="low"
                    cx="256"
                    cy="256"
                    r="218"
                    :stroke="toneOf(low.pct, true)"
                    stroke-width="16"
                    pathLength="100"
                    :stroke-dasharray="Math.max(0.1, low.pct * 0.83) + ' 100'"
                    transform="rotate(-59.4 256 256)" />
                <circle cx="256" cy="256" r="186" class="nf-track" stroke-width="10" pathLength="100" stroke-dasharray="83 17" transform="rotate(-59.4 256 256)" />
                <circle cx="256" cy="256" r="186" stroke="currentColor" stroke-width="10" pathLength="100" :stroke-dasharray="Math.max(0.1, w.fpsPct * 0.83) + ' 100'" transform="rotate(-59.4 256 256)" />
            </svg>
            <div class="t nf-time" style="left: 0; width: 512px; top: 172px; font-size: 124px">{{ w.hm }}</div>
            <div class="t nf-soft" style="left: 0; width: 512px; top: 146px; text-align: center; font-size: 21px">{{ w.dateNice }}</div>
            <div class="t" style="left: 0; width: 512px; top: 306px; text-align: center; font-size: 26px; font-weight: 600">{{ w.fps }} <span class="nf-soft" style="font-weight: 500">fps</span></div>
            <div v-if="low" class="t" style="left: 0; width: 512px; top: 342px; text-align: center; font-size: 26px; font-weight: 600" :style="{ color: toneOf(low.pct) }">{{ low.pct }}% <span class="nf-soft" style="font-weight: 500">{{ low.short }}</span></div>
        </template>

        <template v-else-if="variant === 'tube'">
            <div class="nf-pane"></div>
            <div class="t" style="left: 0; top: 116px; width: 512px; height: 210px">
                <svg width="512" height="210" viewBox="0 0 512 210" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="position: absolute; left: 0; top: 0; overflow: visible">
                    <g v-for="(d, i) in digits" :key="i" :transform="`translate(${d.x} 30) scale(1.36)`" :style="{ color: d.color }">
                        <path :d="d.path" stroke="currentColor" stroke-width="15" opacity="0.16" />
                        <path :d="d.path" stroke="currentColor" stroke-width="10" opacity="0.4" />
                        <path :d="d.path" stroke="currentColor" stroke-width="6.4" />
                        <path :d="d.path" stroke="#fff" stroke-width="2.6" />
                    </g>
                </svg>
            </div>
            <div class="t nf-soft" style="left: 0; width: 512px; top: 58px; text-align: center; font-size: 22px">{{ w.dateNice }}</div>
            <WristBattery v-if="w.trk" :list="w.trk" :left="44" :top="376" :width="424" :height="62" :tones="tones" />
            <div v-else class="t nf-soft nf-cut" style="left: 44px; width: 424px; top: 396px; text-align: center; font-size: 22px">{{ w.fps }} fps, {{ w.here }} here</div>
        </template>

        <template v-else-if="variant === 'charge'">
            <div class="nf-pane"><div class="nf-flow"></div></div>
            <div class="t nf-num" style="left: 42px; top: 34px; font-size: 72px">{{ w.hm }}</div>
            <div class="t nf-soft" style="right: 44px; top: 42px; text-align: right; font-size: 21px; line-height: 1.35">{{ w.fps }} fps<br />{{ w.here }} here</div>
            <template v-for="(r, i) in rows" :key="i">
                <div class="nf-bar" :style="{ left: 42 + r.x + 'px', top: 130 + r.y + r.h - 9 + 'px', width: r.w + 'px' }"><i :style="{ width: Math.max(0, r.pct) + '%', background: toneOf(r.pct, true) }"></i></div>
                <div class="t nf-cut" :style="{ left: 42 + r.x + 'px', top: 130 + r.y + (r.h - 12 - r.nf * 1.2) / 2 + 'px', width: r.w - 74 + 'px', fontSize: r.nf + 'px', fontWeight: 500 }">{{ r.name }}</div>
                <div class="t nf-num" :style="{ left: 42 + r.x + r.w - 90 + 'px', width: '90px', textAlign: 'right', top: 130 + r.y + (r.h - 12 - r.pf) / 2 + 'px', fontSize: r.pf + 'px', color: toneOf(r.pct) }">{{ r.pct < 0 ? '--' : r.pct }}<span v-if="r.charging">+</span></div>
            </template>
            <div v-if="!rows.length" class="t nf-soft" style="left: 0; width: 512px; top: 270px; text-align: center; font-size: 24px">Waiting for SteamVR</div>
        </template>

        <template v-else>
            <div class="nf-pane"><div class="nf-flow"></div></div>
            <div class="t nf-num" style="left: 48px; top: 186px; font-size: 118px">{{ w.hm }}</div>
            <div v-if="low" class="t" style="right: 50px; top: 208px; width: 110px; text-align: center">
                <div class="nf-num" style="font-size: 44px" :style="{ color: toneOf(low.pct) }">{{ low.pct }}%</div>
                <div class="nf-soft" style="font-size: 20px">{{ low.short }}</div>
            </div>
            <div v-else class="t" style="right: 50px; top: 208px; width: 110px; text-align: center">
                <div class="nf-num" style="font-size: 44px">{{ w.fps }}</div>
                <div class="nf-soft" style="font-size: 20px">fps</div>
            </div>
        </template>
    </div>
</template>

<script setup>
    import { computed } from 'vue';

    import WristBattery from './WristBattery.vue';
    import { faceTones, lowestOf, pageRows } from './trackers';

    /** The watch faces made for Neon's glass look. Anything with class "t" floats in front of the pane in the headset. */
    const props = defineProps({
        variant: { type: String, required: true },
        w: { type: Object, required: true }
    });

    const bright = computed(() => props.w.dark || props.variant === 'tube');
    const tones = computed(() => faceTones(bright.value));
    const toneOf = (pct, bar = false) => (pct < 0 ? 'inherit' : tones.value(pct) || (bar ? 'currentColor' : 'inherit'));
    const low = computed(() => lowestOf(props.w.trk));
    const rows = computed(() => pageRows(props.w.devices || [], 428, 338));
    const fit = (text, max) => Math.min(max, Math.floor(134 / (Math.max(3, String(text).length) * 0.56)));
    const stats = computed(() => {
        const w = props.w;
        const third = w.stat3.label === 'REQ' ? { value: w.stat3.value, label: 'requests' } : w.afk ? { value: 'on', label: 'afk' } : null;
        return [{ value: w.fps, label: 'fps' }, { value: w.micWord, label: 'mic', tone: w.micLive ? '' : tones.value(0) }, third || { value: w.here, label: 'here' }];
    });

    // single-stroke digits in a 60 x 100 box, drawn the way a glass bender would
    const TUBE = {
        0: 'M30 6C48 6 54 22 54 50S48 94 30 94 6 78 6 50 12 6 30 6Z',
        1: 'M16 22 34 6V94',
        2: 'M8 28C8 14 18 6 31 6 45 6 53 15 53 28 53 48 8 68 8 94H54',
        3: 'M9 20C13 10 21 6 30 6 43 6 51 14 51 26 51 39 42 47 28 47 44 47 54 56 54 70 54 85 44 94 30 94 19 94 10 88 7 78',
        4: 'M42 94V6L6 66H56',
        5: 'M50 6H16L11 44C17 38 24 36 31 36 45 36 54 48 54 65 54 82 45 94 30 94 19 94 11 89 7 80',
        6: 'M46 8C24 16 8 40 8 66 8 84 17 94 31 94 45 94 54 83 54 67 54 51 45 42 32 42 20 42 11 50 8 62',
        7: 'M7 6H54L24 94',
        8: 'M30 47C17 47 10 38 10 27 10 14 18 6 30 6S50 14 50 27C50 38 43 47 30 47 15 47 6 57 6 70 6 85 16 94 30 94S54 85 54 70C54 57 45 47 30 47Z',
        9: 'M14 92C36 84 52 60 52 34 52 16 43 6 29 6 15 6 6 17 6 33 6 49 15 58 28 58 40 58 49 50 52 38',
        ':': 'M10 32V33M10 68V69'
    };
    const digits = computed(() => {
        const text = String(props.w.hm).replace(/[^0-9:]/g, '');
        const widths = [...text].map((c) => (c === ':' ? 46 : 96));
        let x = (512 - widths.reduce((a, b) => a + b, 0) + 14) / 2;
        return [...text].map((c, i) => {
            const d = { x, path: TUBE[c], color: `var(--nf-${i < 2 ? 1 : i === 2 ? 2 : 3})` };
            x += widths[i];
            return d;
        });
    });
</script>
