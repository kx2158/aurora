<template>
    <WristMine v-if="menuStyle === 'mine'" :w="w" @press="(c) => emit('press', c)" />
    <div v-else class="nw-face">
<template v-if="menuStyle === 'glass' || menuStyle === 'aurora'"><div class="nw-shell nw-glass-shell" :class="{ 'nw-aurora-shell': menuStyle === 'aurora' }" style="border-radius:64px">
<div class="nw-glow g1"></div><div class="nw-glow g2"></div><div class="nw-sheen"></div>
<div class="t " style="left:40px;top:30px;font-size:30px;font-weight:600">Neon</div>
<div class="t m" style="right:40px;top:40px;font-size:14px;letter-spacing:1.5px;color:var(--nw-dim)">Y TO CLOSE</div>
<button v-for="(it, i) in w.items" :key="it.cmd" class="t tile" :class="{ on: it.on, warn: it.warn }" :style="{ left: 36 + (i % 3) * 151 + 'px', top: 90 + Math.floor(i / 3) * 90 + 'px' }" @click="emit('press', it.cmd)"><AuroraIcon :name="it.icon" :size="30" :stroke="1.8" /><span>{{ it.label }}</span></button>
<WristMedia :w="w" kind="pill" box="left:36px;top:360px;width:440px;height:48px" :size="24" @press="(c) => emit('press', c)" />
<div class="t card" style="left:36px;top:416px;width:440px;height:68px;border-radius:28px">
<div class="t " style="left:24px;top:10px;font-size:14px;color:var(--nw-dim)">Height</div><div class="t m" style="left:24px;top:32px;font-size:24px;font-weight:700">{{ w.height }}</div>
<button class="t pill" style="left:210px;top:16px;width:60px;height:36px" @click="emit('press', 'heightDown')">&minus;</button><button class="t pill" style="left:282px;top:16px;width:60px;height:36px" @click="emit('press', 'heightUp')">+</button><button class="t pill ghost" style="left:354px;top:16px;width:68px;height:36px;font-size:14px" @click="emit('press', 'heightNormal')">Normal</button></div>
</div></template>
<template v-else-if="menuStyle === 'slab' || menuStyle === 'prism'"><div class="nw-shell nw-slab-shell" :class="{ 'nw-prism-shell': menuStyle === 'prism' }" style="border-radius:64px">

