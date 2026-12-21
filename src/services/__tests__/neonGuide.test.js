import { describe, expect, it } from 'vitest';

import { GUIDE_SECTIONS, searchGuide } from '../neonGuide.js';

describe('neon guide', () => {
    it('has unique ids and steps in every section', () => {
        const ids = GUIDE_SECTIONS.map((s) => s.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const s of GUIDE_SECTIONS) {
            expect(s.title).toBeTruthy();
            expect(s.steps.length).toBeGreaterThan(0);
        }
    });
    it('says space drag is off by default and warns about OVR', () => {
        const drag = GUIDE_SECTIONS.find((s) => s.id === 'drag');
        expect(drag.about).toContain('OFF by default');
        expect(drag.steps.join(' ')).toContain('OpenVR Advanced Settings');
    });
    it('searches', () => {
        expect(searchGuide('')).toBe(GUIDE_SECTIONS);
        expect(searchGuide('OVR').map((s) => s.id)).toContain('drag');
        expect(searchGuide('zzzznothing')).toEqual([]);
        expect(searchGuide('speech to text')[0].steps.length).toBeGreaterThan(0);
    });
});
