/**
 * The chase (TUTORIAL 16.2): out of FOUR NINES, the street coming alive behind you, you run for the
 * shut end by typing `cd <way>`. Seven legs: down the street; off it to the left, through the
 * buildings into the quarter behind (the covered shopping street, the arches under the line) to
 * the alley at the foot of a climb; up onto the roofs (`roofs.ts`) and across them; off the last
 * onto the train as it comes off its rail over the arches, up it, through to the station; and down from the
 * station to the barrier before the shutter (`CHASE_EDGE`), where `cd shutter` takes you off
 * the drop (`fall.ts`). Each leg offers a few ways, each its own path, all coming out where the next leg
 * begins; a prize won in FOUR NINES opens a way of its own (`tools`). Points are `[u, s]` on the
 * street's grid, with a lift for the feet over the street's (over a counter, up a stair). Pure.
 */
import { tableOf } from '#lib/core/data/table';
import { FLOOR, GATE, RAIL, STANDS, STREET_FEET, WIDER } from '#lib/visit/street/layout';
import { GANTRY, GIRDER } from '#lib/visit/street/town/quarter';
import { ALLEY } from '#lib/visit/street/buildings/chase-alley';
import { CABLE, ESCAPE, HATCH, LADDER, LANES, onRoof, PIPE, ROOFS, SHED, SPREAD, STOREY, UNIT } from '#lib/visit/street/buildings/roofs';
import { between, CONCOURSE, FENCE, GATE_TOP, GATES, STATION_FEET } from '#lib/visit/street/rail/station';
import { OFF_CAR, TRAIN, TRAIN_DECK, TRAIN_FLOOR, WRECK } from './train';

/** A point of a way: across, along, and how far the feet are lifted there. */
export type Mark = readonly [u: number, s: number, lift?: number];

/** A prize won in FOUR NINES that opens a way of its own. */
export type Prize = 'keychain' | 'globe' | 'stickers' | 'strip' | 'token';

/** A way only a prize opens: what you must carry, its points, what is noticed and what it does. */
type Tool = {
    needs: Prize;
    via: readonly Mark[];
    /** Said when the way is offered. */
    offer: string;
    /** Said as you take it. */
    used: string;
};

/** Every way of the chase, by the word you type after `cd` (a prize's tool opens one too). */
export const CHASE_WAYS = [
    'awnings',
    'crossing',
    'wires',
    'stall',
    'lanterns',
    'club',
    'swing',
    'shotengai',
    'arches',
    'alley',
    'escape',
    'pipe',
    'gap',
    'ledge',
    'cable',
    'train',
    'gantry',
    'door',
    'stairs',
    'fence',
    'gates'
] as const;
export type ChaseWay = (typeof CHASE_WAYS)[number];

/** Whether what was typed after `cd` is one of the chase's ways. */
export const isChaseWay = (word: string): word is ChaseWay => (CHASE_WAYS as readonly string[]).includes(word);

/** Every word a leg answers to: its ways, then the ways its prizes open. */
export const wordsOf = (leg: Leg): ChaseWay[] => [...Object.keys(leg.ways), ...Object.keys(leg.tools ?? {})].filter(isChaseWay);

/** The ways a leg offers on foot, in the order they are listed. */
export const waysOf = (leg: Leg): ChaseWay[] => Object.keys(leg.ways).filter(isChaseWay);

export type Leg = {
    /** The beat it is played at. */
    id: 'chase1' | 'chase2' | 'chase3' | 'chase4' | 'chase5' | 'chase6' | 'chase7';
    from: Mark;
    to: Mark;
    /** Its ways, by the word you type after `cd`, each through its own points. */
    ways: Readonly<Partial<Record<ChaseWay, readonly Mark[]>>>;
    /** Ways a prize opens, by their word. */
    tools?: Readonly<Partial<Record<ChaseWay, Tool>>>;
    /** Seconds before its ways are offered (the wreck coming down). */
    waits?: number;
};

/** The lift of the feet standing on the platform (and in the train at it). */
const UP = STATION_FEET.platform[1] - STREET_FEET;

/** Where the chase ends: on the road before the barrier, the shutter ahead. */
export const CHASE_EDGE: Mark = [0, GATE.s + 7];

/**
 * Where leg 3 comes out, in the quarter behind the street: across the yard and round into the
 * canyon between the city's wall and the tallest of the roofs, at the foot of the climb.
 */
export const CLIMB_FOOT: Mark = [-90.3 - WIDER, 47.5 + SPREAD];

/** Across the yard behind the shops to the canyon: between the third roof and the other two. */
const YARD = ALLEY.s;

/** The lift of the feet on the roof of the one climbed, and of the other two. */
const [HIGH, LOW] = [onRoof(ROOFS.climbed), onRoof(ROOFS.edge)];

