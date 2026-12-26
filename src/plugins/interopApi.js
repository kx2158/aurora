// @ts-nocheck
import configRepository from '../services/config.js';
import neonJsonStorage from '../services/jsonStorage.js';

export async function initInteropApi(isVrOverlay = false) {
    if (isVrOverlay) {
        await CefSharp.BindObjectAsync('AppApiVr');
        return;
    }
    await CefSharp.BindObjectAsync(
        'AppApi',
        'WebApi',
        'NeonStorage',
        'SQLite',
        'LogWatcher',
        'Discord',
        'AssetBundleManager'
    );

    await configRepository.init();
    new neonJsonStorage(NeonStorage);

    AppApi.SetUserAgent();
}
