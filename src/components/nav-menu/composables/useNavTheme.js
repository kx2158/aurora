import { computed } from 'vue';

import { THEME_CONFIG } from '../../../shared/constants';

export function useNavTheme({ t, appearanceSettingsStore }) {
    const themes = computed(() => Object.keys(THEME_CONFIG));

    const themeDisplayName = (themeKey) => {
        const i18nKey = `view.settings.appearance.appearance.theme_mode_${themeKey}`;
        const translated = t(i18nKey);
        if (translated !== i18nKey) {
            return translated;
        }
        return THEME_CONFIG[themeKey]?.name ?? themeKey;
    };

    return {
        themes,
        themeDisplayName,
        handleThemeSelect: (theme) => appearanceSettingsStore.setThemeMode(theme),
        handleThemeToggle: () => appearanceSettingsStore.toggleThemeMode(),
        handleTableDensitySelect: (density) => appearanceSettingsStore.setTableDensity(density)
    };
}
