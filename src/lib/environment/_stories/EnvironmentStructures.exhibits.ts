/** Every voxel object of the environment layer, one at a time, placed by itself on the world's own grid. Each story's controls are the object's own props and channels. */
import { controlsFor, rgbOf, hexOf, type Control, type Values } from '#lib/_storybook/stage/controls';
import { objectCellsExhibit, objectExhibit, type ObjectShows } from '#lib/_storybook/stage/structures';
import type { Exhibit } from '#lib/_storybook/stage/plinth';
import { rng } from '#lib/core/data/rng';
import type { Spot } from '#lib/engine/effects/light/spotlights';
import { putter, type Put, type Style } from '#lib/engine/voxels/facade';
import { Blocks, type Block } from '#lib/engine/voxels/town';
import { Bracket, Frontage, Lamp, LanternString, PaperLantern, Pavement, Road, Stall, Surroundings, VendingMachine, Wire, at, tune } from '#lib/environment';

const own = controlsFor('class');
const num = (v: Values, name: string) => Number(v[name]);
const flag = (v: Values, name: string) => v[name] === true;
const side = (v: Values) => (num(v, 'side') < 0 ? -1 : 1);

/** The cubes of an object laid by `lay` on a `Put` whose light swells with height. */
const cubes = (lay: (put: Put, blocks: Blocks) => void): Block[] => {
    const blocks = new Blocks();
    lay(putter(blocks, 0.5, 12, 0), blocks);
    return blocks.out;
};

const sideControl = (thing: string, doc: string): Control => own.select('side', '1', ['1', '-1'], doc, { on: `${thing} constructor { side }` });
const thinControl = (thing: string): Control => own.number('thin', 0.375, [0.125, 1, 0.125], 'The size of one cube of it.', { on: `${thing} constructor { thin }` });

const shows = (thing: string, controls: readonly Control[]): ObjectShows => ({ thing, controls });

// --- A building, dressed from its style --------------------------------------------------------

const BUILDING = {
    seed: 11,
    storeys: 8,
    width: 15,
    depth: 15,
    window: 4,
    pier: 2,
    setback: 0,
    shop: 'glass',
    bands: true,
    balconies: false,
    fireEscape: true,
    pipe: true,
    neon: true,
    tank: true,
    antenna: true,
    dish: false
} as const;

const frontageControls: readonly Control[] = [
    sideControl('Frontage', 'Which side of its street it stands on.'),
    own.number('width', BUILDING.width, [6, 40, 1], 'How far it runs along the street.', { on: 'Frontage constructor { span }' }),
    own.number('storeys', BUILDING.storeys, [2, 20, 1], 'How many storeys it has.', { on: 'Frontage constructor { storeys }' }),
    own.number('depth', BUILDING.depth, [6, 40, 1], 'How deep it is, back from its front.', { on: 'Frontage constructor { depth }' }),
    own.number('seed', BUILDING.seed, [1, 99, 1], 'Which of its random details it has: no two seeds alike.', { on: 'Frontage constructor { seed }' }),
    own.number('window', BUILDING.window, [3, 6, 1], 'Windows in a bay, in fine cubes.', { on: 'Frontage constructor { style.window }' }),
    own.number('pier', BUILDING.pier, [2, 4, 1], 'The pier between bays.', { on: 'Frontage constructor { style.pier }' }),
    own.number('setback', BUILDING.setback, [0, 20, 1], 'The storey from which the front steps back; 0 for none.', { on: 'Frontage constructor { style.setback }' }),
    own.select('shop', BUILDING.shop, ['glass', 'shutter'], 'What the ground floor is.', { on: 'Frontage constructor { style.shop }' }),
    own.boolean('bands', BUILDING.bands, 'Paler bands at each floor.', { on: 'Frontage constructor { style.bands }' }),
    own.boolean('balconies', BUILDING.balconies, 'Balconies on the front.', { on: 'Frontage constructor { style.balconies }' }),
    own.boolean('fireEscape', BUILDING.fireEscape, 'A fire escape down the front.', { on: 'Frontage constructor { style.fireEscape }' }),
    own.boolean('pipe', BUILDING.pipe, 'A drainpipe down one edge.', { on: 'Frontage constructor { style.pipe }' }),
    own.boolean('neon', BUILDING.neon, 'Neon tubes up an edge and along the first floor.', { on: 'Frontage constructor { style.neon }' }),
    own.boolean('tank', BUILDING.tank, 'A tank on the roof.', { on: 'Frontage constructor { style.tank }' }),
    own.boolean('antenna', BUILDING.antenna, 'An antenna on the roof.', { on: 'Frontage constructor { style.antenna }' }),
    own.boolean('dish', BUILDING.dish, 'A dish on the roof.', { on: 'Frontage constructor { style.dish }' })
];

