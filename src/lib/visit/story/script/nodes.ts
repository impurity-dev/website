/**
 * The chase named step by step (plan 05, docs/machines/opening.md "The chase, node by node"): from
 * leaving FOUR NINES to the portal, each step has an ID, the handle plans, reviews and traces use. A
 * beat of the turn is one node; a leg of the chase is two, its run (`RUN-n`: what is thrown and who
 * comes for you, on the way chosen at the intersection before) and its intersection (`Xn-…`: the only
 * place a way is chosen); the fall is a node per leg of it. Pure data, read by tests and the trace.
 */
import type { BeatId } from '#lib/content/beats';
import { FALL_LEGS, LEGS } from '#lib/visit/street';

type NodeKind = 'beat' | 'run' | 'intersection' | 'fall';

/** One step: its ID, the beat it is played in, its kind, and (a run, an intersection, a leg of the fall) which. */
export type ChaseNode = { id: string; beat: BeatId; kind: NodeKind; leg?: string; what: string };

/** What each run is, by leg: the street, the stall, the alley, the climb, the roofs, the wreck, the station. */
const RUNS = ['street', 'stall', 'alley, quiet', 'ladder, stairs, roof, quiet', 'roofs', 'the wreck', 'station'] as const;
/** Each intersection's name. */
const CROSSINGS = ['CROSSING', 'STALL', 'SPLIT', 'CLIMB', 'GAP', 'TRAIN', 'STAIRS'] as const;
/** Each leg of the fall's ID. */
const FALLS: Readonly<Record<(typeof FALL_LEGS)[number]['id'], string>> = { edge: 'FALL-DOWN', chasm: 'FALL-HOP', maw: 'FALL-MAW' };

export const NODES: readonly ChaseNode[] = [
    { id: 'EXIT', beat: 'leave', kind: 'beat', what: 'back in the rain, the doors shut behind you' },
    { id: 'STARE', beat: 'stare', kind: 'beat', what: 'everyone stops and faces you' },
    { id: 'STIR', beat: 'stir', kind: 'beat', what: 'the beacon lights' },
    { id: 'NOTICE', beat: 'notice', kind: 'beat', what: 'WINSLOW comes apart' },
    { id: 'SEEN', beat: 'seen', kind: 'beat', what: 'the mouth opens over FOUR NINES' },
    { id: 'TURNED', beat: 'turned', kind: 'beat', what: 'the people turn into husks' },
    ...LEGS.flatMap((leg, i): ChaseNode[] => [
        { id: `RUN-${i + 1}`, beat: leg.id, kind: 'run', leg: leg.id, what: RUNS[i] },
        { id: `X${i + 1}-${CROSSINGS[i]}`, beat: leg.id, kind: 'intersection', leg: leg.id, what: `cd ${Object.keys(leg.ways).join(' | ')}` }
    ]),
    { id: 'SHUTTER-DOWN', beat: 'cliff', kind: 'beat', what: 'down to the shutter at the end of the street' },
    ...FALL_LEGS.map((leg): ChaseNode => ({ id: FALLS[leg.id], beat: 'fall', kind: 'fall', leg: leg.id, what: `the fall: ${leg.id}` })),
    { id: 'PORTAL', beat: 'through', kind: 'beat', what: 'a portal under you' }
];

/** The node of a leg of the chase: its run, or its intersection. */
export const legNode = (leg: string, kind: 'run' | 'intersection') => NODES.find((n) => n.leg === leg && n.kind === kind)?.id;

/**
 * Where the chase is in `beat`: before a leg's ways are offered, the end of its run (who comes for
 * you); with its ways offered, its intersection; off down a way, the next leg's run (the last leg's
 * leads to the shutter). Any other beat is its own node, if it has one.
 */
export const nodeAt = (beat: BeatId | undefined, { offered, running }: { offered: boolean; running: boolean }): string | undefined => {
    const leg = LEGS.findIndex((l) => l.id === beat);
    if (leg < 0) return NODES.find((n) => n.beat === beat)?.id;
    if (running) return leg + 1 < LEGS.length ? legNode(LEGS[leg + 1].id, 'run') : 'SHUTTER-DOWN';
    return legNode(LEGS[leg].id, offered ? 'intersection' : 'run');
};
