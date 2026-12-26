import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, test } from 'vitest';

import { THEME_CONFIG, THEME_COUNTERPART } from '../themes';

describe('themes', () => {
    test('every counterpart is the same look the other way round', () => {
        for (const [theme, other] of Object.entries(THEME_COUNTERPART)) {
            expect(THEME_CONFIG[other].isDark).toBe(!THEME_CONFIG[theme].isDark);
            expect(THEME_COUNTERPART[other]).toBe(theme);
        }
    });

    test('every theme file exists', () => {
        for (const { file } of Object.values(THEME_CONFIG)) {
            if (file) expect(existsSync(resolve(import.meta.dirname, '../../../styles/themes', file))).toBe(true);
        }
    });
});
