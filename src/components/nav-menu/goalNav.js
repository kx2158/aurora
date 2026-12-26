import configRepository from '../../services/config';
import { NAV_TOOLS, NAV_VRCHAT } from '../../services/neonSetup';
import { dispatchNavLayoutUpdated } from './navLayoutEvents';
import { NAV_CONFIG_KEY } from './navConfigUtils';

/**
 * The sidebar: Home, Neon's own features, the VRChat pages people open daily, and one folder with the rest. What you
 * said you want Neon for (the first start) moves to the top of its group, and pages out of the folder.
 */
export function neonNavLayout(t, wanted = []) {
    const item = (key) => ({ type: 'item', key });
    const first = (list) => [...list.filter((k) => wanted.includes(k)), ...list.filter((k) => !wanted.includes(k))];
    const extra = wanted.filter((k) => !NAV_TOOLS.includes(k) && !NAV_VRCHAT.includes(k));
    const rest = ['favorite-friends', 'insights', 'game-log', 'friend-log', 'player-list', 'moderation', 'charts-instance', 'charts-mutual', 'charts-hot-worlds', 'tool-people-search', 'tool-gallery', 'tool-group-calendar', 'tool-group-invites'].filter((k) => !extra.includes(k));
    return [
        item('home'),
        ...first(NAV_TOOLS).map(item),
        ...first(NAV_VRCHAT).map(item),
        ...extra.map(item),
        { type: 'folder', id: 'default-folder-more', nameKey: 'nav_aurora.more', name: t('nav_aurora.more'), icon: 'ri-more-line', items: rest },
        item('look'),
        item('tools'),
        item('guide')
    ];
}

/** Not in the sidebar unless you put them there: they are inside other pages, or on a key. */
export const NAV_HIDDEN = ['direct-access', 'search', 'emoji', 'modules', 'friends-manager', 'aura-now', 'aura-people'];

export async function setGoalNav(wanted) {
    const layout = neonNavLayout((k) => (k === 'nav_aurora.more' ? 'More' : k), wanted);
    await configRepository.setString(NAV_CONFIG_KEY, JSON.stringify({ layout, hiddenKeys: NAV_HIDDEN }));
    dispatchNavLayoutUpdated();
}
