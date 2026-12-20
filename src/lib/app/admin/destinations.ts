/** Every place and stage of the visit, as the admin map draws them: read from the parts' own data. */
import { BEATS, type BeatId } from '#lib/visit/story';
import { STEPS } from '#lib/visit/breakin';
import { SPOTS as STREET_SPOTS } from '#lib/visit/street';
import { ARCADE_SPOTS, LESSONS } from '#lib/visit/arcade';
import { LANDMARKS, onFoot } from '#lib/visit/city/metropolis/index';
import { CHAPTERS } from '#lib/visit/city/hub';
import { WAVES } from '#lib/visit/blackout';
import { DESTINATIONS, locationPath } from '#lib/content/locations';
import type { Target } from '#lib/app/game/jump';

/**
 * A node's id is the path of its state in the machine tree (`core/machine/state-machine.ts`): machine id and state,
 * pair after pair, joined by `:`. A state name never holds a `:`.
 */
const OPENING = 'app:world:stages:opening:story';
const EXPLORE = 'app:world:stages:explore';
const FIGHT = 'app:world:stages:blackout:fight';
export const keys = {
    step: (step: string) => `app:boot:intrusion:${step}`,
    scan: 'app:scan',
    beat: (beat: string) => `${OPENING}:${beat}`,
    /** The street's and the arcade's rooms are machines of their own, one state per spot. */
    spot: (beat: string, spot: string) => `${OPENING}:${beat}:${beat === 'roam' ? 'street' : 'arcade'}:${spot}`,
    lesson: (id: string) => `${OPENING}:arcade:lessons:${id}`,
    chapter: (id: string) => `${EXPLORE}:chapter:${id}`,
    /** A landmark's own id reads `kind:name`: the colon becomes a dot in a state name. */
    city: (node: string) => `${EXPLORE}:city:${node.replace(':', '.')}`,
    section: (id: string) => `${EXPLORE}:section:${id}`,
    door: `${FIGHT}:door`,
    wave: (wave: number) => `${FIGHT}:fight:wave:${wave}`,
    review: `${FIGHT}:review`,
    cinematic: 'app:world:stages:cinematic'
};

export type Destination = {
    id: string;
    label: string;
    to: Target;
    /** Typed at the shell once there. */
    run?: string;
    /** Places and stages within this one. */
    within?: Destination[];
};

export type Part = { title: string; nodes: Destination[] };

/** Where each stretch of the opening begins: a new beat falls into the stretch it is added to. */
const STRETCHES: readonly [string, BeatId][] = [
    ['Street', 'ride'],
    ['The turn', 'stir'],
    ['Chase', 'chase1'],
    ['Fall', 'cliff'],
    ['Safehouse', 'safe'],
    ['The run', 'flee1']
];

const spotsIn = (beat: BeatId, spots: readonly string[]): Destination[] =>
    spots.map((spot) => ({
        id: keys.spot(beat, spot),
        label: spot,
        to: { at: 'beat', beat, spot }
    }));

const WITHIN: Partial<Record<BeatId, Destination[]>> = {
    roam: spotsIn('roam', STREET_SPOTS),
    arcade: [
        ...spotsIn('arcade', ARCADE_SPOTS),
        ...LESSONS.map((lesson): Destination => ({
            id: keys.lesson(lesson.id),
            label: `lesson: ${lesson.title}`,
            to: { at: 'beat', beat: 'arcade', lesson: lesson.id }
        }))
    ]
};

const beats = (): Part[] => {
    const parts: Part[] = [];
    for (const { id } of BEATS) {
        const title = STRETCHES.find(([, first]) => first === id)?.[0];
        if (title) parts.push({ title, nodes: [] });
        parts.at(-1)!.nodes.push({
            id: keys.beat(id),
            label: id,
            to: { at: 'beat', beat: id },
            within: WITHIN[id]
        });
    }
    return parts;
};