/** Where leg 4 comes out, on the roof of the one climbed, facing back across the quarter. */
const ROOF_TOP: Mark = [-85.5 - WIDER, 57 + SPREAD, HIGH];

/** Where leg 5 comes out: the edge of the third's roof, over the arches, the line below. */
const ROOF_EDGE: Mark = [-70 - WIDER, 37.7, LOW];

/** Where on the wrecked car's roof (`back` from its back end) you run to before it gives way. */
const ROOF_DWELL = 28;

/** The lift of the feet on a landing of the fire escape, `floor` storeys up. */
const landing = (floor: number) => FLOOR + floor * STOREY + 0.35 - STREET_FEET;

/** Down the lane behind the row: between the buildings' backs and the shops'. */
const LANE = -30.2 - WIDER;

/** Through the buildings by the station, just short of the line's tunnel: out onto the platform past the gates. */
const BACKSTAGE = 22.6;

/** A point so far across behind the left-hand row, which moved out as the street widened. */
const out = (u: number) => u - WIDER;

/** On the platform, at the train's door, between the gates and the train. */
const PLATFORM: Mark = [between(1), CONCOURSE, UP];

/**
 * A point on the aisle of the wrecked front car, `back` units from its back end toward its
 * nose, as it lies once down: `[u, s, lift]`.
 */
export const inWreck = (back: number): Mark => {
    const [cos, sin] = [Math.cos(WRECK.angle), Math.sin(WRECK.angle)];
    const feet = TRAIN_DECK + 0.35 - TRAIN_FLOOR;
    const u = WRECK.pivot - back * cos - feet * sin;
    const y = TRAIN_FLOOR - back * sin + feet * cos;
    return [u, RAIL.s, y - STREET_FEET];
};

/** A point on the roof of the wrecked front car, `back` units from its back end, as it lies once down. */
export const onWreckRoof = (back: number): Mark => {
    const [cos, sin] = [Math.cos(WRECK.angle), Math.sin(WRECK.angle)];
    const feet = TRAIN.high + 0.35;
    const u = WRECK.pivot - back * cos - feet * sin;
    const y = TRAIN_FLOOR - back * sin + feet * cos;
    return [u, RAIL.s, y - STREET_FEET];
};

const [STAIRTOP, STAIRFOOT] = [STATION_FEET.stairtop, STATION_FEET.stairfoot].map(([u, y, s]): Mark => [u, s, y - STREET_FEET]);

