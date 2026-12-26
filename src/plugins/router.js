import { createRouter, createWebHashHistory } from 'vue-router';

import { watchState } from '../services/watchState';

import FavoritesFriend from './../views/Favorites/FavoritesFriend.vue';
import FavoritesWorld from './../views/Favorites/FavoritesWorld.vue';
import Chatbox from './../views/Chatbox/Chatbox.vue';
import Mic from './../views/Mic/Mic.vue';
import Automations from './../views/Automations/Automations.vue';
import Stickers from './../views/Stickers/Stickers.vue';
import AuraNow from './../views/Aura/NeonNow.vue';
import AuraPeople from './../views/Aura/NeonPeople.vue';
import Home from './../views/Home/Home.vue';
import Feed from './../views/Feed/Feed.vue';
import FriendList from './../views/FriendList/FriendList.vue';
import FriendLog from './../views/FriendLog/FriendLog.vue';
import FriendsLocations from './../views/FriendsLocations/FriendsLocations.vue';
import Dashboard from './../views/Dashboard/Dashboard.vue';
import Gallery from './../views/Tools/Gallery.vue';
import GameLog from './../views/GameLog/GameLog.vue';
import Login from './../views/Login/Login.vue';
import MainLayout from '../views/Layout/MainLayout.vue';
import Moderation from './../views/Moderation/Moderation.vue';
import Notification from './../views/Notifications/Notification.vue';
import PlayerList from './../views/PlayerList/PlayerList.vue';
import ScreenshotMetadata from './../views/Tools/ScreenshotMetadata.vue';
import AvatarHider from './../views/Tools/AvatarHider.vue';
import AccountSync from './../views/Tools/AccountSync.vue';
import Calendar from './../views/Tools/Calendar.vue';
import People from './../views/Tools/People.vue';
import Search from './../views/Search/Search.vue';
import Settings from './../views/Settings/Settings.vue';
import Tools from './../views/Tools/Tools.vue';
import VRChatStore from './../views/Tools/VRChatStore.vue';

