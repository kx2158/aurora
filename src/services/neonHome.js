/** The layout of the home page: which widgets, in what order and size. Saved as you change it. */
import { ref } from 'vue';

import configRepository from './config';
import { cleanHome, moveItem, WIDGETS } from './neonSetup';

const KEY = 'Neon_home';
export const homeLayout = ref(cleanHome(null));

let loaded = null;
export function loadHome() {
    loaded ??= configRepository
        .getString(KEY, '')
        .then((s) => {
            homeLayout.value = cleanHome(s ? JSON.parse(s) : null);
        })
        .catch(() => {});
    return loaded;
}

export function setHome(list) {
    homeLayout.value = cleanHome(list);
    configRepository.setString(KEY, JSON.stringify(homeLayout.value)).catch((e) => console.error('Neon home', e));
}
export const resetHome = () => setHome(null);
export const moveWidget = (from, to) => setHome(moveItem(homeLayout.value, from, to));
export const removeWidget = (id) => setHome(homeLayout.value.filter((x) => x[0] !== id));
export const addWidget = (id) => {
    const { w, h } = WIDGETS.find((x) => x.id === id);
    setHome([...homeLayout.value, [id, w, h]]);
};
/** Size in columns and rows of the home grid. */
export const resizeWidget = (id, w, h) => setHome(homeLayout.value.map((x) => (x[0] === id ? [id, w, h] : x)));
