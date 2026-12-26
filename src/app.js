import { VueQueryPlugin } from '@tanstack/vue-query';
import { createApp } from 'vue';

import { i18n, initComponents, initPlugins, initRouter } from './plugins';
import { pinia } from './stores';
import { queryClient } from './queries';

import { startAccountSync } from './coordinators/accountSyncCoordinator';
import { startGuard as startAvatarHiderGuard } from './coordinators/avatarHiderCoordinator';

import App from './App.vue';

await initPlugins();

const app = createApp(App);

app.use(pinia).use(i18n).use(VueQueryPlugin, { queryClient });
initComponents(app);
initRouter(app);

app.mount('#root');

startAvatarHiderGuard();
startAccountSync();
