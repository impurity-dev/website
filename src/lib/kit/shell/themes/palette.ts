import { FALLBACK_ACCENT, type TerminalTheme } from './themes';

/** The colours a page takes from a terminal theme: all solid, so a page can sit on them. */
export type PagePalette = {
    background: string;
    text: string;
    /** Headings and the brightest words. */
    strong: string;
    accent: string;
};

const hex2 = (n: number) =>
    Math.round(Math.min(255, Math.max(0, n)))
        .toString(16)
        .padStart(2, '0');

/** `#rgb`, `#rrggbb` or `rgba(r, g, b, a)` laid over black as one solid `#rrggbb`. */
export const solid = (color: string): string => {
    const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color);
    if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
    if (/^#[0-9a-f]{6}$/i.test(color)) return color.toLowerCase();
    const rgba = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(color);
    if (!rgba) return '#000000';
    const alpha = rgba[4] === undefined ? 1 : Number(rgba[4]);
    return `#${[rgba[1], rgba[2], rgba[3]].map((c) => hex2(Number(c) * alpha)).join('')}`;
};

export const pagePalette = (theme: TerminalTheme): PagePalette => ({
    background: solid(theme.background),
    text: theme.foreground,
    strong: theme.input,
    accent: theme.accent ?? FALLBACK_ACCENT
});