const styleOf = (v: Values): Style => ({
    window: num(v, 'window'),
    pier: num(v, 'pier'),
    bands: flag(v, 'bands'),
    balconies: flag(v, 'balconies'),
    fireEscape: flag(v, 'fireEscape'),
    pipe: flag(v, 'pipe'),
    setback: num(v, 'setback') || undefined,
    shop: v.shop === 'shutter' ? 'shutter' : 'glass',
    neon: flag(v, 'neon'),
    tank: flag(v, 'tank'),
    antenna: flag(v, 'antenna'),
    dish: flag(v, 'dish')
});

// --- A lamp, lighting a road -------------------------------------------------------------------

const lampControls: readonly Control[] = [
    own.number('radius', 14, [2, 30, 1], 'How far its light reaches.', { on: 'Lamp constructor { radius }' }),
    own.color('colour', hexOf([1, 0.62, 0.3]), 'The colour of its light.', { on: 'Lamp.tint(colour)', live: true }),
    own.number('breathRate', 0.5, [0, 2, 0.05], 'Times a second its light breathes; 0 for steady.', { on: 'Lamp constructor { breath.rate }', live: true }),
    own.number('breathLow', 0.6, [0, 1, 0.05], 'The least it breathes down to, as a share of its reach.', { on: 'Lamp constructor { breath.low }', live: true }),
    own.number('intensity', 1, [0, 1, 0.05], 'The channel `intensity`: 0 dark to 1 full.', { on: "tune(lamp, 'intensity', value)", live: true }),
    own.boolean('on', true, 'Whether it is switched on.', { on: 'Lamp.set(on)', live: true })
];

/** The light of a lamp hung over the road, as it is at `time`. */
const burning = (v: Values, time: number): Spot[] => {
    const rate = num(v, 'breathRate');
    const lamp = new Lamp({ radius: num(v, 'radius'), colour: rgbOf(v.colour), breath: rate ? { rate, low: num(v, 'breathLow') } : undefined });
    lamp.place(at([0, 6, 12]));
    lamp.set(flag(v, 'on'));
    tune(lamp, 'intensity', num(v, 'intensity'));
    return [lamp.spot(time)];
};