export const LEGS: readonly Leg[] = [
    {
        id: 'chase1',
        from: [0, STANDS.out],
        to: [0, 84],
        ways: {
            awnings: [
                [-11, 258],
                [-11.25, 92]
            ],
            crossing: [
                [2.5, 240],
                [-1, 100]
            ],
            // along the right-hand pavement, under the tentacle slung over it (`duck.ts`)
            wires: [
                [11.5, 258],
                [11.6, 246],
                [11.6, 232],
                [11.75, 92]
            ]
        }
    },
    {
        id: 'chase2',
        from: [0, 84],
        to: [-2, 64],
        ways: {
            // along the noodle stall, under the lip of its awning, behind its customers
            stall: [
                [2.25 + WIDER, 73],
                [2.25 + WIDER, 68],
                [1, 66]
            ],
            lanterns: [[-1.5, 76]],
            // along the left-hand pavement, under the club's sign
            club: [
                [-6.5 - WIDER, 78],
                [-6.75 - WIDER, 68]
            ]
        },
        tools: {
            swing: {
                needs: 'keychain',
                // up, over the stall's awning, and down past it
                via: [
                    [2, 80, 3],
                    [4.5 + WIDER, 76, 11.5],
                    [6 + WIDER, 72, 12.5],
                    [4.5 + WIDER, 69, 11.5],
                    [2, 66.5, 3]
                ],
                offer: "the wires sag low over the stall. your FOUR NINES keychain's neon ring would hook one.",
                used: "you hook the keychain's ring over a wire and swing, over the stall and down."
            }
        }
    },
    {
        id: 'chase3',
        from: [-2, 64],
        to: CLIMB_FOOT,
        ways: {
            // through the covered way in the buildings, down the covered shopping street, and round
            // its last shop into the alley
            shotengai: [
                [out(-9), 65],
                [out(-31), 65],
                [out(-42), 62],
                [out(-42), 44],
                [out(-43), 37.5],
                [out(-57), 38.6],
                [out(-59), YARD],
                [out(-90.5), YARD]
            ],
            // through the passage, down the back lane, along the bars in the arches, and up the alley
            arches: [
                [out(-6), 49.5],
                [out(-9), 49],
                [LANE, 49],
                [LANE, 38],
                [out(-50), 37],
                [out(-57), 38.6],
                [out(-59), YARD],
                [out(-90.5), YARD]
            ]
        },
        tools: {
            alley: {
                needs: 'stickers',
                via: [
                    [out(-9), 57],
                    [LANE, 57],
                    [out(-42), 52],
                    [out(-54), 49],
                    [out(-58), 47],
                    [out(-59), YARD],
                    [out(-90.5), YARD]
                ],
                offer: 'a camera watches the shutter across the narrow alley. you have a sheet of SMILE! stickers.',
                used: 'a SMILE! sticker over its lens: it sees a cute face, and the shutter lets you by.'
            }
        }
    },
    {
        id: 'chase4',
        from: CLIMB_FOOT,
        to: ROOF_TOP,
        ways: {
            // up the fire escape in the canyon: the ladder to its first landing, then the stairs, a
            // flight a storey, the last of them to the roof, and over its edge, the quarter opening out ahead
            escape: [
                [LADDER.u, LADDER.s + LADDER.stand, 0],
                [LADDER.u, LADDER.s + LADDER.stand, landing(1)],
                [LANES.outer, ESCAPE.s1 - 3, landing(1)],
                [LANES.inner, ESCAPE.s1 - 2.6, landing(1)],
                [LANES.inner, ESCAPE.s0 + 3, landing(2)],
                [LANES.outer, ESCAPE.s0 + 2.6, landing(2)],
                [LANES.outer, ESCAPE.s1 - 3, landing(3)],
                [LANES.inner, ESCAPE.s1 - 2.6, landing(3)],
                [ESCAPE.face - 1, ESCAPE.s0 + 3, HIGH - 1],
                [ROOFS.climbed.u0 + 0.9, ESCAPE.s0 + 3, HIGH]
            ],
            // to the corner at the canyon's mouth, hand over hand up the drainpipe, and over the edge
            pipe: [
                [PIPE.u - 1.2, PIPE.s - 0.6, 0],
                [PIPE.u - 0.7, PIPE.s - 0.6, HIGH - 1],
                [ROOFS.climbed.u0 + 0.8, ROOFS.climbed.s0 + 0.9, HIGH]
            ]
        }
    },
    {
        id: 'chase5',
        from: ROOF_TOP,
        to: ROOF_EDGE,
        ways: {
            // onto the unit on the roof, a leap off it over the gap and down to the next roof, along
            // it, over the gap to the third, and along it to its edge over the arches
            gap: [
                [UNIT.u0 - 0.9, (UNIT.s0 + UNIT.s1) / 2, HIGH],
                [(UNIT.u0 + UNIT.u1) / 2, (UNIT.s0 + UNIT.s1) / 2, HIGH + UNIT.high],
                [ROOFS.next.u0 + 2.5, 51 + SPREAD, LOW],
                [ROOFS.next.u0 + 4, ROOFS.next.s0 + 1.2, LOW],
                [ROOFS.next.u0 + 4, ROOFS.edge.s1 - 1.2, LOW]
            ],
            // to the near edge, and down over the gap onto the third's roof
            ledge: [
                [ROOFS.climbed.u0 + 5, ROOFS.climbed.s0 + 1.2, HIGH],
                [ROOFS.climbed.u0 + 5, ROOFS.edge.s1 - 1.5, LOW]
            ]
        },
        tools: {
            cable: {
                needs: 'keychain',
                // to the mast, up onto the cable, down it over the next roof, off it onto the third
                via: [
                    [CABLE.from[0] + 0.8, CABLE.from[1] - 0.7, HIGH],
                    [CABLE.from[0] + 0.4, CABLE.from[1] - 0.4, HIGH + 1.5],
                    [CABLE.to[0] - 1.9, CABLE.to[1] + 2.2, LOW + 2],
                    [CABLE.to[0] - 1.5, CABLE.to[1] + 1.4, LOW]
                ],
                offer: "a cable runs from the mast down over the next roof. your FOUR NINES keychain's neon ring would ride it.",
                used: 'you hook the ring over the cable and ride it down, over the gap, over the roof beyond.'
            }
        }
    },
    {
        id: 'chase6',
        from: ROOF_EDGE,
        to: PLATFORM,
        // its ways are offered as the train brakes over the arches, which are going: you leap onto
        // it and run up it as it comes down
        waits: WRECK.arrive - 0.2,
        ways: {
            // off the edge onto the front car's roof; it gives way and you drop through into the
            // aisle; up it as the car slides back into the pit, and off its back end before it is
            // gone, across the opening gap into the second car, and out at the platform
            train: [
                [out(-70.3), 37.3, LOW],
                onWreckRoof(42),
                // along the roof: the one that follows leaps on, and only then does it give way
                onWreckRoof(ROOF_DWELL),
                inWreck(ROOF_DWELL - 1),
                inWreck(OFF_CAR.back),
                [WRECK.pivot + OFF_CAR.land, RAIL.s, UP],
                [out(-6.5), RAIL.s, UP],
                [out(-6.5), 25, UP]
            ],
            // along the roof, down onto the shed, down to the ground, under the back of the car to the
            // foot of the steel stair on the backs of the buildings, up it, under the girder fallen
            // across its landing, and through to the platform
            gantry: [
                [ROOFS.edge.u1 - 1.5, 38.2, LOW],
                [SHED.u0 + 2, 38, FLOOR + SHED.high + 0.35 - STREET_FEET],
                [SHED.u1 + 2.2, 37.8, 0],
                [out(-40), 37.5],
                [out(-29), 36.5],
                [out(-27.5), 30],
                [out(-28), BACKSTAGE + 0.6],
                [GANTRY.foot[0] - 1.5, BACKSTAGE + 0.6],
                [GANTRY.foot[0] - 1.5, GANTRY.foot[1]],
                [GANTRY.foot[0], GANTRY.foot[1]],
                [GANTRY.top[0], GANTRY.top[1], UP],
                [out(-25.5), BACKSTAGE, UP],
                [GIRDER.u - 2.4, BACKSTAGE, UP],
                [GIRDER.u + 3.4, BACKSTAGE, UP],
                [out(-11), BACKSTAGE, UP]
            ]
        },
        tools: {
            door: {
                needs: 'strip',
                // along the roof to the hatch, down through it, down the stair inside, out at the east
                // door, under the line, in at the service door and up inside the building
                via: [
                    [HATCH.u1 + 1.2, (HATCH.s0 + HATCH.s1) / 2, LOW],
                    [HATCH.u1 - 0.5, (HATCH.s0 + HATCH.s1) / 2, LOW - STOREY * 0.9],
                    [ROOFS.edge.u1 - 3, (HATCH.s0 + HATCH.s1) / 2, 0],
                    [ROOFS.edge.u1 + 1.2, 40, 0],
                    [out(-48), 38.5],
                    [out(-29), 39],
                    [out(-25), 39],
                    [out(-22), 33],
                    [out(-24), BACKSTAGE],
                    [out(-13), BACKSTAGE, UP],
                    [out(-11), BACKSTAGE, UP]
                ],
                offer: 'a hatch in the roof, a face scanner beside it. you have four frames of your own face.',
                used: 'you hold the strip up to the scanner. the hatch lets you in as yourself.'
            }
        }
    },
    {
        id: 'chase7',
        from: PLATFORM,
        to: CHASE_EDGE,
        ways: {
            // up to a ticket gate, a vault onto its top, off its far end toward the stairs, and down them
            stairs: [
                [GATES.units[1], GATES.s + GATES.long + 1.15, UP],
                [GATES.units[1], GATES.s, UP + GATE_TOP],
                [FENCE.u0 - 0.9, GATES.s - GATES.long - 0.35, UP],
                STAIRTOP,
                STAIRFOOT
            ],
            // along the platform to the fence at its back, a vault over it, and the drop to the road
            fence: [
                [-1.5, CONCOURSE, UP],
                [0, FENCE.s + 1.45, UP],
                [0, FENCE.s - 0.25, UP + FENCE.top + 0.15],
                [0, 13, 0]
            ]
        },
        tools: {
            gates: {
                needs: 'token',
                via: [[between(0), CONCOURSE, UP], [between(0), GATES.s, UP], STAIRTOP, STAIRFOOT],
                offer: 'the ticket gates are still lit. you have a token.',
                used: 'you feed the gate a token. it opens for you.'
            }
        }
    }
];

