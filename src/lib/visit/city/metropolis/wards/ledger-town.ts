/**
 * Ledger Quarter in the city's voxel look (`docs/PLAN.md` 1b): where the record is kept. Its
 * shards' bays hang on the west front of a tall archive, banded with a ledge course after
 * course, each laid on the last as entries are; to its `+z` a row of counting houses on a deck
 * over the water, lamps along their fronts. Its `-z` side stays open: the way down to the Canals
 * leaves there, and the Ledger Archive's door hangs out over the water to the west.
 *
 * Laid on a grid of its own (`ward-kit.ts`): `u` east, `s` along `+z`. Pure.
 */
import { Frontage } from '#lib/environment';
import { rng } from '#lib/core/data/rng';
import { box, FINE, putter, STOREY, styleOf, type Building } from '#lib/engine/voxels/facade';
import { Blocks, Material, type Block } from '#lib/engine/voxels/town';
import { bayFront, deck, hangBays, lampsBefore, rowOf, wardGrid } from './ward-kit';

const GRID = wardGrid('ledger-quarter');
export const LEDGER_FRAME = GRID.frame;

/** Its measures, as the other wards'; `course` is how many storeys each ledge of the archive is apart. */
export const LEDGER = {
    floor: 5.6,
    front: bayFront('ledger-quarter'),
    stack: { s0: -27, s1: 27, depth: 45, storeys: 20, setback: 17 },
    row: { front: 6, s0: 33, s1: 90, depth: 24 },
    deck: { top: 5.6, piles: -8, before: 16, s0: -14 },
    course: 2
} as const;

/** The archive the bays hang on, and the counting houses beside it, no two neighbours the same height. */
export const LEDGER_BUILDINGS: readonly Building[] = (() => {
    const random = rng(79);
    const { stack, row } = LEDGER;
    const archive: Building = {
        side: 1,
        s0: stack.s0,
        s1: stack.s1,
        storeys: stack.storeys,
        depth: stack.depth,
        seed: random(),
        style: {
            ...styleOf(random, stack.storeys),
            // tall narrow windows, all alike: shelves, not homes
            window: 3,
            pier: 3,
            bands: true,
            setback: stack.setback,
            balconies: false,
            fireEscape: false,
            shop: 'shutter',
            neon: true,
            antenna: true,
            tank: false,
            dish: true
        }
    };
    return [archive, ...rowOf(random, row, { low: 3, high: 7, again: 4 })];
})();

const frontOf = (b: Building) => (b === LEDGER_BUILDINGS[0] ? LEDGER.front : LEDGER.row.front);

/** The courses: a stone ledge standing out from the archive's front, a dark line under it. */
const courses = (blocks: Blocks) => {
    const { floor, front, course, stack } = LEDGER;
    const put = putter(blocks, 0.53, floor + stack.setback * STOREY, floor);
    for (let k = course; k < stack.setback; k += course) {
        const y = floor + k * STOREY;
        box(put, [front - 2 * FINE, front], [y - FINE, y], [stack.s0, stack.s1], Material.Stone);
        box(put, [front - FINE, front], [y - 2 * FINE, y - FINE], [stack.s0, stack.s1], Material.Trim);
    }
};

const brackets = (blocks: Blocks) => hangBays(blocks, 'ledger-quarter', LEDGER.front, LEDGER.floor, 0.79);
const lamps = (blocks: Blocks) => lampsBefore(blocks, LEDGER_BUILDINGS.slice(1), LEDGER.row.front, LEDGER.floor);

/** Where you stand: on the deck before the counting houses, looking along `-z` at the archive. */
export const LEDGER_STAND = LEDGER_FRAME.at([LEDGER.row.front - 10, LEDGER.floor, 36]);

/** Every cube of Ledger Quarter, on its own grid. */
export const ledgerBlocks = (): Block[] => {
    const blocks = new Blocks({ origin: [0, LEDGER.floor, 0] });
    for (const b of LEDGER_BUILDINGS) Frontage.of(b, { floor: LEDGER.floor, face: frontOf(b) }).emit(blocks);
    brackets(blocks);
    courses(blocks);
    lamps(blocks);
    const { row, deck: d } = LEDGER;
    const west = row.front - d.before;
    deck(blocks, { ...d, west, east: row.front + row.depth, s1: row.s1 }, 0.37);
    return blocks.out;
};
