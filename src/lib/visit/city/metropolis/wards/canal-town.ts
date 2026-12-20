/**
 * The Canals in the city's voxel look (`docs/PLAN.md` 1b): where the log runs. The bays of the
 * log and its consumers hang on the west front of a pumping house; to its `-z` stand low wharf
 * houses, each on a deck of its own with a channel of open water between, a footbridge across
 * each. The ways to its neighbours leave to `+z` and `+x`, so the wharves are on the other side.
 *
 * Laid on a grid of its own (`ward-kit.ts`): `u` east, `s` along `+z`. Pure.
 */
import { Frontage } from '#lib/environment';
import { rng } from '#lib/core/data/rng';
import { STOREY, styleOf, type Building } from '#lib/engine/voxels/facade';
import { Blocks, type Block } from '#lib/engine/voxels/town';
import { bayFront, deck, footbridge, hangBays, lampsBefore, wardGrid } from './ward-kit';

const GRID = wardGrid('canals');
export const CANAL_FRAME = GRID.frame;

/** How far the stand is stepped back from the wharves' front, so both channels' mouths fit a phone. */
const STAND_BACK = 40;

/**
 * Its measures, as the other wards'. `wharves` are the runs along `s` that stand on decks,
 * nearest the pumping house first: what lies between two of them is a channel.
 */
export const CANAL = {
    floor: 5.6,
    front: bayFront('canals'),
    hall: { s0: -27, s1: 27, depth: 33, storeys: 8 },
    row: { front: 6, depth: 24 },
    wharves: [
        { s0: -54, s1: -33, storeys: 3 },
        { s0: -84, s1: -63, storeys: 4 },
        { s0: -114, s1: -93, storeys: 2 }
    ],
    deck: { top: 5.6, piles: -8, before: 16 + STAND_BACK }
} as const;

/** The pumping house the bays hang on, and the wharf houses. */
export const CANAL_BUILDINGS: readonly Building[] = (() => {
    const random = rng(83);
    const { hall, row, wharves } = CANAL;
    const house: Building = {
        side: 1,
        s0: hall.s0,
        s1: hall.s1,
        storeys: hall.storeys,
        depth: hall.depth,
        seed: random(),
        style: {
            ...styleOf(random, hall.storeys),
            setback: undefined,
            balconies: false,
            fireEscape: false,
            pipe: true,
            shop: 'shutter',
            neon: true,
            tank: true,
            antenna: true
        }
    };
    return [
        house,
        ...wharves.map((w): Building => ({
            side: 1,
            s0: w.s0,
            s1: w.s1,
            storeys: w.storeys,
            depth: row.depth - Math.floor(random() * 3) * 3,
            seed: random(),
            style: { ...styleOf(random, w.storeys), shop: random() < 0.5 ? 'glass' : 'shutter' }
        }))
    ];
})();

const frontOf = (b: Building) => (b === CANAL_BUILDINGS[0] ? CANAL.front : CANAL.row.front);

/**
 * A deck under each wharf house, the water left open between them; the nearest runs on under the
 * pumping house's front, where the way in lands.
 */
const decks = (blocks: Blocks) => {
    const { row, deck: d, wharves } = CANAL;
    const [west, east] = [row.front - d.before, row.front + row.depth];
    wharves.forEach((w, i) => deck(blocks, { ...d, west, east, s0: w.s0, s1: i ? w.s1 : 12 }, 0.41 + i * 0.07));
};

/** A footbridge over each channel, from one wharf house's first floor to the next. */
const bridges = (blocks: Blocks) => {
    const { floor, row, wharves } = CANAL;
    wharves.slice(1).forEach((w, i) =>
        footbridge(blocks, {
            u0: row.front + 6,
            u1: row.front + 11,
            y: floor + STOREY,
            s0: w.s1 - 0.5,
            s1: wharves[i].s0 + 0.5,
            floor
        })
    );
};

const brackets = (blocks: Blocks) => hangBays(blocks, 'canals', CANAL.front, CANAL.floor, 0.83);
const lamps = (blocks: Blocks) => lampsBefore(blocks, CANAL_BUILDINGS.slice(1), CANAL.row.front, CANAL.floor);

/** Where you stand: out on the first wharf's deck, looking down `-z` at the channels' mouths. */
export const CANAL_STAND = CANAL_FRAME.at([CANAL.row.front - 10 - STAND_BACK, CANAL.floor, -33]);

/** What you look at: between the two channels, their mouths either side and the footbridges over. */
export const CANAL_LOOK = CANAL_FRAME.at([CANAL.row.front + 2, CANAL.floor + STOREY + 2, -78]);

/** The open water of both channels, from the deck's edge to the footbridges: the corners of it. */
export const channelCorners = () =>
    CANAL.wharves
        .slice(1)
        .flatMap((w, i) => [CANAL.row.front - 16, CANAL.row.front + 11].flatMap((u) => [w.s1, CANAL.wharves[i].s0].map((s) => CANAL_FRAME.at([u, CANAL.floor, s]))));

/** Every cube of the Canals, on its own grid. */
export const canalBlocks = (): Block[] => {
    const blocks = new Blocks({ origin: [0, CANAL.floor, 0] });
    for (const b of CANAL_BUILDINGS) Frontage.of(b, { floor: CANAL.floor, face: frontOf(b) }).emit(blocks);
    brackets(blocks);
    bridges(blocks);
    lamps(blocks);
    decks(blocks);
    return blocks.out;
};