/** The points of every way, from its leg's start, through its own, to its end. */
export const RUNS: Readonly<Record<ChaseWay, readonly Mark[]>> = tableOf(CHASE_WAYS, (word) => {
    for (const leg of LEGS) {
        const via = leg.ways[word] ?? leg.tools?.[word]?.via;
        if (via) return [leg.from, ...via, leg.to];
    }
    throw new Error(`no leg has the way ${word}`);
});

/**
 * How fast the world runs, against the clock on the wall: while you choose a way (slow, so the
 * moment can be taken in and the ways aimed at), and running up the train as it comes down
 * (slow enough to see the car tip under you). Never slowed under reduced motion.
 */
export const PACE = { choosing: 0.2, wreck: 0.45 } as const;

/** The way up the car as it falls. */
export const WRECK_WAY = 'train';

/** Running: units a second (walking is 20). */
export const RUN_PACE = 32;

/** How long a leg waits for a way before the city catches you and throws you on (none under reduced motion). */
export const LEG_SECONDS = 16;

/** When it catches you: how long you stand, struck, before you are thrown on. */
export const STRUCK_SECONDS = 0.9;

/** How long the way named `word` takes to run, at a run. */

/** The leg played at `beat`, if it is one. */
export const legOf = (beat: string | undefined) => LEGS.find((l) => l.id === beat);