export const PARTS: readonly Part[] = [
    {
        title: 'Break-in',
        nodes: [
            // the last stage is the identity scan itself
            ...STEPS.slice(0, -1).map((stage): Destination => ({
                id: keys.step(stage),
                label: stage,
                to: { at: 'breakin', stage }
            })),
            { id: keys.scan, label: 'identity scan', to: { at: 'scan' } }
        ]
    },
    ...beats(),
    {
        title: 'City journey',
        nodes: CHAPTERS.map((chapter): Destination => ({
            id: keys.chapter(chapter.id),
            label: chapter.id,
            to: { at: 'city', node: chapter.from }
        }))
    },
    {
        title: 'City waypoints',
        nodes: LANDMARKS.filter(onFoot).map((l): Destination => ({
            id: keys.city(l.id),
            label: `${l.kind === 'plaza' ? '' : `${l.kind} · `}${l.names[0]}`,
            to: { at: 'city', node: l.id }
        }))
    },
    {
        title: 'Sections',
        nodes: DESTINATIONS.map(({ id }): Destination => ({
            id: keys.section(id),
            label: id,
            to: { at: 'section', section: id },
            run: `cd ${locationPath(id)}`
        }))
    },
    {
        title: 'Endgame',
        nodes: [
            { id: keys.door, label: 'blackout: door', to: { at: 'blackout' } },
            ...WAVES.map((wave, i): Destination => ({
                id: keys.wave(i),
                label: `wave: ${wave.title.toLowerCase()}`,
                to: { at: 'blackout', wave: i }
            })),
            { id: keys.review, label: 'review', to: { at: 'blackout', wave: 'review' } },
            { id: keys.cinematic, label: 'arrival cinematic', to: { at: 'cinematic' } }
        ]
    }
];

/** A move from one chain of the map to another, and what makes it. */
export type Link = { from: string; to: string; how: string };

/** Where free play begins, and where the fight and the cinematic give you back to. */
const HARBOUR = keys.city('plaza:harbour');

/** What carries the visit into each stretch of the opening, from the end of the one before. */
const INTO: Record<string, string> = {
    Street: 'the scan grants an alias: the dive',
    'The turn': 'something notices',
    Chase: 'it sees you: run',
    Fall: 'the shutter at the end of the street',
    Safehouse: 'through the green portal',
    'The run': 'valgrind frees the safehouse'
};

export const LINKS: readonly Link[] = [
    ...PARTS.flatMap((part, i): Link[] => (INTO[part.title] ? [{ from: PARTS[i - 1].nodes.at(-1)!.id, to: part.nodes[0].id, how: INTO[part.title] }] : [])),
    { from: keys.beat('arrived'), to: HARBOUR, how: 'the opening is over' },
    ...CHAPTERS.map((chapter): Link => ({
        from: keys.chapter(chapter.id),
        to: keys.city(chapter.to),
        how: `solving ${chapter.id} opens the way there`
    })),
    ...LANDMARKS.filter((l) => onFoot(l) && l.section).map((l): Link => ({
        from: keys.city(l.id),
        to: keys.section(l.section!),
        how: `enter, at the ${l.section} door`
    })),
    { from: HARBOUR, to: keys.door, how: 'blackout, from anywhere in free play' },
    { from: keys.review, to: HARBOUR, how: 'leaving the fight' },
    { from: keys.cinematic, to: HARBOUR, how: 'the cinematic ends' }
];

/** Every destination in the order of the visit, for back and next. */
export const ALL: readonly Destination[] = PARTS.flatMap((part) => part.nodes.flatMap((node) => [node, ...(node.within ?? [])]));

/** Where the visitor is now, as the machines have it. */
export type Now = {
    app: string;
    stage: string | undefined;
    /** The break-in's step. */
    breakin: string;
    beat: string | undefined;
    /** The prompt's path while exploring the street or arcade: its last part is the spot. */
    cwd: string | undefined;
    /** The realm landed in. */
    realm: string;
    /** The landmark of the city stood at. */
    node: string | undefined;
    fight: { phase: string; wave: number };
};

/** The destination that is where the visitor is, if any. */
export const here = (now: Now): string | undefined => {
    if (now.app === 'scan') return keys.scan;
    if (now.app === 'boot' || now.app === 'loadingScan') return now.breakin === 'biometric' ? keys.scan : keys.step(now.breakin);
    if (now.app !== 'world') return undefined;
    if (now.stage === 'cinematic') return keys.cinematic;
    if (now.stage === 'blackout') {
        const { phase, wave } = now.fight;
        return phase === 'door' ? keys.door : phase === 'review' ? keys.review : keys.wave(wave);
    }
    if (now.beat) {
        const spot = keys.spot(now.beat, now.cwd?.split('/').at(-1) ?? '');
        return ALL.some((d) => d.id === spot) ? spot : keys.beat(now.beat);
    }
    if (now.realm && now.realm !== 'hub') return keys.section(now.realm);
    return now.node && keys.city(now.node);
};
