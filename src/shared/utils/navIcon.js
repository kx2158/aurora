/** Sidebar icons are either a Remix icon class ('ri-...') or one of Neon's own icons ('a:<name>'). */
export function isNeonIcon(icon) {
    return typeof icon === 'string' && icon.startsWith('a:');
}

export function navIconClass(icon) {
    return isNeonIcon(icon) ? '' : icon;
}

export function neonIconName(icon) {
    return isNeonIcon(icon) ? icon.slice(2) : '';
}
