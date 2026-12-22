/**
 * The street's signs: Japanese and English stacked together, hung off the walls. They are words,
 * so they are neon panels (`engine/effects/light/neon.ts`; never voxel text); every character must be in the
 * font subset (a test checks). Fiction about the street, never about the owner. Pure.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { SECOND_LANE, SIGN_HIGH } from '#lib/visit/street/buildings/lanes';
import { FLOOR, HALF, streetPoint, GATE, ARCADE, VENDING, STALL, PAVED, RAIL, CAFE } from '#lib/visit/street/layout';
import { STOP, TRAIN, TRAIN_FLOOR, YOUR_DOOR } from '#lib/visit/street/ways/train';
import { WELCOME_FACE } from '#lib/visit/street/rail/entrance';

/** A sign's colour while calm (the turn makes them all red). */
export type SignTone = 'cyan' | 'magenta' | 'amber' | 'white' | 'blue';

/** The second long alley's signs (`buildings/lanes.ts`): the shady businesses down it, hung over the walkway, each farther in than the last. */
const WALKWAY = [
    { id: 'walk-club', text: 'クラブ', d: 12, tone: 'magenta' },
    { id: 'walk-fortune', text: '占い', d: 24, tone: 'cyan' },
    { id: 'walk-liquor', text: '酒', d: 38, tone: 'amber' },
    { id: 'walk-chemist', text: '薬', d: 52, tone: 'white' },
    { id: 'walk-noodles', text: '麺', d: 64, tone: 'amber' },
    { id: 'walk-games', text: 'ゲーム', d: 80, tone: 'cyan' },
    { id: 'walk-data', text: 'データ', d: 92, tone: 'blue' },
    { id: 'walk-repair', text: '修理', d: 106, tone: 'amber' },
    { id: 'walk-onsen', text: '温泉', d: 116, tone: 'magenta' }
] as const;

export const SIGN_IDS = [
    'walk-club',
    'walk-fortune',
    'walk-liquor',
    'walk-chemist',
    'walk-noodles',
    'walk-games',
    'walk-data',
    'walk-repair',
    'walk-onsen',
    'kissa',
    'ramune-early',
    'chemist',
    'karaoke',
    'allnight',
    'ramen',
    'noodles',
    'caffe',
    'espresso',
    'repair',
    'ramune',
    'liquor',
    'sushi',
    'manga',
    'data',
    'live',
    'onsen',
    'games',
    'memory',
    'eyes',
    'sleep',
    'cyber',
    'see',
    'pharmacy',
    'izakaya',
    'hotel',
    'club',
    'fortune',
    'bar',
    'noodles-jp',
    'drinks',
    'nines',
    'open',
    'closed',
    'no-exit',
    'station-jp',
    'station',
    'next',
    'welcome-to',
    'welcome',
    'welcome-sub',
    'nines-jp'
] as const;

/** Every sign, by id (`SIGNS` holds one of each: a test checks). */
export type SignId = (typeof SIGN_IDS)[number];

export type Sign = {
    id: SignId;
    text: string;
    /** Read top to bottom. */
    vertical: boolean;
    /** Where its middle hangs. */
    at: Vec3Tuple;
    /** The height of one character, in world units. */
    size: number;
    tone: SignTone;
    /** Flat on the left-hand wall, facing across the street (every other faces along it). */
    faces?: 'across';
    /** Flickers now and then; `odd` flickers out of step with every other. */
    flicker?: 'now-and-then' | 'odd';
    /** Hung off a wall: where, so that arms can hold it. */
    hung?: { s: number; side: 1 | -1; y: number };
    /** Where it hangs: in the street, at the station (seen only once the train is near), or on the train (carried with it). */
    on?: 'station' | 'train' | 'ride';
};

/** A sign hung off a wall, standing out into the street, at `s` along it and `y` up. */
const hung = (id: SignId, text: string, s: number, side: 1 | -1, y: number, tone: SignTone, more: Partial<Sign> = {}): Sign => ({
    id,
    text,
    vertical: true,
    at: streetPoint(s, side * (HALF - 2), y),
    size: 2.6,
    tone,
    hung: { s, side, y },
    ...more
});

