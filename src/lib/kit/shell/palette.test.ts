import { describe, expect, it } from 'vitest';
import { pagePalette, solid } from './palette';
import { DEFAULT_THEME, FALLBACK_ACCENT, THEMES, findTheme } from './themes';

describe('page palette', () => {
    it('lays a see-through colour over black', () => {
        expect(solid('rgba(0, 8, 2, 0.5)')).toBe('#000401');
        expect(solid('rgba(100, 200, 50, 1)')).toBe('#64c832');
    });

    it('keeps solid colours, and widens the short form', () => {
        expect(solid('#282A36')).toBe('#282a36');
        expect(solid('#fa0')).toBe('#ffaa00');
    });

    it('takes the theme chosen: its own background, text and accent', () => {
        expect(pagePalette(findTheme('dracula')!)).toEqual({
            background: '#282a36',
            text: '#f8f8f2',
            strong: '#f1fa8c',
            accent: '#bd93f9'
        });
    });

    it('gives nexus, which follows the world, the résumé green', () => {
        expect(DEFAULT_THEME.id).toBe('nexus');
        expect(pagePalette(DEFAULT_THEME).accent).toBe(FALLBACK_ACCENT);
    });

    it('is solid and readable for every theme', () => {
        for (const theme of THEMES) {
            const { background, accent } = pagePalette(theme);
            expect(background).toMatch(/^#[0-9a-f]{6}$/);
            expect(accent).toMatch(/^#[0-9a-f]{3,6}$/i);
        }
    });
});