<div class="t " style="left:40px;top:30px;font-size:30px;font-weight:600">Neon</div>
<div class="t m" style="right:40px;top:40px;font-size:14px;letter-spacing:1.5px;color:var(--nw-dim)">Y TO CLOSE</div>
<button v-for="(it, i) in w.items" :key="it.cmd" class="t tile" :class="{ on: it.on, warn: it.warn }" :style="{ left: 36 + (i % 3) * 151 + 'px', top: 90 + Math.floor(i / 3) * 90 + 'px' }" @click="emit('press', it.cmd)"><AuroraIcon :name="it.icon" :size="30" :stroke="1.8" /><span>{{ it.label }}</span></button>
<WristMedia :w="w" kind="pill" box="left:36px;top:360px;width:440px;height:48px" :size="24" @press="(c) => emit('press', c)" />
<div class="t card" style="left:36px;top:416px;width:440px;height:68px;border-radius:28px">
<div class="t " style="left:24px;top:10px;font-size:14px;color:var(--nw-dim)">Height</div><div class="t m" style="left:24px;top:32px;font-size:24px;font-weight:700">{{ w.height }}</div>
<button class="t pill" style="left:210px;top:16px;width:60px;height:36px" @click="emit('press', 'heightDown')">&minus;</button><button class="t pill" style="left:282px;top:16px;width:60px;height:36px" @click="emit('press', 'heightUp')">+</button><button class="t pill ghost" style="left:354px;top:16px;width:68px;height:36px;font-size:14px" @click="emit('press', 'heightNormal')">Normal</button></div>
</div></template>
<template v-else-if="menuStyle === 'pulse'"><div class="nw-shell nw-pulse-shell" style="border-radius:48px">
<div class="t " style="left:40px;top:30px;font-size:30px;font-weight:600">Neon</div>
<div class="t m" style="right:40px;top:42px;font-size:14px;letter-spacing:1.5px;color:var(--nw-dim)">Y CLOSE</div>
<button v-for="(it, i) in w.items10" :key="it.cmd" class="t lpill" :class="{ on: it.on }" :style="{ left: 36 + (i % 2) * 224 + 'px', top: 92 + Math.floor(i / 2) * 56 + 'px' }" @click="emit('press', it.cmd)"><AuroraIcon :name="it.icon" :size="28" :stroke="1.8" /><span>{{ it.label }}</span><i class="led"></i></button>
<WristMedia :w="w" kind="pill" box="left:36px;top:372px;width:440px;height:46px" :size="24" @press="(c) => emit('press', c)" />
<div class="t card" style="left:36px;top:430px;width:440px;height:54px;border-radius:27px">
<div class="t m" style="left:24px;top:0;line-height:52px;font-size:18px;font-weight:700">{{ w.height }}</div>
<button class="t pill" style="left:150px;top:9px;width:56px;height:34px" @click="emit('press', 'heightDown')">&minus;</button><button class="t pill" style="left:216px;top:9px;width:56px;height:34px" @click="emit('press', 'heightUp')">+</button><button class="t pill ghost" style="left:340px;top:9px;width:84px;height:34px;font-size:14px" @click="emit('press', 'heightNormal')">Normal</button></div>
</div></template>
<template v-else-if="menuStyle === 'islands'"><div class="nw-islands">
<div class="isl" style="left:36px;top:28px;width:440px;height:72px;border-radius:36px"><div class="t " style="left:30px;top:0;line-height:72px;font-size:28px;font-weight:600">Neon</div><div class="t m" style="right:30px;top:0;line-height:72px;font-size:14px;letter-spacing:1.5px;color:var(--nw-dim)">Y CLOSE</div></div>
<button v-for="(it, i) in w.items8i" :key="it.cmd" class="t orb" :class="{ on: it.on }" :style="{ left: 44 + (i % 4) * 113 + 'px', top: 114 + Math.floor(i / 4) * 94 + 'px' }" @click="emit('press', it.cmd)"><AuroraIcon :name="it.icon" :size="30" :stroke="1.8" /><span>{{ it.label }}</span></button>
<button class="t isl glow wide" style="left:36px;top:300px;width:440px;height:60px;border-radius:30px" @click="emit('press', 'requests')"><div class="t " style="left:26px;top:0;line-height:60px;font-size:18px;font-weight:600">Requests HUD</div><span class="sw" :class="{ on: w.hudOn }"><i></i></span></button>
<WristMedia :w="w" kind="island" box="left:36px;top:368px;width:440px;height:56px" :size="24" @press="(c) => emit('press', c)" />
<div class="isl" style="left:36px;top:432px;width:440px;height:64px;border-radius:32px"><div class="t m" style="left:26px;top:0;line-height:64px;font-size:20px;font-weight:700">{{ w.height }}</div>
<button class="t pill" style="left:190px;top:14px;width:60px;height:36px" @click="emit('press', 'heightDown')">&minus;</button><button class="t pill" style="left:262px;top:14px;width:60px;height:36px" @click="emit('press', 'heightUp')">+</button><button class="t pill ghost" style="left:344px;top:14px;width:76px;height:36px;font-size:14px" @click="emit('press', 'heightNormal')">Normal</button></div>
</div></template>
<template v-else-if="menuStyle === 'cyber'"><div class="nw-cyber">
<div class="nw-scan"></div>
<div class="cy" style="left:20px;top:20px;width:472px;height:60px;--c:16px"><div class="cy-in"><div class="t " style="left:22px;top:0;line-height:57px;font-size:22px;font-weight:700"><span style="color:var(--vr-accent)">NEON</span> // MENU</div><div class="t " style="right:22px;top:0;line-height:57px;font-size:13px;letter-spacing:2px;color:var(--nw-dim)">[Y] CLOSE</div></div></div>
<button v-for="(it, i) in w.items8" :key="it.cmd" class="cy cybtn" :class="{ fill: it.on }" :style="{ left: 20 + (i % 2) * 236 + 'px', top: 94 + Math.floor(i / 2) * 68 + 'px' }" style="width:236px;height:62px;--c:16px" @click="emit('press', it.cmd)"><div class="cy-in"><span class="n">0{{ i + 1 }}</span><AuroraIcon class="ci" :name="it.icon" :size="28" :stroke="1.8" /><span class="l">{{ it.label.toUpperCase() }}</span></div></button>
<WristMedia :w="w" kind="cyber" box="left:20px;top:372px;width:472px;height:58px" :size="24" @press="(c) => emit('press', c)" />
<div class="cy" style="left:20px;top:442px;width:472px;height:50px;--c:14px"><div class="cy-in"><div class="t " style="left:22px;top:0;line-height:47px;font-size:15px">HEIGHT {{ w.height }}</div>
<button class="t cyl" style="right:22px;top:0;line-height:47px" @click="emit('press', 'heightDown')">[ - ]</button><button class="t cyl" style="right:92px;top:0;line-height:47px" @click="emit('press', 'heightUp')">[ + ]</button><button class="t cyl" style="right:162px;top:0;line-height:47px" @click="emit('press', 'heightNormal')">[ NORMAL ]</button></div></div>
</div></template>
<template v-else-if="menuStyle === 'strip'"><div class="nw-shell nw-strip-shell" style="border-radius:40px;height:492px">
<div class="t " style="left:34px;top:22px;font-size:26px;font-weight:600">Neon</div><div class="t m" style="right:34px;top:32px;font-size:14px;letter-spacing:1.5px;color:var(--nw-dim)">Y TO CLOSE</div>
<button v-for="(it, i) in w.items7" :key="it.cmd" class="t srow" :class="{ on: it.on }" :style="{ top: 74 + i * 50 + 'px' }" @click="emit('press', it.cmd)"><AuroraIcon :name="it.icon" :size="26" :stroke="1.8" /><span>{{ it.label }}</span><i class="swt" :class="{ on: it.on }"><b></b></i></button>
<WristMedia :w="w" kind="text" box="left:24px;top:428px;width:464px;height:46px" :size="24" @press="(c) => emit('press', c)" />
</div></template>
<template v-else-if="menuStyle === 'readout'"><div class="nw-readout">
<i class="br tl"></i><i class="br tr"></i><i class="br bl"></i><i class="br brr"></i>
<div class="t " style="left:34px;top:34px;font-size:18px"><span style="color:var(--vr-accent)">NEON</span>//MENU</div><div class="t " style="right:34px;top:34px;font-size:16px;color:var(--nw-dim)">[Y] close</div>
<div class="hr" style="top:68px"></div>
<button v-for="(it, i) in w.items10" :key="it.cmd" class="t rrow" :style="{ top: 79 + i * 30 + 'px' }" @click="emit('press', it.cmd)"><span class="n">{{ String(i + 1).padStart(2, '0') }}</span><span class="l">{{ it.label.toLowerCase() }}</span><span class="v" :class="{ on: it.on }">{{ it.on ? 'ON' : it.hasState ? 'off' : '' }}</span></button>
<WristMedia :w="w" kind="text" box="left:34px;top:384px;width:444px;height:42px" :size="22" @press="(c) => emit('press', c)" />
<div class="hr" style="top:436px"></div>
<div class="t " style="left:34px;top:454px;font-size:18px">height {{ w.height }}</div>
<button class="t cyl" style="right:34px;top:454px;font-size:18px" @click="emit('press', 'heightNormal')">[normal]</button><button class="t cyl" style="right:130px;top:454px;font-size:18px" @click="emit('press', 'heightUp')">[+]</button><button class="t cyl" style="right:180px;top:454px;font-size:18px" @click="emit('press', 'heightDown')">[-]</button>
</div></template>
<template v-else-if="menuStyle === 'orbit'"><div class="nw-shell nw-orbit-shell" style="border-radius:50%">
<svg width="512" height="512" viewBox="0 0 512 512" style="position:absolute;left:0;top:0" aria-hidden="true"><circle cx="256" cy="256" r="236" fill="none" stroke="rgba(236,238,242,0.12)" stroke-width="2"/><circle cx="256" cy="256" r="168" fill="none" stroke="rgba(236,238,242,0.08)" stroke-width="1" stroke-dasharray="3 6"/></svg>
<button v-for="(it, i) in w.items8" :key="it.cmd" class="t orb" :class="{ on: it.on }" :style="{ left: 256 + 168 * Math.cos((-90 + 45 * i) * Math.PI / 180) - 46 + 'px', top: 256 + 168 * Math.sin((-90 + 45 * i) * Math.PI / 180) - 46 + 'px', width: '92px', height: '92px' }" @click="emit('press', it.cmd)"><AuroraIcon :name="it.icon" :size="30" :stroke="1.8" /><span>{{ it.label }}</span></button>
<div class="t" style="left:151px;top:151px;width:210px;height:210px;border-radius:50%;border:1px solid rgba(236,238,242,0.14)"><span style="position:absolute;left:0;width:210px;text-align:center;top:20px;font-size:20px;font-weight:600">Neon</span><span class="m" style="position:absolute;left:0;width:210px;text-align:center;top:172px;font-size:13px;color:var(--nw-dim)">{{ w.sttWord }}</span></div>
<WristMedia :w="w" kind="grid" box="left:189px;top:205px;width:134px;height:102px" :size="22" @press="(c) => emit('press', c)" />

</div></template>
    </div>
</template>

<script setup>
    import AuroraIcon from '../../components/AuroraIcon.vue';
    import WristMedia from './WristMedia.vue';
    import WristMine from './WristMine.vue';

    defineProps({
        menuStyle: { type: String, required: true },
        w: { type: Object, required: true }
    });
    const emit = defineEmits(['press']);
</script>