export const environmentStructures: readonly Exhibit[] = [
    objectExhibit(
        'environment-stall',
        'Environment: a food stall',
        shows('Stall', [
            sideControl('Stall', 'Which way it faces; its back is against a wall that way.'),
            own.number('long', 12, [4, 30, 1], 'How far it runs along the third axis.', { on: 'Stall constructor { long }' })
        ]),
        (v) =>
            cubes((put) => {
                const stall = new Stall({ side: side(v), long: num(v, 'long') });
                stall.place(at([8 * side(v), 0, 0]));
                stall.emit(put);
            })
    ),
    objectExhibit(
        'environment-vending',
        'Environment: a vending machine',
        shows('VendingMachine', [sideControl('VendingMachine', 'Which way it faces; its back is against a wall that way.')]),
        (v) =>
            cubes((put) => {
                const machine = new VendingMachine({ side: side(v) });
                machine.place(at([4 * side(v), 0, 0]));
                machine.emit(put);
            })
    ),
    objectExhibit(
        'environment-road',
        'Environment: a road with a crossing',
        shows('Road', [
            own.number('reach', 10, [4, 24, 1], 'How far it reaches either side of its middle.', { on: 'Road constructor { reach }' }),
            own.number('long', 30, [10, 80, 1], 'How far it runs along the third axis.', { on: 'Road constructor { long }' }),
            own.number('crossingFrom', 10, [0, 80, 1], 'Where the crossing starts along the road.', { on: 'Road constructor { crossing[0] }' }),
            own.number('crossingTo', 16, [0, 80, 1], 'Where the crossing ends along the road.', { on: 'Road constructor { crossing[1] }' }),
            own.boolean('cover', true, 'A drain cover in the road.', { on: 'Road constructor { covers }' }),
            own.number('coverAlong', 5, [0, 80, 1], 'Where the cover is along the road.', { on: 'Road constructor { covers[0][0] }' }),
            own.number('coverAcross', 3, [-24, 24, 1], 'Where the cover is across the road.', { on: 'Road constructor { covers[0][1] }' })
        ]),
        (v) =>
            cubes((put) => {
                const road = new Road({
                    reach: num(v, 'reach'),
                    long: num(v, 'long'),
                    crossing: [num(v, 'crossingFrom'), num(v, 'crossingTo')],
                    covers: flag(v, 'cover') ? [[num(v, 'coverAlong'), num(v, 'coverAcross')]] : []
                });
                road.place(at([0, 0, 0]));
                road.emit(put);
            })
    ),
    objectExhibit(
        'environment-pavement',
        'Environment: a pavement',
        shows('Pavement', [
            sideControl('Pavement', 'Which way from the middle it lies.'),
            own.number('wall', 10, [4, 24, 1], 'The edge of the ground it lies against.', { on: 'Pavement constructor { wall }' }),
            own.number('wide', 4, [1, 12, 1], 'How wide it is, from the wall in.', { on: 'Pavement constructor { wide }' }),
            own.number('top', 1.5, [0.5, 4, 0.25], 'The height of its top.', { on: 'Pavement constructor { top }' }),
            own.number('from', 0, [0, 40, 1], 'Where it starts along the third axis.', { on: 'Pavement constructor { from }' }),
            own.number('to', 20, [1, 80, 1], 'Where it ends along the third axis.', { on: 'Pavement constructor { to }' })
        ]),
        (v) =>
            cubes((put) => {
                const walk = new Pavement({ wall: num(v, 'wall'), side: side(v), wide: num(v, 'wide'), top: num(v, 'top'), from: num(v, 'from'), to: num(v, 'to') });
                walk.place(at([0, 0, 0]));
                walk.emit(put);
            })
    ),
    objectExhibit(
        'environment-wire',
        'Environment: a wire slung across',
        shows('Wire', [
            own.number('span', 20, [4, 60, 1], 'How far it runs along the first axis.', { on: 'Wire constructor { span }' }),
            own.number('sag', 2, [0, 8, 0.25], 'How far it hangs at the middle.', { on: 'Wire constructor { sag }' }),
            own.number('skew', 0, [-20, 20, 1], 'How far its far end is along the third axis from its near one.', { on: 'Wire constructor { skew }' }),
            thinControl('Wire')
        ]),
        (v) =>
            cubes((put) => {
                const wire = new Wire({ span: num(v, 'span'), sag: num(v, 'sag'), skew: num(v, 'skew'), thin: num(v, 'thin') });
                wire.place(at([-num(v, 'span') / 2, 12, 0]));
                wire.emit(put);
            })
    ),
    objectExhibit('environment-lantern', 'Environment: a paper lantern', shows('PaperLantern', [thinControl('PaperLantern')]), (v) =>
        cubes((put) => {
            const lantern = new PaperLantern({ thin: num(v, 'thin') });
            lantern.place(at([0, 4, 0]));
            lantern.emit(put);
        })
    ),
    objectExhibit(
        'environment-lantern-string',
        'Environment: a string of lanterns',
        shows('LanternString', [
            own.number('span', 24, [6, 60, 1], 'How far it runs along the first axis.', { on: 'LanternString constructor { span }' }),
            own.number('sag', 1.5, [0, 8, 0.25], 'How far the string hangs at its middle.', { on: 'LanternString constructor { sag }' }),
            own.number('every', 4, [2, 12, 1], 'The gap between lanterns.', { on: 'LanternString constructor { every }' }),
            own.number('inset', 3, [0, 12, 1], 'How far in from each end the first and last hang.', { on: 'LanternString constructor { inset }' }),
            thinControl('LanternString')
        ]),
        (v) =>
            cubes((put) => {
                const strung = new LanternString({ span: num(v, 'span'), sag: num(v, 'sag'), every: num(v, 'every'), inset: num(v, 'inset'), thin: num(v, 'thin') });
                strung.place(at([-num(v, 'span') / 2, 10, 0]));
                strung.emit(put, () => put);
            })
    ),
    objectExhibit(
        'environment-bracket',
        'Environment: a bracket',
        shows('Bracket', [
            sideControl('Bracket', 'Which way it reaches out from its wall.'),
            own.number('reach', 3, [1, 10, 0.5], 'How far above and below its middle the two arms are.', { on: 'Bracket constructor { reach }' })
        ]),
        (v) =>
            cubes((put) => {
                const arms = new Bracket({ side: side(v), reach: num(v, 'reach') });
                arms.place(at([0, 6, 0]));
                arms.emit(put);
            })
    ),
    objectExhibit('environment-building', 'Environment: a building', shows('Frontage', frontageControls), (v) =>
        cubes((_put, blocks) => {
            const building = new Frontage({
                side: side(v),
                span: [0, num(v, 'width')],
                storeys: num(v, 'storeys'),
                depth: num(v, 'depth'),
                seed: num(v, 'seed'),
                style: styleOf(v)
            });
            building.place(at([10 * side(v), 0, 0]));
            building.emit(blocks);
        })
    ),
    objectExhibit(
        'environment-lamp',
        'Environment: a lamp',
        shows('Lamp', lampControls),
        () =>
            cubes((put) => {
                const road = new Road({ reach: 10, long: 30, crossing: [10, 16], covers: [] });
                road.place(at([0, 0, 0]));
                road.emit(put);
            }),
        burning
    ),
    objectCellsExhibit(
        'environment-surroundings',
        'Environment: the country round a place',
        shows('Surroundings', [
            own.number('radius', 40, [10, 120, 5], 'Nothing grows nearer the middle than this.', { on: 'Surroundings constructor { radius }' }),
            own.number('seed', 7, [1, 99, 1], 'The random numbers it grows from: `cells(random)` is given a seeded generator.', { on: 'Surroundings.cells(random)' })
        ]),
        (v) => {
            const country = new Surroundings({ radius: num(v, 'radius') });
            country.place(at([0, 0, 0]));
            return country.cells(rng(num(v, 'seed')));
        }
    )
];
