import { describe, expect, it, vi } from 'vitest';
import { useNavTheme } from '../useNavTheme';

describe('useNavTheme', () => {
    it('updates theme mode and table density through appearance store', () => {
        const setThemeMode = vi.fn();
        const setTableDensity = vi.fn();
        const toggleThemeMode = vi.fn();

        const { handleThemeSelect, handleTableDensitySelect, handleThemeToggle } = useNavTheme({
            t: (key) => key,
            appearanceSettingsStore: {
                setThemeMode,
                setTableDensity,
                toggleThemeMode
            }
        });

        handleThemeSelect('dark');
        handleTableDensitySelect('compact');
        handleThemeToggle();

        expect(setThemeMode).toHaveBeenCalledWith('dark');
        expect(setTableDensity).toHaveBeenCalledWith('compact');
        expect(toggleThemeMode).toHaveBeenCalledTimes(1);
    });
});
