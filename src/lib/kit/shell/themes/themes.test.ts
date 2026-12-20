import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, findTheme, THEMES } from './themes';
import { ThemeRepository } from './theme-repository';
import { MemoryStore } from '#lib/core/data/storage';

describe('terminal themes', () => {
    it('has unique ids', () => {
        expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length);
    });

    it('finds themes case-insensitively', () => {
        expect(findTheme('Dracula')?.id).toBe('dracula');
        expect(findTheme('nope')).toBeUndefined();
    });

    it('starts on nexus, and knows the other names for popular themes', () => {
        expect(DEFAULT_THEME.id).toBe('nexus');
        expect(findTheme('default')).toBe(DEFAULT_THEME);
        for (const name of ['catppuccin', 'catpuccin', 'Mocha', 'catppuccin-mocha']) {
            expect(findTheme(name)?.name).toBe('Catppuccin Mocha');
        }
        expect(findTheme('latte')?.id).toBe('catppuccin-latte');
        expect(findTheme('constructor')).toBeUndefined();
    });

    it('keeps text readable against each solid background', () => {
        const light = (hex: string) => {
            const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        for (const t of THEMES.filter((t) => t.background.startsWith('#'))) {
            for (const colour of [t.foreground, t.input, t.prompt]) {
                const [a, b] = [light(colour), light(t.background)].sort((x, y) => y - x);
                expect((a + 0.05) / (b + 0.05), `${t.id} ${colour}`).toBeGreaterThan(4);
            }
        }
    });

    it('round-trips through its repository', () => {
        const storage = new MemoryStore();
        new ThemeRepository({ storage }).save('nord');
        expect(new ThemeRepository({ storage }).theme().id).toBe('nord');
    });

    it('falls back to the default when storage is missing, stale or blocked', () => {
        const blocked = () => {
            throw new Error('blocked');
        };
        const stale = new MemoryStore();
        stale.setItem('site.terminal.theme', 'gone');
        expect(new ThemeRepository({ storage: new MemoryStore() }).theme()).toBe(DEFAULT_THEME);
        expect(new ThemeRepository({ storage: stale }).theme()).toBe(DEFAULT_THEME);
        const stuck = { getItem: blocked, setItem: blocked };
        expect(new ThemeRepository({ storage: stuck }).theme()).toBe(DEFAULT_THEME);
        expect(() => new ThemeRepository({ storage: stuck }).save('nord')).not.toThrow();
    });
});
