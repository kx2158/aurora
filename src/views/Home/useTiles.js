/**
 * Drag a tile and the others make room; pull its corner and it changes size. No edit mode: a press that moves less than
 * a few pixels is still a click. The layout itself lives outside, this only says "put this one there" and "make it that big".
 */
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

const START = 6; // pixels before a press becomes a drag
export const ROW = 88;
export const GAP = 12;
export const colsFor = (width) => (width < 560 ? 2 : width < 860 ? 4 : 6);

export function useTiles({ grid, move, resize, sizeOf }) {
    const cols = ref(6);
    const held = ref('');
    let d = null;
    let quietUntil = 0;
    let watcher = null;

    const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tiles = () => [...(grid.value?.querySelectorAll('[data-tile]') || [])];

    function point(e) {
        const r = grid.value.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
    }
    /** Runs a change of the layout and lets every tile glide from its old place to the new one. */
    async function shift(change) {
        const was = new Map(tiles().map((el) => [el, [el.offsetLeft, el.offsetTop]]));
        change();
        await nextTick();
        for (const el of tiles()) {
            const w = was.get(el);
            if (!w || calm() || el === d?.el) continue;
            const dx = w[0] - el.offsetLeft;
            const dy = w[1] - el.offsetTop;
            if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
        }
        follow();
    }
    function follow() {
        if (d?.live && !d.sizing) d.el.style.transform = `translate(${d.px - d.gx - d.el.offsetLeft}px, ${d.py - d.gy - d.el.offsetTop}px)`;
    }

    function down(e, id) {
        if (e.button || !grid.value) return;
        const t = e.target;
        // text fields keep their own mouse, and so do scroll bars (they sit past the client width)
        if (t.closest('input, textarea') || (t.clientWidth && e.offsetX > t.clientWidth && t.scrollHeight > t.clientHeight)) return;
        const el = e.currentTarget;
        const [x, y] = point(e);
        const [w, h] = sizeOf(id);
        d = { id, el, x, y, px: x, py: y, gx: x - el.offsetLeft, gy: y - el.offsetTop, w, h, sizing: !!t.closest('[data-corner]'), live: false, over: null, pointer: e.pointerId };
        window.addEventListener('pointermove', moved);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    }
    function moved(e) {
        if (!d) return;
        if (!e.buttons) return up(); // let go outside the window
        [d.px, d.py] = point(e);
        if (!d.live) {
            if (Math.hypot(d.px - d.x, d.py - d.y) < START) return;
            d.live = true;
            held.value = d.id;
            try {
                d.el.setPointerCapture(d.pointer);
            } catch {
                // the pointer is already gone
            }
        }
        if (d.sizing) {
            const w = d.w + Math.round((d.px - d.x) / ((grid.value.offsetWidth + GAP) / cols.value));
            const h = d.h + Math.round((d.py - d.y) / (ROW + GAP));
            const [nw, nh] = sizeOf(d.id);
            if (w !== nw || h !== nh) shift(() => resize(d.id, Math.min(w, cols.value), h));
            return;
        }
        edgeScroll(e);
        follow();
        const hit = tiles().find((el) => d.px >= el.offsetLeft && d.px <= el.offsetLeft + el.offsetWidth && d.py >= el.offsetTop && d.py <= el.offsetTop + el.offsetHeight);
        const over = hit && hit !== d.el ? hit.dataset.tile : null;
        // only when the pointer enters another tile, or two tiles of different sizes would swap back and forth
        if (over === d.over) return;
        d.over = over;
        if (over) shift(() => move(d.id, over));
    }
    function edgeScroll(e) {
        let box = grid.value.parentElement;
        while (box && box.scrollHeight <= box.clientHeight + 1) box = box.parentElement;
        if (!box) return;
        const r = box.getBoundingClientRect();
        if (e.clientY > r.bottom - 50) box.scrollTop += 14;
        else if (e.clientY < r.top + 50) box.scrollTop -= 14;
    }
    function up() {
        window.removeEventListener('pointermove', moved);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        const was = d;
        d = null;
        if (!was?.live) return;
        held.value = '';
        quietUntil = performance.now() + 80;
        const from = was.el.style.transform;
        was.el.style.transform = '';
        if (from && !calm()) was.el.animate([{ transform: from }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    /** The click that ends a drag must not press the button under it. */
    function click(e) {
        if (performance.now() < quietUntil) {
            e.stopPropagation();
            e.preventDefault();
        }
    }

    onMounted(() => {
        watcher = new ResizeObserver(() => {
            if (grid.value?.offsetWidth) cols.value = colsFor(grid.value.offsetWidth);
        });
        watcher.observe(grid.value);
    });
    onBeforeUnmount(() => {
        watcher?.disconnect();
        up();
    });
    return { cols, held, down, click, shift };
}
