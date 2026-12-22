/**
 * What each place sounds like as you walk it: the bed always going under the rain and the
 * music (`kit/audio/beds/beds.ts`), and a soft machine or two where there is one. Pure: where you
 * stand in, the mix out; the engine crossfades between mixes. The arcade's own is `arcadeRoom`.
 */
import { BEDS, type BedId, type Room } from '#lib/kit/audio';
import { isRun, type Stand } from '#lib/visit/street/buildings/stands';

/** The places of the walk with a sound of their own. */
export const LOCALES = ['station', 'street', 'cafe', 'passage', 'run', 'roof', 'safehouse', 'city'] as const;
export type Locale = (typeof LOCALES)[number];

/** Each locale's sources: a bed and how much of it. */
const MIX: Record<Locale, readonly (readonly [BedId, number])[]> = {
    // the train and its platform, the gates and stairs: the PA, brakes, a little traffic above
    station: [
        ['station', 1],
        ['traffic', 0.3]
    ],
    // out in the neon: the crowd, the tubes, the road
    street: [
        ['street', 1],
        ['traffic', 0.5]
    ],
    // the espresso bar: the street through glass, and a grinder's hum
    cafe: [
        ['street', 0.45],
        ['fan', 1],
        ['hopper', 1]
    ],
    // the alleys and the covered ways: muffled, dripping
    passage: [
        ['passage', 1],
        ['drip', 1],
        ['street', 0.15]
    ],
    // running the chase: the street at full, the wind in your ears
    run: [
        ['street', 0.8],
        ['wind', 0.4]
    ],
    // the roof of the falling train, and the fall: wind, nothing else
    roof: [['wind', 1]],
    // the safehouse: a held breath
    safehouse: [
        ['hush', 1],
        ['drip', 0.6]
    ],
    // the city of towers
    city: [
        ['towers', 1],
        ['wind', 0.4]
    ]
};

/** The stands of the street, and where each belongs. */
const OF_STAND: Partial<Record<Stand, Locale>> = {
    carriage: 'station',
    doorway: 'station',
    platform: 'station',
    gates: 'station',
    stairtop: 'station',
    cafe: 'cafe',
    lane1: 'passage',
    alley: 'passage',
    backalley: 'passage',
    lane2: 'passage',
    falling: 'roof'
};
/** Looked up by where the story says you stand, which is any place's spot: free text, so a map. */
const STAND_LOCALES: ReadonlyMap<string, Locale> = new Map(Object.entries(OF_STAND).flatMap(([stand, locale]) => (locale ? [[stand, locale] as const] : [])));

/** The locale of where you stand (a station of the street, a leg of the chase, or one of another place). */
export const localeOf = (place: string, station: string | number | undefined): Locale => {
    if (place === 'safehouse') return 'safehouse';
    if (typeof station === 'string') {
        if (station === 'run:train') return 'roof';
        if (isRun(station)) return 'run';
        return STAND_LOCALES.get(station) ?? 'street';
    }
    return 'street';
};

/** The mix of a locale. */
export const streetRoom = (locale: Locale): Room =>
    MIX[locale].map(([bed, scale]) => ({
        // one voice a bed, so a bed that two places share carries on across the step between them
        id: `bed:${bed}`,
        gain: BEDS[bed].level * scale,
        pan: 0,
        sound: { bed }
    }));
