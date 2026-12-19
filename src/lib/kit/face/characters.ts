import type { Speaker } from '#lib/content/speakers';
/**
 * The people in the world, as drawn: colours and kit for each. They are not scans of the
 * visitor like `Face`; they are finished portraits, so they carry more: hair, clothes and a
 * quirk of their own. Pure data; `Avatar.svelte` draws it.
 */
type Trait = 'hood' | 'headphones' | 'butler' | 'conductor' | 'robot' | 'creature';

export type Design = {
    trait: Trait;
    skin: string;
    /** The shaded side of the skin. */
    shade: string;
    hair: string;
    /** The clothes. */
    cloth: string;
    /** What glows: trim, lenses, lights. */
    accent: string;
    eye: string;
    /** A second colour for hair, a streak or the tie. */
    streak: string;
};

const DESIGNS: Record<Speaker, Design> = {
    vesper: {
        trait: 'hood',
        skin: '#dca37f',
        shade: '#b57c5a',
        hair: '#1d1424',
        cloth: '#1a1320',
        accent: '#ffb454',
        eye: '#7a4a1f',
        streak: '#ff4fa3'
    },
    orin: {
        trait: 'headphones',
        skin: '#a8714e',
        shade: '#855536',
        hair: '#14181f',
        cloth: '#1c2430',
        accent: '#5ccfe6',
        eye: '#2f3a44',
        streak: '#2a3140'
    },
    butler: {
        trait: 'butler',
        skin: '#ecd0b3',
        shade: '#c9a888',
        hair: '#d3d9db',
        cloth: '#1d2622',
        accent: '#4af2a1',
        eye: '#3b5b6b',
        streak: '#4af2a1'
    },
    overrun: {
        trait: 'butler',
        skin: '#cdb0a4',
        shade: '#a48478',
        hair: '#d8c4c8',
        cloth: '#261418',
        accent: '#ff2a3c',
        eye: '#ff2a3c',
        streak: '#ff2a3c'
    },
    // the train's conductor: navy uniform, brass buttons, a peaked cap whose badge is a ring round a dot
    conductor: {
        trait: 'conductor',
        skin: '#e0b896',
        shade: '#b98f6e',
        hair: '#2a2420',
        cloth: '#1b2440',
        accent: '#8ee05a',
        eye: '#3a3026',
        streak: '#d9b45a'
    },
    attendant: {
        trait: 'robot',
        skin: '#6f7f86',
        shade: '#4f5d63',
        hair: '#2c353a',
        cloth: '#2c353a',
        accent: '#3ef2d0',
        eye: '#3ef2d0',
        streak: '#ffb454'
    },
    // the Watcher in the Rain: a mass of dark with an eye that has found you
    watcher: {
        trait: 'creature',
        skin: '#e6d7a8',
        shade: '#150a1c',
        hair: '#0b0610',
        cloth: '#0b0610',
        accent: '#ff1e3c',
        eye: '#d1132b',
        streak: '#7a0a1c'
    }
};

export const designOf = (who: Speaker): Design => DESIGNS[who];
