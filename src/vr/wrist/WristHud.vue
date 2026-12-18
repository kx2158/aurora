<template>
    <!-- the friend request HUD: the overlay host pins this square to the upper left of your view -->
    <div class="nw-hud" aria-hidden="true">
        <template v-if="requests.length">
            <!-- 1: every request as its own card, newest first -->
            <template v-if="layout === 'toast'">
                <div class="t m" style="left: 16px; top: 16px; font-size: 18px; letter-spacing: 2px; color: var(--vr-accent)">
                    {{ requests.length }} FRIEND REQUEST{{ requests.length === 1 ? '' : 'S' }}
                </div>
                <div
                    v-for="(r, i) in shown"
                    :key="r.id"
                    class="t hglass"
                    :style="{ left: '16px', top: 52 + i * 84 + 'px', width: '380px', height: '76px', borderRadius: '38px', opacity: 1 - i * 0.18 }">
                    <div class="av" style="left: 8px; top: 8px; width: 58px; height: 58px; line-height: 55px; font-size: 24px">{{ initial(r) }}</div>
                    <div class="t" style="left: 82px; top: 10px; font-size: 22px; font-weight: 600; max-width: 220px; overflow: hidden; text-overflow: ellipsis">{{ r.name }}</div>
                    <div class="t" style="left: 82px; top: 42px; font-size: 16px; color: var(--nw-dim)">wants to be friends</div>
                    <div class="t m" style="right: 22px; top: 26px; font-size: 16px; color: var(--nw-dim)">{{ r.ago }}</div>
                </div>
            </template>
            <!-- 2: a count with the faces, the newest one slides in under it -->
            <template v-else-if="layout === 'pill'">
                <div class="t hglass" style="left: 16px; top: 16px; width: 290px; height: 68px; border-radius: 34px">
                    <div v-for="(r, i) in shown.slice(0, 3)" :key="r.id" class="av" :style="{ left: 8 + i * 30 + 'px', top: '9px', width: '50px', height: '50px', lineHeight: '47px', fontSize: '20px', zIndex: 5 - i }">{{ initial(r) }}</div>
                    <div class="t" style="left: 118px; top: 0; line-height: 66px; font-size: 22px; font-weight: 600">
                        {{ requests.length }} request{{ requests.length === 1 ? '' : 's' }}
                    </div>
                </div>
                <div class="t hglass" style="left: 16px; top: 96px; width: 396px; height: 62px; border-radius: 31px; overflow: hidden">
                    <div style="position: absolute; left: 0; top: 0; width: 8px; height: 62px; background: var(--vr-accent)"></div>
                    <div class="t" style="left: 28px; top: 0; line-height: 60px; font-size: 20px; max-width: 350px; overflow: hidden; text-overflow: ellipsis">
                        <b>{{ shown[0].name }}</b> wants to be friends
                    </div>
                </div>
            </template>
            <!-- 3: a thin tab on the edge with the count and the faces -->
            <template v-else>
                <div class="t hglass" :style="{ left: '0', top: '40px', width: '88px', height: 24 + 70 + shown.slice(0, 4).length * 76 + 'px', borderRadius: '0 44px 44px 0', borderLeft: 'none' }"></div>
                <div class="t m" style="left: 0; width: 82px; top: 52px; text-align: center; font-size: 32px; font-weight: 700; color: var(--vr-accent)">{{ requests.length }}</div>
                <div v-for="(r, i) in shown.slice(0, 4)" :key="r.id" class="av" :style="{ left: '12px', top: 100 + i * 76 + 'px', width: '62px', height: '62px', lineHeight: '59px', fontSize: '24px', opacity: 1 - i * 0.18 }">{{ initial(r) }}</div>
                <div class="t hglass" style="left: 98px; top: 100px; width: 270px; height: 62px; border-radius: 31px">
                    <div class="t" style="left: 24px; top: 0; line-height: 60px; font-size: 20px; max-width: 230px; overflow: hidden; text-overflow: ellipsis">
                        <b>{{ shown[0].name }}</b> &middot; {{ shown[0].ago }}
                    </div>
                </div>
            </template>
        </template>
    </div>
</template>

<script setup>
    import { computed } from 'vue';

    const props = defineProps({
        layout: { type: String, default: 'pill' },
        requests: { type: Array, default: () => [] }
    });

    const shown = computed(() => props.requests.slice(0, 5));
    const initial = (r) => String(r.name || '?').trim().charAt(0).toUpperCase();
</script>
