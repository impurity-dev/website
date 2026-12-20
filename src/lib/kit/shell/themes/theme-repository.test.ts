import { describe, expect, it } from 'vitest';
import { MemoryStore } from '#lib/core/data/storage';
import { ThemeRepository } from './theme-repository';
import { DEFAULT_THEME, THEMES } from './themes';

describe('ThemeRepository', () => {
    it('gives the default until a theme is chosen, then the chosen one', () => {
        const storage = new MemoryStore();
        expect(new ThemeRepository({ storage }).theme()).toBe(DEFAULT_THEME);
        const other = THEMES.find((t) => t.id !== DEFAULT_THEME.id)!;
        new ThemeRepository({ storage }).save(other.id);

        expect(new ThemeRepository({ storage }).theme()).toBe(other);
    });

    it('falls back to the default for a theme that is gone', () => {
        const storage = new MemoryStore();
        new ThemeRepository({ storage }).save('lost');

        expect(new ThemeRepository({ storage }).theme()).toBe(DEFAULT_THEME);
    });
});