/**
 * The street's signs: Japanese and English stacked together. Fiction about the street, never
 * about the owner. Every character here must be in the font subset (a test checks).
 */
export const SIGNS: readonly Sign[] = [
    // down the second long alley: over the walkway, alternating sides of its middle, each facing back up it
    ...WALKWAY.map((w, i): Sign => ({
        id: w.id,
        text: w.text,
        vertical: true,
        at: streetPoint(SECOND_LANE.s + SECOND_LANE.wide / 2 + (i % 2 ? 2.5 : -2.5), -(HALF + w.d), SIGN_HIGH + (i % 3) * 1.5),
        // the first, over the mouth, is the one the head is turned to: larger, and it gutters
        size: i === 0 ? 3.2 : 2.4,
        tone: w.tone,
        faces: 'across',
        ...(i === 0 ? { flicker: 'odd' as const } : {})
    })),
    // the first stretch: small shop signs, so the wall is not bare between the izakaya and the hotel
    hung('kissa', '喫茶', 22, -1, 14, 'amber'),
    hung('ramune-early', 'ラムネ', 29, -1, 16, 'cyan'),
    hung('chemist', '薬', 44, 1, 13, 'white'),
    hung('karaoke', 'カラオケ', 60, -1, 24, 'magenta', { flicker: 'now-and-then' }),
    hung('allnight', '24時間', 50, 1, 20, 'cyan'),
    hung('ramen', 'ラーメン', STALL.s - 2, 1, 18, 'amber'),
    {
        id: 'noodles',
        text: 'NOODLES',
        vertical: false,
        at: streetPoint(STALL.s - 1.5, HALF - 6, PAVED + 8),
        size: 0.8,
        tone: 'white'
    },
    // the espresso bar's name, flat along its fascia, and its word hung at the far end
    {
        id: 'caffe',
        text: 'CAFFÈ NOTTURNO',
        vertical: false,
        at: streetPoint(CAFE.s + CAFE.long / 2, -(HALF - 0.7), FLOOR + 10.8),
        size: 1.1,
        tone: 'amber',
        faces: 'across'
    },
    hung('espresso', 'ESPRESSO', CAFE.s + CAFE.long, -1, 17, 'amber', { size: 1.3 }),
    // the long end of the street, crowded with them
    hung('repair', '修理', 124, -1, 22, 'blue'),
    hung('ramune', 'ラムネ', 130, -1, 14, 'cyan'),
    hung('liquor', '酒', 130, 1, 19, 'amber', { size: 3 }),
    hung('sushi', '寿司', 143, 1, 30, 'magenta'),
    hung('manga', '漫画喫茶', 156, -1, 28, 'amber'),
    hung('data', 'データ', 170, 1, 17, 'blue', { flicker: 'now-and-then' }),
    hung('live', 'LIVE', 181, -1, 15, 'magenta', { size: 2.2 }),
    hung('onsen', '温泉', 194, 1, 28, 'white'),
    hung('games', 'ゲーム', 200, -1, 32, 'cyan'),
    {
        id: 'memory',
        text: 'RENT-A-MEMORY',
        vertical: false,
        at: streetPoint(126, HALF - 5, FLOOR + 12),
        size: 0.8,
        tone: 'magenta'
    },
    {
        id: 'eyes',
        text: 'NEW EYES 0%',
        vertical: false,
        at: streetPoint(154, -(HALF - 5), FLOOR + 12.5),
        size: 0.9,
        tone: 'cyan',
        flicker: 'now-and-then'
    },
    {
        id: 'sleep',
        text: 'SLEEP LESS',
        vertical: false,
        at: streetPoint(180, HALF - 5, FLOOR + 11),
        size: 1,
        tone: 'amber'
    },
    hung('cyber', '電脳', 95, 1, 30, 'blue'),
    hung('see', '見', 112, -1, 42, 'cyan', { flicker: 'odd', size: 3.2 }),
    hung('pharmacy', '薬', 124, 1, 22, 'white'),
    hung('izakaya', '居酒屋', 12, 1, 14, 'amber', { flicker: 'now-and-then' }),
    hung('hotel', 'HOTEL', 38, 1, 34, 'magenta', { size: 2.2 }),
    hung('club', 'クラブ', 64, -1, 20, 'blue'),
    hung('fortune', '占い', 84, -1, 15, 'magenta'),
    hung('bar', 'BAR', 102, 1, 13, 'cyan', { size: 2.2, flicker: 'now-and-then' }),
    hung('noodles-jp', '麺', 136, -1, 26, 'amber', { size: 2.7 }),
    {
        id: 'drinks',
        text: 'DRINKS',
        vertical: false,
        at: streetPoint(VENDING[0].s - 1.5, -(HALF - 3.5), PAVED + 7),
        size: 0.6,
        tone: 'white'
    },
    {
        id: 'nines',
        text: 'FOUR NINES',
        vertical: false,
        at: streetPoint(ARCADE.s - 1, 0, FLOOR + ARCADE.door.high + 9),
        // ten characters, kept to the width of the doors' front
        size: 2.1,
        tone: 'cyan'
    },
    {
        id: 'open',
        text: 'ALWAYS OPEN',
        vertical: false,
        at: streetPoint(ARCADE.s - 6.8, 0, FLOOR + ARCADE.door.high + 4.4),
        size: 1.1,
        tone: 'amber'
    },
    {
        id: 'closed',
        text: '通行止',
        vertical: false,
        at: streetPoint(GATE.s + 1, 0, FLOOR + GATE.shutter.high + 4),
        size: 1.8,
        tone: 'amber'
    },
    {
        id: 'no-exit',
        text: 'NO EXIT',
        vertical: false,
        at: streetPoint(GATE.s + 1, 0, FLOOR + GATE.shutter.high - 2.5),
        size: 1,
        tone: 'white',
        flicker: 'now-and-then'
    },
    // the station's name, on its canopy over the street, and on the screen over your door
    {
        id: 'station-jp',
        text: 'オンコール',
        vertical: false,
        at: streetPoint(RAIL.s - TRAIN.half - 3, 0, TRAIN_FLOOR + 13),
        size: 1.6,
        tone: 'white',
        on: 'station'
    },
    {
        id: 'station',
        text: 'ON-CALL',
        vertical: false,
        at: streetPoint(RAIL.s - TRAIN.half - 3, 0, TRAIN_FLOOR + 11.4),
        size: 0.8,
        tone: 'cyan',
        on: 'station'
    },
    {
        id: 'next',
        text: '次は オンコール · NEXT ON-CALL',
        vertical: false,
        at: streetPoint(RAIL.s - TRAIN.half + 1.2, YOUR_DOOR + STOP, TRAIN_FLOOR + 11.25),
        size: 0.35,
        tone: 'amber',
        on: 'train'
    },
    // the welcome tower, on the way in: seen from the train only, facing it as it comes
    ...(
        [
            ['welcome-to', 'WELCOME TO', 3.6, 'white', 0],
            ['welcome', 'THE PANOPTICON', 7.6, 'cyan', 1],
            ['welcome-sub', 'WE HAVE BEEN EXPECTING YOU', 3.4, 'amber', 2]
        ] as const
    ).map(([id, text, size, tone, line]): Sign => ({
        id,
        text,
        vertical: false,
        at: [...streetPoint(WELCOME_FACE.s, WELCOME_FACE.u + 2, FLOOR + WELCOME_FACE.lines[line])] as Vec3Tuple,
        size,
        tone,
        faces: 'across',
        on: 'ride'
    })),
    {
        id: 'nines-jp',
        text: 'フォーナインズ',
        vertical: true,
        at: streetPoint(ARCADE.s - 1, -(ARCADE.door.half + 8), FLOOR + 40),
        size: 3,
        tone: 'magenta',
        flicker: 'now-and-then'
    }
];

/** Every character the signs use, once each, in order: what the Japanese font is cut down to. */
export const signCharacters = (): string => [...new Set(SIGNS.flatMap((sign) => [...sign.text]))].sort().join('');