const routes = [
    {
        path: '/login',
        name: 'login',
        component: Login,
        meta: { public: true }
    },
    {
        path: '/',
        component: MainLayout,
        meta: { requiresAuth: true },
        children: [
            { path: '', redirect: { name: 'home' } },
            { path: 'now', name: 'aura-now', component: AuraNow },
            { path: 'log', name: 'aura-feed', redirect: { name: 'feed' } },
            { path: 'people', name: 'aura-people', component: AuraPeople },
            { path: 'home', name: 'home', component: Home },
            { path: 'feed', name: 'feed', component: Feed },
            { path: 'neon', name: 'neon', redirect: { name: 'mic' } },
            { path: 'mic', name: 'mic', component: Mic },
            { path: 'automations', name: 'automations', component: Automations },
            { path: 'modules', name: 'modules', component: () => import('./../views/Modules/Modules.vue') },
            { path: 'stickers', name: 'stickers', component: Stickers },
            { path: 'emoji', name: 'emoji', component: Stickers },
            {
                path: 'insights',
                name: 'insights',
                component: () => import('./../views/Insights/Insights.vue')
            },
            {
                path: 'friends-manager',
                name: 'friends-manager',
                component: () => import('./../views/FriendsManager/FriendsManager.vue')
            },
            { path: 'chatbox', name: 'chatbox', component: Chatbox },
            { path: 'guide', name: 'guide', component: () => import('./../views/Guide/Guide.vue') },
            { path: 'wrist', name: 'wrist', component: () => import('./../views/Wrist/Wrist.vue') },
            { path: 'space', name: 'space', component: () => import('./../views/Space/Space.vue') },
            { path: 'look', name: 'look', component: () => import('./../views/Look/Look.vue') },
            { path: 'speech', name: 'speech', component: () => import('./../views/Speech/Speech.vue') },
            {
                path: 'friends-locations',
                name: 'friends-locations',
                component: FriendsLocations
            },
            { path: 'game-log', name: 'game-log', component: GameLog },
            { path: 'player-list', name: 'player-list', component: PlayerList },
            { path: 'search', name: 'search', component: Search },
            {
                path: 'dashboard/:id',
                name: 'dashboard',
                component: Dashboard,
                props: true,
                meta: { navKey: 'dashboard' }
            },
            {
                path: 'favorites/friends',
                name: 'favorite-friends',
                component: FavoritesFriend
            },
            {
                path: 'favorites/worlds',
                name: 'favorite-worlds',
                component: FavoritesWorld
            },
            { path: 'favorites/avatars', name: 'favorite-avatars', redirect: { name: 'home' } },
            {
                path: 'social/friend-log',
                name: 'friend-log',
                component: FriendLog
            },
            {
                path: 'social/moderation',
                name: 'moderation',
                component: Moderation
            },
            // avatars were taken out of Neon; old links land on Home
            { path: 'my-avatars', name: 'my-avatars', redirect: { name: 'home' } },
            {
                path: 'notification',
                name: 'notification',
                component: Notification
            },
            {
                path: 'social/friend-list',
                name: 'friend-list',
                component: FriendList
            },
            {
                path: 'charts',
                name: 'charts',
                redirect: { name: 'charts-instance' }
            },
            {
                path: 'charts/instance',
                name: 'charts-instance',
                component: () => import('./../views/Charts/components/InstanceActivity.vue')
            },
            {
                path: 'charts/mutual',
                name: 'charts-mutual',
                component: () => import('./../views/Charts/components/MutualFriends.vue')
            },
            {
                path: 'charts/hot-worlds',
                name: 'charts-hot-worlds',
                component: () => import('./../views/Charts/components/HotWorlds.vue')
            },
            { path: 'tools', name: 'tools', component: Tools },
            {
                path: 'tools/gallery',
                name: 'gallery',
                component: Gallery,
                meta: { navKeys: ['tool-gallery', 'tools'] }
            },
            {
                path: 'tools/screenshot-metadata',
                name: 'screenshot-metadata',
                component: ScreenshotMetadata,
                meta: { navKeys: ['tool-screenshot-metadata', 'tools'] }
            },
            {
                path: 'tools/avatar-hider',
                name: 'avatar-hider',
                component: AvatarHider,
                meta: { navKeys: ['tool-avatar-hider', 'tools'] }
            },
            {
                path: 'tools/account-sync',
                name: 'account-sync',
                component: AccountSync,
                meta: { navKeys: ['tool-account-sync', 'tools'] }
            },
            {
                path: 'tools/calendar',
                name: 'location-calendar',
                component: Calendar,
                meta: { navKeys: ['tool-location-calendar', 'tools'] }
            },
            {
                path: 'tools/people',
                name: 'people-search',
                component: People,
                meta: { navKeys: ['tool-people-search', 'tools'] }
            },
            {
                path: 'tools/vrchat-store',
                name: 'vrchat-store',
                component: VRChatStore,
                meta: { navKeys: ['tool-vrchat-store', 'tools'] }
            },
            {
                path: 'settings',
                name: 'settings',
                component: Settings,
                meta: { navKey: 'manage', hidesActiveMenuItem: true }
            }
        ]
    }
];

export const router = createRouter({
    history: createWebHashHistory(),
    // @ts-ignore
    routes
});

export function initRouter(app) {
    app.use(router);
}

router.beforeEach((to) => {
    if (to.path === '/social') {
        return false;
    }

    if (to.name === 'login' && watchState.isLoggedIn) {
        return { name: 'aura-now' };
    }

    const requiresAuth = to.matched.some((record) => record.meta?.requiresAuth);
    if (requiresAuth && !watchState.isLoggedIn) {
        const redirect = to.fullPath;
        if (redirect && redirect !== '/feed') {
            return { name: 'login', query: { redirect } };
        }
        return { name: 'login' };
    }

    return true;
});
