/**
 * The city's own lights, while it is calm: a few slow shafts swinging over its roofs, in the
 * colours of its signs (never the Watcher's red). Pure: a time in, the shafts out.
 */
import type { Rgb } from '#lib/content/locations';
import type { BeamShape } from '#lib/engine/effects/light/beam';
import type { WardId } from '#lib/sims/topology';
import { HEIGHTS, placeOf } from '#lib/visit/city/metropolis/nav/plan';

const FROM: readonly { ward: WardId; tint: Rgb; pace: number }[] = [
    { ward: 'edge', tint: [0.2, 0.8, 1], pace: 0.23 },
    { ward: 'service-row', tint: [1, 0.3, 0.75], pace: -0.17 },
    { ward: 'ledger-quarter', tint: [0.6, 0.4, 1], pace: 0.13 },
    { ward: 'derived-yards', tint: [1, 0.7, 0.25], pace: -0.29 }
];

export const SEARCHLIGHTS = FROM.length;

/** How long each shaft is, how wide at its end, and how bright. */
const SHAFT = { long: 420, radius: 26, power: 0.3 } as const;

/** Each shaft `time` seconds on: up from a ward's roof, swinging round it, leaning in and out. */
export const searchlightsAt = (time: number): BeamShape[] =>
    FROM.map(({ ward, tint, pace }, i) => {
        const [x, , z] = placeOf(ward).centre;
        const apex: [number, number, number] = [x, HEIGHTS[ward], z];
        const round = time * pace + i * 1.9;
        const lean = 0.45 + 0.25 * Math.sin(time * pace * 1.7 + i);
        const flat = Math.sin(lean) * SHAFT.long;
        return {
            // the cone's point is the lamp
            apex,
            tip: [apex[0] + Math.cos(round) * flat, apex[1] + Math.cos(lean) * SHAFT.long, apex[2] + Math.sin(round) * flat],
            radius: SHAFT.radius,
            power: SHAFT.power,
            tint
        };
    });
