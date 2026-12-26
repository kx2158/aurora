export const THEME_CONFIG = {
    system: {
        isDark: 'system',
        name: 'System'
    },
    glass: {
        isDark: false,
        name: 'Neon Light',
        file: 'glass.css'
    },
    glassdark: {
        isDark: true,
        name: 'Neon Dark',
        file: 'glassdark.css'
    },
    aura: {
        isDark: false,
        name: 'Paper',
        file: 'aura.css'
    },
    auradark: {
        isDark: true,
        name: 'Paper Dark',
        file: 'auradark.css'
    },
    xraydark: {
        isDark: true,
        name: 'Neon Classic Dark',
        file: 'xray-dark.css'
    },
    xray: {
        isDark: false,
        name: 'Neon Classic Light',
        file: 'xray.css'
    },
    light: {
        isDark: false,
        name: 'Light'
    },
    dark: {
        isDark: true,
        name: 'Dark'
    },
    midnight: {
        isDark: true,
        name: 'Midnight',
        file: 'midnight.css'
    },
    aurora: {
        isDark: true,
        name: 'Neon Pink',
        file: 'aurora.css'
    },
    auroralight: {
        isDark: false,
        name: 'Neon Pink Light',
        file: 'aurora-light.css'
    }
};

/** The other half of each theme, for the light/dark button */
export const THEME_COUNTERPART = {
    glass: 'glassdark',
    glassdark: 'glass',
    aura: 'auradark',
    auradark: 'aura',
    xray: 'xraydark',
    xraydark: 'xray',
    aurora: 'auroralight',
    auroralight: 'aurora'
};
