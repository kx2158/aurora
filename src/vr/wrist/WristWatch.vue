<template>
    <div class="nw-face">
<template v-if="variant === 'glass' || variant === 'aurora'"><div class="nw-shell nw-glass-shell" :class="{ 'nw-aurora-shell': variant === 'aurora' }" style="border-radius:64px">
<div class="nw-glow g1"></div><div class="nw-glow g2"></div><div class="nw-sheen"></div>
<div class="t m" style="left:40px;top:34px;font-size:14px;letter-spacing:2px;color:var(--nw-dim)">{{ w.dateShort }}</div>
<div class="t m" style="right:40px;top:34px;font-size:14px;letter-spacing:2px;color:var(--nw-dim)">{{ w.place }}</div>
<div class="t " style="left:0;width:512px;text-align:center;top:58px;font-size:112px;font-weight:600;letter-spacing:-4px;line-height:1">{{ w.hm }}</div>
<svg width="440" height="164" viewBox="0 0 440 164" style="position:absolute;left:36px;top:178px" aria-hidden="true">
<defs><linearGradient id="nwgg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:var(--vr-accent)"/><stop offset="1" style="stop-color:var(--nw-fps)"/></linearGradient></defs>
<path d="M100 150 A120 120 0 0 1 340 150" fill="none" stroke="rgba(236,238,242,0.12)" stroke-width="16" stroke-linecap="round"/>
<path d="M100 150 A120 120 0 0 1 340 150" fill="none" stroke="url(#nwgg)" stroke-width="16" stroke-linecap="round" pathLength="100" :stroke-dasharray="w.fpsPct + ' 100'"/>
<path d="M100 150 A120 120 0 0 1 340 150" fill="none" stroke="url(#nwgg)" stroke-width="30" stroke-linecap="round" pathLength="100" :stroke-dasharray="w.fpsPct + ' 100'" opacity="0.18"/>
</svg>
<div class="t m" style="left:36px;width:440px;text-align:center;top:232px;font-size:64px;font-weight:700;line-height:1"><WristFps :value="w.fps" :low="w.fpsLow" /></div>
<div class="t m" style="left:36px;width:440px;text-align:center;top:300px;font-size:14px;letter-spacing:2px;color:var(--nw-dim)">FPS &middot; {{ w.ms }} MS &middot; {{ w.hz }} HZ</div>
<div class="t chip" style="left:36px;top:360px;width:136px;height:52px;line-height:52px">{{ w.here }} here</div>
<div class="t chip" style="left:188px;top:360px;width:136px;height:52px;line-height:52px"><span class="nw-dot" :class="{ live: w.micLive }">&#9679;</span>&nbsp; {{ w.micWord }}</div>
<div class="t chip acc" style="left:340px;top:360px;width:136px;height:52px;line-height:52px">{{ w.stat3.chip }}</div>
<div class="t bar" style="left:36px;top:428px;width:440px;height:56px;border-radius:28px"><span class="t" style="left:22px;top:0;line-height:54px;font-size:16px;font-weight:600;overflow:hidden;max-width:380px;text-overflow:ellipsis">{{ w.song }}</span></div>
</div></template>
<template v-else-if="variant === 'slab' || variant === 'prism'"><div class="nw-shell nw-slab-shell" :class="{ 'nw-prism-shell': variant === 'prism' }" style="border-radius:64px">
<div class="t " style="left:40px;top:34px;font-size:112px;font-weight:600;letter-spacing:-4px;line-height:1">{{ w.hm }}<span style="font-size:36px;letter-spacing:0;color:var(--nw-dim);margin-left:8px">{{ w.sec2 }}</span></div>
<div class="t " style="left:44px;top:156px;font-size:20px;color:var(--nw-dim)">{{ w.dayLong }}</div>
<div class="t card" style="left:36px;top:196px;width:440px;height:112px;border-radius:26px">
<div class="t m" style="left:24px;top:14px;font-size:76px;font-weight:700;line-height:1;color:var(--nw-fps)">{{ w.fps }}</div>
<div class="t m" style="left:28px;top:90px;font-size:14px;letter-spacing:2px;color:var(--nw-dim)">FPS &middot; {{ w.hz }} Hz</div>
<svg width="200" height="56" viewBox="0 0 200 56" style="position:absolute;left:190px;top:22px" aria-hidden="true"><rect v-for="(b, i) in w.bars" :key="i" :x="i * 6.4" :y="56 - Math.max(3, b * 56)" width="3.4" :height="Math.max(3, b * 56)" rx="1.5" style="fill:var(--vr-accent)" :opacity="0.45 + 0.55 * (i / 31)"/></svg>
<div class="t m" style="left:190px;top:86px;font-size:14px;color:var(--nw-dim)">{{ w.frameMs }} ms frame</div>
</div>
<div class="t chip" style="left:36px;top:324px;width:136px;height:56px;line-height:56px">{{ w.here }} here</div>
<div class="t chip" style="left:188px;top:324px;width:136px;height:56px;line-height:56px"><span class="nw-dot" :class="{ live: w.micLive }">&#9679;</span>&nbsp; {{ w.micWord }}</div>
<div class="t chip acc" style="left:340px;top:324px;width:136px;height:56px;line-height:56px">{{ w.stat3.chip }}</div>
<div class="t card" style="left:36px;top:396px;width:440px;height:80px;border-radius:26px">
<div class="t " style="left:24px;top:14px;font-size:18px;font-weight:600;max-width:390px;overflow:hidden;text-overflow:ellipsis">{{ w.song }}</div>
<div style="position:absolute;left:24px;right:24px;top:54px;height:6px;border-radius:3px;background:rgba(236,238,242,0.12)"><div class="nw-eq-fill" :style="{ width: w.playing ? '100%' : '0%' }" style="height:6px;border-radius:3px;background:var(--vr-accent);transition:width 1s"></div></div>
</div></div></template>
<template v-else-if="variant === 'pulse'"><div class="nw-shell nw-pulse-shell" style="border-radius:48px">
<svg width="512" height="150" viewBox="0 0 512 150" style="position:absolute;left:0;top:190px" aria-hidden="true">
<defs><linearGradient id="nwpf" gradientUnits="userSpaceOnUse" x1="0" y1="14" x2="0" y2="150"><stop offset="0" style="stop-color:var(--aur2,var(--vr-accent));stop-opacity:0.34"/><stop offset="1" style="stop-color:var(--aur2,var(--vr-accent));stop-opacity:0"/></linearGradient><linearGradient id="nwpl" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="512" y2="0"><stop offset="0" style="stop-color:var(--aur1,var(--vr-accent))"/><stop offset="0.35" style="stop-color:var(--aur2,var(--vr-accent))"/><stop offset="0.68" style="stop-color:var(--aur3,var(--vr-accent))"/><stop offset="1" style="stop-color:var(--aur4,var(--vr-accent))"/></linearGradient></defs>
<line x1="0" x2="512" y1="30" y2="30" stroke="var(--nw-fps)" stroke-width="1" stroke-dasharray="4 4" opacity="0.5"/>
<polygon :points="'0,150 ' + w.line(512, 14, 120) + ' 512,150'" fill="url(#nwpf)"/>
<polyline :points="w.line(512, 14, 120)" fill="none" stroke="url(#nwpl)" stroke-width="12" stroke-linejoin="round" stroke-linecap="round" opacity="0.22"/>
<polyline :points="w.line(512, 14, 120)" fill="none" stroke="url(#nwpl)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
</svg>
<div class="t " style="left:36px;top:26px;font-size:112px;font-weight:600;letter-spacing:-4px;line-height:1">{{ w.hm }}</div>
<div class="t m" style="left:40px;top:150px;font-size:14px;letter-spacing:2px;color:var(--nw-dim)">{{ w.dateShort }} &middot; {{ w.hm }}{{ w.sec }}</div>
<div class="t m" style="right:36px;top:38px;font-size:68px;font-weight:700;line-height:1;text-align:right"><WristFps :value="w.fps" :low="w.fpsLow" /></div>
<div class="t m" style="right:38px;top:112px;font-size:13px;letter-spacing:2px;color:var(--nw-dim)">FPS / {{ w.hz }}</div>
<div class="t m" style="right:36px;top:200px;font-size:13px;color:var(--nw-fps)">TARGET {{ w.hz }}</div>
<div class="t m" style="left:36px;top:314px;font-size:13px;color:var(--nw-dim)">FRAME {{ w.frameMs }} MS</div>
<div style="position:absolute;left:170px;top:352px;width:1px;height:70px;background:rgba(236,238,242,0.12)"></div><div style="position:absolute;left:340px;top:352px;width:1px;height:70px;background:rgba(236,238,242,0.12)"></div>
<div class="t m" style="left:36px;top:358px;font-size:13px;letter-spacing:2px;color:var(--nw-dim)">HERE</div><div class="t " style="left:36px;top:382px;font-size:34px;font-weight:600">{{ w.here }}</div>
<div class="t m" style="left:196px;top:358px;font-size:13px;letter-spacing:2px;color:var(--nw-dim)">MIC</div><div class="t " style="left:196px;top:382px;width:136px;font-weight:600;white-space:nowrap;line-height:40px" :style="{ color: w.micTone, fontSize: Math.min(34, Math.floor(136 / (Math.max(5, w.micWord.length) * 0.58))) + 'px' }">{{ w.micWord }}</div>
<div class="t m" style="left:366px;top:358px;font-size:13px;letter-spacing:2px;color:var(--nw-dim)">{{ w.stat3.label }}</div><div class="t " style="left:366px;top:382px;width:112px;white-space:nowrap;font-size:34px;font-weight:600;line-height:40px" :style="{ color: w.stat3.tone || 'var(--vr-accent)' }">{{ w.stat3.value }}</div>
<template v-if="w.trk && w.trk.tiles.length">
<div v-for="(k, i) in w.trk.tiles" :key="'tb' + i" style="position:absolute;height:3px;border-radius:2px;background:rgba(236,238,242,0.12)" :style="{ left: 36 + k.x + 'px', top: 436 + k.y + k.h - 3 + 'px', width: k.w + 'px' }"><div style="height:3px;border-radius:2px" :style="{ width: k.pct + '%', background: k.tone }"></div></div>
<div v-for="(k, i) in w.trk.tiles" :key="'tt' + i" class="t " :style="{ left: 36 + k.x + 'px', top: 436 + k.y + 'px', width: k.w + 'px', height: k.h - 8 + 'px' }">
<div class="t m" :style="{ left: 0, top: 0, width: k.w + 'px', fontSize: k.nf + 'px', color: 'var(--nw-dim)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'center' }">{{ k.name }}</div>
<div class="t " :style="{ left: 0, top: k.nf + 6 + 'px', width: k.w + 'px', textAlign: 'center', fontSize: k.pf + 'px', fontWeight: 700, lineHeight: 1, color: k.tone, whiteSpace: 'nowrap' }">{{ k.pct }}<span v-if="k.charging" style="font-size:0.5em">+</span></div></div>
<div v-if="w.trk.more" class="t m" style="right:36px;top:420px;font-size:12px;color:var(--nw-dim)">+{{ w.trk.more }} more</div>
</template>
<template v-else>
<div class="t " style="left:36px;top:446px;font-size:16px;color:var(--nw-dim);max-width:440px;overflow:hidden;text-overflow:ellipsis">&#9835;&nbsp; {{ w.song }}</div>
<div style="position:absolute;left:36px;right:36px;top:482px;height:4px;border-radius:2px;background:rgba(236,238,242,0.10)"><div style="width:38%;height:4px;border-radius:2px;background:var(--vr-accent);box-shadow:0 0 12px var(--vr-accent)"></div></div>
</template>
</div></template>
<template v-else-if="variant === 'islands'"><div class="nw-islands">
<div class="isl" style="left:36px;top:28px;width:440px;height:176px;border-radius:88px">
<div class="t " style="left:0;width:440px;text-align:center;top:16px;font-size:100px;font-weight:600;letter-spacing:-3px;line-height:1">{{ w.hm }}</div>
<div class="t m" style="left:0;width:440px;text-align:center;top:132px;font-size:14px;letter-spacing:3px;color:var(--nw-dim)">{{ w.dateShort }} &middot; {{ w.place }}</div></div>
<div class="isl" style="left:36px;top:220px;width:200px;height:200px;border-radius:100px">
<svg width="200" height="200" viewBox="0 0 200 200" style="position:absolute;left:0;top:0" aria-hidden="true"><circle cx="100" cy="100" r="86" fill="none" stroke="rgba(236,238,242,0.10)" stroke-width="12"/><circle cx="100" cy="100" r="86" fill="none" stroke="var(--nw-fps)" stroke-width="12" stroke-linecap="round" pathLength="100" :stroke-dasharray="w.fpsPct + ' 100'" transform="rotate(-90 100 100)"/></svg>
<div class="t m" style="left:0;width:200px;text-align:center;top:62px;font-size:62px;font-weight:700;line-height:1">{{ w.fps }}</div>
<div class="t m" style="left:0;width:200px;text-align:center;top:128px;font-size:13px;letter-spacing:2px;color:var(--nw-dim)">FPS</div></div>
<div class="isl" style="left:252px;top:220px;width:224px;height:94px;border-radius:47px">
<div class="t " style="left:0;width:224px;text-align:center;top:16px;font-size:40px;font-weight:600;line-height:1">{{ w.here }}</div>
<div class="t m" style="left:0;width:224px;text-align:center;top:62px;font-size:13px;letter-spacing:2px;color:var(--nw-dim)">HERE</div></div>
<div class="isl glow" style="left:252px;top:326px;width:224px;height:94px;border-radius:47px">
<div class="t " style="left:0;width:224px;text-align:center;top:16px;font-size:40px;font-weight:600;line-height:1;color:var(--vr-accent)">{{ w.stat3.value }}</div>
<div class="t m" style="left:0;width:224px;text-align:center;top:62px;font-size:13px;letter-spacing:2px;color:var(--nw-dim)">{{ w.stat3.long }}</div></div>
<div class="isl" style="left:36px;top:436px;width:440px;height:60px;border-radius:30px">
<div class="t " style="left:26px;top:0;line-height:60px;font-size:16px;font-weight:600;max-width:400px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><span class="nw-dot" :class="{ live: w.micLive }">&#9679;</span>&nbsp; {{ w.micWord }} &nbsp;&middot;&nbsp; {{ w.song }}</div></div>
</div></template>
<template v-else-if="variant === 'cyber'"><div class="nw-cyber">
<div class="nw-scan"></div>
<div class="cy " style="left:20px;top:20px;width:472px;height:92px;--c:22px"><div class="cy-in"><div class="t " style="left:24px;top:8px;font-size:78px;font-weight:700;letter-spacing:-2px;line-height:1.1">{{ w.hm }}</div><div class="t " style="left:300px;top:20px;font-size:14px;letter-spacing:2px;color:var(--nw-dim)">{{ w.dateShort }}</div><div class="t " style="left:300px;top:46px;font-size:22px;color:var(--vr-accent)">{{ w.sec }}</div></div></div>
<div class="cy ok" style="left:20px;top:128px;width:472px;height:150px;--c:22px"><div class="cy-in"><div class="t " style="left:24px;top:14px;font-size:13px;letter-spacing:3px;color:var(--nw-dim)">FRAMERATE</div><div class="t " style="left:24px;top:34px;font-size:84px;font-weight:700;line-height:1;color:var(--nw-fps)">{{ w.fps }}</div><div class="t " style="left:176px;top:58px;font-size:15px;color:var(--nw-dim)">/ {{ w.hz }} HZ</div><div class="t " style="left:176px;top:84px;font-size:15px;color:var(--nw-dim)">{{ w.frameMs }} MS</div><div style="position:absolute;left:24px;top:116px;width:420px;height:26px"><div v-for="i in 22" :key="i" class="seg" :class="{ on: i <= w.segs }" :style="{ left: (i - 1) * 19 + 'px' }"></div></div></div></div>
<div class="cy " style="left:20px;top:294px;width:150px;height:84px;--c:16px"><div class="cy-in"><div class="t " style="left:18px;top:12px;font-size:12px;letter-spacing:3px;color:var(--nw-dim)">HERE</div><div class="t " style="left:18px;top:30px;font-size:40px;font-weight:700;line-height:1">{{ w.here }}</div></div></div>
<div class="cy " style="left:181px;top:294px;width:150px;height:84px;--c:16px"><div class="cy-in"><div class="t " style="left:18px;top:12px;font-size:12px;letter-spacing:3px;color:var(--nw-dim)">MIC</div><div class="t " style="left:18px;top:34px;font-size:28px;font-weight:700;text-transform:uppercase" :style="{ color: w.micTone }">{{ w.micWord }}</div></div></div>
<div class="cy fill" style="left:342px;top:294px;width:150px;height:84px;--c:16px"><div class="cy-in"><div class="t " style="left:18px;top:12px;font-size:12px;letter-spacing:3px;color:#0c0d10">{{ w.stat3.label }}</div><div class="t " style="left:18px;top:30px;font-size:40px;font-weight:700;line-height:1;color:#0c0d10;white-space:nowrap">{{ w.stat3.value }}</div></div></div>
<div class="cy " style="left:20px;top:394px;width:472px;height:98px;--c:18px"><div class="cy-in"><div class="t " style="left:24px;top:14px;font-size:12px;letter-spacing:3px;color:var(--nw-dim)">NOW PLAYING</div><div class="t " style="left:24px;top:36px;font-size:18px;max-width:420px;overflow:hidden;text-overflow:ellipsis">{{ w.song }}</div><div style="position:absolute;left:24px;right:24px;top:72px;height:4px;background:rgba(236,238,242,0.14)"><div style="width:38%;height:4px;background:var(--vr-accent);box-shadow:0 0 10px var(--vr-accent)"></div></div></div></div>
</div></template>
<template v-else-if="variant === 'strip'"><div class="nw-shell nw-strip-shell" style="border-radius:40px;height:262px">
<div class="t " style="left:30px;top:22px;font-size:84px;font-weight:600;letter-spacing:-3px;line-height:1">{{ w.hm }}</div>
<div class="t m" style="left:318px;top:28px;font-size:52px;font-weight:700;line-height:1;color:var(--nw-fps)">{{ w.fps }}</div>
<div class="t m" style="left:322px;top:86px;font-size:14px;letter-spacing:2px;color:var(--nw-dim)">FPS</div>
<div class="t " style="left:410px;top:30px;font-size:20px;font-weight:600">{{ w.here }}</div><div class="t " style="left:410px;top:58px;font-size:14px;color:var(--nw-dim)">here</div>
<div class="t " style="left:30px;top:122px;font-size:16px;color:var(--nw-dim);max-width:450px;overflow:hidden;text-overflow:ellipsis">{{ w.song }}</div>
<div v-for="(it, i) in w.quick" :key="it.cmd" class="t round" :class="{ on: it.on }" :style="{ left: 28 + i * 92 + 'px' }" style="top:164px;width:72px;height:72px"><AuroraIcon :name="it.icon" :size="30" :stroke="1.8" /></div>
</div></template>
<template v-else-if="variant === 'readout'"><div class="nw-readout">
<i class="br tl"></i><i class="br tr"></i><i class="br bl"></i><i class="br brr"></i>
<div class="t " style="left:34px;top:34px;font-size:18px"><span style="color:var(--vr-accent)">NEON</span>//WRIST</div><div class="t " style="right:34px;top:34px;font-size:18px">{{ w.hm }}{{ w.sec }}</div>
<div class="hr" style="top:68px"></div>
<div class="t " style="left:34px;top:86px;font-size:76px;font-weight:700;line-height:1;color:var(--nw-fps)">{{ w.fps }}</div>
<div class="t " style="left:176px;top:100px;font-size:16px;color:var(--nw-dim)">FPS of {{ w.hz }}</div><div class="t " style="left:176px;top:126px;font-size:16px;color:var(--nw-dim)">frame {{ w.frameMs }} ms</div>
<svg width="444" height="64" viewBox="0 0 444 64" style="position:absolute;left:34px;top:184px" aria-hidden="true"><rect v-for="(b, i) in w.bars" :key="i" :x="i * 13.9" :y="64 - Math.max(3, b * 64)" width="10" :height="Math.max(3, b * 64)" rx="1.5" style="fill:var(--vr-accent)" :opacity="0.45 + 0.55 * (i / 31)"/></svg>
<div class="t " style="left:34px;top:268px;font-size:18px">HERE <b>{{ w.here }}</b></div><div class="t " style="right:34px;top:268px;font-size:18px">MIC <span :style="{ color: w.micTone }">{{ w.micWord }}</span></div>
<div class="t " style="left:34px;top:300px;font-size:18px">{{ w.stat3.long }} <b style="color:var(--vr-accent)">{{ w.stat3.value }}</b></div><div class="t " style="right:34px;top:300px;font-size:18px">AFK {{ w.afk ? 'on' : 'off' }}</div>
<div class="t " style="left:34px;top:332px;font-size:16px;color:var(--nw-dim);max-width:444px;overflow:hidden;text-overflow:ellipsis">NOW  {{ w.song }}</div>
<div class="hr" style="top:370px"></div>
<div v-for="(f, i) in w.feed" :key="i" class="t" :style="{ top: 386 + i * 28 + 'px' }" style="left:34px;font-size:16px;color:var(--nw-dim);max-width:444px;overflow:hidden;text-overflow:ellipsis">{{ f }}</div>
</div></template>
<template v-else-if="variant === 'orbit'"><div class="nw-shell nw-orbit-shell" style="border-radius:50%">
<svg width="512" height="512" viewBox="0 0 512 512" style="position:absolute;left:0;top:0" aria-hidden="true">
<circle cx="256" cy="256" r="232" fill="none" stroke="rgba(236,238,242,0.10)" stroke-width="12" stroke-linecap="round" pathLength="360" stroke-dasharray="270 360" transform="rotate(135 256 256)"/>
<circle cx="256" cy="256" r="232" fill="none" style="stroke:var(--nw-fps)" stroke-width="12" stroke-linecap="round" pathLength="360" :stroke-dasharray="w.fpsPct * 2.7 + ' 360'" transform="rotate(135 256 256)"/>
<circle cx="256" cy="256" r="208" fill="none" stroke="rgba(236,238,242,0.30)" stroke-width="8" pathLength="360" stroke-dasharray="0.9 5.1" transform="rotate(135 256 256)"/>
</svg>
<div class="t " style="left:0;width:512px;text-align:center;top:112px;font-size:16px;font-weight:600;color:var(--vr-accent)">{{ w.stat3.chip }}</div>
<div class="t " style="left:0;width:512px;text-align:center;top:148px;font-size:104px;font-weight:600;letter-spacing:-4px;line-height:1">{{ w.hm }}</div>
<div class="t m" style="left:0;width:512px;text-align:center;top:268px;font-size:16px;letter-spacing:3px;color:var(--nw-dim)">{{ w.dateShort }}</div>
<div class="t chip" style="left:96px;top:310px;width:150px;height:36px;line-height:36px;font-size:14px"><span class="nw-dot" :class="{ live: w.micLive }">&#9679;</span>&nbsp; {{ w.micWord }}</div>
<div class="t chip" style="left:266px;top:310px;width:150px;height:36px;line-height:36px;font-size:14px">{{ w.here }} here</div>
<div class="t " style="left:116px;top:362px;width:280px;font-size:14px;text-align:center;color:var(--nw-dim);overflow:hidden;text-overflow:ellipsis">{{ w.song }}</div>
<div class="t m" style="left:0;width:512px;text-align:center;top:432px;font-size:44px;font-weight:700;line-height:1;color:var(--nw-fps)">{{ w.fps }}<span style="font-size:14px;font-weight:500;color:var(--nw-dim);margin-left:12px;letter-spacing:2px">FPS</span></div>
</div></template>
<template v-else-if="variant === 'pet'"><div class="nw-cute nw-bob" style="position:absolute;left:0;top:0;width:512px;height:512px"><div style="position:absolute;left:66px;top:30px;width:380px;height:452px;border-radius:190px 190px 170px 170px/220px 220px 150px 150px;background:linear-gradient(150deg,rgba(255,255,255,0.34),rgba(255,255,255,0.07) 45%,rgba(255,255,255,0.16));border:1px solid rgba(255,255,255,0.45);box-shadow:inset 0 3px 2px rgba(255,255,255,0.75),inset 0 -5px 8px rgba(255,255,255,0.22),inset 0 0 44px rgba(255,255,255,0.10),0 22px 40px rgba(0,0,0,0.38);background:linear-gradient(150deg,rgba(255,170,220,0.5),rgba(255,255,255,0.08) 50%,rgba(124,196,255,0.4));"></div>
<div style="position:absolute;left:116px;top:100px;width:280px;height:230px;border-radius:34px;background:linear-gradient(180deg,#c9d8a4,#a9bf80);box-shadow:inset 0 6px 14px rgba(0,0,0,0.35),0 2px 0 rgba(255,255,255,0.5)"></div>
<svg class="nw-pet-face" width="112" height="104" viewBox="0 0 112 112" style="position:absolute;left:200px;top:196px"><rect x="42" y="14" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="56" y="14" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="28" y="28" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="42" y="28" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="56" y="28" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="70" y="28" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="14" y="42" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="28" y="42" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="42" y="42" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="56" y="42" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="70" y="42" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="84" y="42" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="14" y="56" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="42" y="56" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="56" y="56" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="84" y="56" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="14" y="70" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="28" y="70" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="42" y="70" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="56" y="70" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="70" y="70" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="84" y="70" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="28" y="84" width="13" height="13" rx="2" fill="#2f3a2a"/><rect x="70" y="84" width="13" height="13" rx="2" fill="#2f3a2a"/></svg>
<div style="position:absolute;left:150px;top:372px;width:46px;height:46px;border-radius:50%;background:linear-gradient(150deg,rgba(255,255,255,0.34),rgba(255,255,255,0.07) 45%,rgba(255,255,255,0.16));border:1px solid rgba(255,255,255,0.45);box-shadow:inset 0 3px 2px rgba(255,255,255,0.75),inset 0 -5px 8px rgba(255,255,255,0.22),inset 0 0 44px rgba(255,255,255,0.10),0 22px 40px rgba(0,0,0,0.38);"></div>
<div style="position:absolute;left:233px;top:384px;width:46px;height:46px;border-radius:50%;background:linear-gradient(150deg,rgba(255,255,255,0.34),rgba(255,255,255,0.07) 45%,rgba(255,255,255,0.16));border:1px solid rgba(255,255,255,0.45);box-shadow:inset 0 3px 2px rgba(255,255,255,0.75),inset 0 -5px 8px rgba(255,255,255,0.22),inset 0 0 44px rgba(255,255,255,0.10),0 22px 40px rgba(0,0,0,0.38);"></div>
<div style="position:absolute;left:316px;top:372px;width:46px;height:46px;border-radius:50%;background:linear-gradient(150deg,rgba(255,255,255,0.34),rgba(255,255,255,0.07) 45%,rgba(255,255,255,0.16));border:1px solid rgba(255,255,255,0.45);box-shadow:inset 0 3px 2px rgba(255,255,255,0.75),inset 0 -5px 8px rgba(255,255,255,0.22),inset 0 0 44px rgba(255,255,255,0.10),0 22px 40px rgba(0,0,0,0.38);"></div><div class="t" style="position:absolute;left:116px;top:118px;width:280px;text-align:center;font-family:'Nunito','Quicksand','Varela Round',var(--font-western),'Inter Variable',sans-serif;font-size:70px;font-weight:800;line-height:1;color:#2f3a2a;white-space:nowrap;">{{ w.hm }}</div><div class="t" style="position:absolute;left:116px;top:198px;width:280px;text-align:center;font-family:'Nunito','Quicksand','Varela Round',var(--font-western),'Inter Variable',sans-serif;font-size:22px;font-weight:800;line-height:1;color:#2f3a2a;white-space:nowrap;">&#9829; &#9829; &#9825;</div><div class="t" style="position:absolute;left:116px;top:304px;width:280px;text-align:center;font-family:'Nunito','Quicksand','Varela Round',var(--font-western),'Inter Variable',sans-serif;font-size:20px;font-weight:800;line-height:1;color:#3d4a35;white-space:nowrap;">{{ w.fps }} fps</div></div></template>
<template v-else-if="variant === 'cloud'"><div class="nw-cute nw-float" style="position:absolute;left:0;top:0;width:512px;height:512px"><svg width="512" height="512" viewBox="0 0 512 512" style="position:absolute;left:0;top:0">
<defs><linearGradient id="nwcg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.75"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.16"/><stop offset="1" stop-color="#bfe3ff" stop-opacity="0.45"/></linearGradient></defs>
<circle cx="372" cy="150" r="58" fill="#ffd98a"/><circle cx="372" cy="150" r="58" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="3"/>
<path d="M122 360 C60 360 44 292 92 270 C86 214 150 186 190 214 C208 156 300 150 330 206 C384 190 440 232 420 290 C470 300 470 360 410 360Z" fill="rgba(0,0,0,0.25)" transform="translate(0 16)" filter="blur(10px)"/>
<path d="M122 360 C60 360 44 292 92 270 C86 214 150 186 190 214 C208 156 300 150 330 206 C384 190 440 232 420 290 C470 300 470 360 410 360Z" fill="url(#nwcg)" stroke="#fff" stroke-opacity="0.8" stroke-width="3"/>
<path d="M122 360 C60 360 44 292 92 270 C86 214 150 186 190 214 C208 156 300 150 330 206 C384 190 440 232 420 290 C470 300 470 360 410 360Z" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="2" transform="translate(0 -4)"/>
<circle cx="150" cy="394" r="9" fill="#9ad6ff" opacity="0.8"/><circle cx="188" cy="420" r="6" fill="#9ad6ff" opacity="0.7"/><circle cx="130" cy="430" r="5" fill="#9ad6ff" opacity="0.6"/>
</svg><div class="t" style="position:absolute;left:0px;top:218px;width:512px;text-align:center;font-family:'Nunito','Quicksand','Varela Round',var(--font-western),'Inter Variable',sans-serif;font-size:96px;font-weight:800;line-height:1;color:#fff;white-space:nowrap;text-shadow:0 6px 16px rgba(60,100,160,0.45)">{{ w.hm }}</div><div class="t" style="position:absolute;left:0px;top:322px;width:512px;text-align:center;font-family:'Nunito','Quicksand','Varela Round',var(--font-western),'Inter Variable',sans-serif;font-size:22px;font-weight:800;line-height:1;color:rgba(255,255,255,0.92);white-space:nowrap;text-shadow:0 2px 6px rgba(60,100,160,0.4)">{{ w.dateShort.toLowerCase() }} &nbsp;&middot;&nbsp; {{ w.fps }} fps</div></div></template>
<template v-else-if="variant === 'charm'"><div class="nw-cute nw-sway" style="position:absolute;left:0;top:0;width:512px;height:512px"><svg width="512" height="512" viewBox="0 0 512 512" style="position:absolute;left:0;top:0" aria-hidden="true">
<circle cx="256" cy="226" r="196" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/>
<path d="M256 30 L256 60" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
<path d="M256 396 L160 440 M256 396 L352 440" stroke="rgba(255,255,255,0.6)" stroke-width="3"/>
</svg>
<div style="position:absolute;left:96px;top:66px;width:320px;height:320px;border-radius:50%;background:linear-gradient(150deg,rgba(255,255,255,0.34),rgba(255,255,255,0.07) 45%,rgba(255,255,255,0.16));border:1px solid rgba(255,255,255,0.45);box-shadow:inset 0 3px 2px rgba(255,255,255,0.75),inset 0 -5px 8px rgba(255,255,255,0.22),inset 0 0 44px rgba(255,255,255,0.10),0 22px 40px rgba(0,0,0,0.38);background:radial-gradient(circle at 30% 24%,rgba(255,255,255,0.7),rgba(255,255,255,0.1) 40%,rgba(255,190,120,0.28));"></div>
<div style="position:absolute;left:110px;top:80px;width:292px;height:292px;border-radius:50%;border:2px solid rgba(255,255,255,0.45)"></div>
<div style="position:absolute;left:104px;top:410px;width:112px;height:76px;border-radius:38px;background:linear-gradient(150deg,rgba(255,255,255,0.34),rgba(255,255,255,0.07) 45%,rgba(255,255,255,0.16));border:1px solid rgba(255,255,255,0.45);box-shadow:inset 0 3px 2px rgba(255,255,255,0.75),inset 0 -5px 8px rgba(255,255,255,0.22),inset 0 0 44px rgba(255,255,255,0.10),0 22px 40px rgba(0,0,0,0.38);"></div>
<div style="position:absolute;left:296px;top:410px;width:112px;height:76px;border-radius:38px;background:linear-gradient(150deg,rgba(255,255,255,0.34),rgba(255,255,255,0.07) 45%,rgba(255,255,255,0.16));border:1px solid rgba(255,255,255,0.45);box-shadow:inset 0 3px 2px rgba(255,255,255,0.75),inset 0 -5px 8px rgba(255,255,255,0.22),inset 0 0 44px rgba(255,255,255,0.10),0 22px 40px rgba(0,0,0,0.38);"></div>
<svg width="512" height="512" style="position:absolute;left:0;top:0"><path d="M256 70 l12 26 28 3 -21 19 6 28 -25 -14 -25 14 6 -28 -21 -19 28 -3z" transform="translate(0 -44) scale(1)" fill="#ffe29a" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg><div class="t" style="position:absolute;left:96px;top:168px;width:320px;text-align:center;font-family:'Nunito','Quicksand','Varela Round',var(--font-western),'Inter Variable',sans-serif;font-size:78px;font-weight:800;line-height:1;color:#fff;white-space:nowrap;text-shadow:0 4px 12px rgba(0,0,0,0.3)">{{ w.hm }}</div><div class="t" style="position:absolute;left:96px;top:258px;width:320px;text-align:center;font-family:'Nunito','Quicksand','Varela Round',var(--font-western),'Inter Variable',sans-serif;font-size:22px;font-weight:800;line-height:1;color:rgba(255,255,255,0.85);white-space:nowrap;">{{ w.dayLong.toLowerCase() }}</div><div class="t" style="position:absolute;left:104px;top:428px;width:112px;text-align:center;font-family:'Nunito','Quicksand','Varela Round',var(--font-western),'Inter Variable',sans-serif;font-size:34px;font-weight:900;line-height:1;color:#fff;white-space:nowrap;">{{ w.fps }}</div><div class="t" style="position:absolute;left:296px;top:428px;width:112px;text-align:center;font-family:'Nunito','Quicksand','Varela Round',var(--font-western),'Inter Variable',sans-serif;font-size:34px;font-weight:900;line-height:1;color:#fff;white-space:nowrap;">&#9829; {{ w.stat3.value }}</div></div></template>
    </div>
</template>

<script setup>
    import AuroraIcon from '../../components/AuroraIcon.vue';
    import WristFps from './WristFps.vue';

    defineProps({
        variant: { type: String, required: true },
        w: { type: Object, required: true }
    });
</script>
