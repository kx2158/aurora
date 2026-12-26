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
    import { tubeDigits } from './tubes';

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

    // the digits of the Tube face, centred on the pane
    const digits = computed(() => {
        const { digits: list, width } = tubeDigits(props.w.hm);
        return list.map((d) => ({ ...d, x: d.x + (490 - width) / 2 }));
    });
</script>
