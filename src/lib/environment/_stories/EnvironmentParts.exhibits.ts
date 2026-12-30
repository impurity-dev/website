/** The parts a building is made of, and what is hung on and built from them, each alone: every story's controls are the object's own props. */
import type { Control, Values } from '#lib/_storybook/stage/controls';
import { objectExhibit } from '#lib/_storybook/stage/structures';
import type { Exhibit } from '#lib/_storybook/stage/plinth';
import { rng } from '#lib/core/data/rng';
import { styleOf, type Building } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import {
    AirConditioner,
    Alley,
    Plaza,
    Antenna,
    Balcony,
    Dish,
    Drainpipe,
    FireEscape,
    LampPost,
    Ledge,
    NeonTrim,
    Parapet,
    Planter,
    Rooftop,
    Row,
    SideWindows,
    Storefront,
    Wall,
    WallLine,
    WaterTank,
    WindowBays,
    at
} from '#lib/environment';
import { cubes, flag, num, own, shows, side, sideControl } from './EnvironmentKit.exhibits';

/** The wall an object is hung on: its own prop, so its controls are controls of the object. */
const wallControls = (thing: string): Control[] => [
    sideControl(thing, 'Which side of its street the wall is on.'),
    own.number('face', 10, [4, 24, 1], 'Where the wall’s line is, from the middle of the street.', { on: `${thing} constructor { wall.face }` }),
    own.number('setback', 0, [0, 12, 1], 'The storey from which the wall steps back; 0 for none.', { on: `${thing} constructor { wall.setback }` })
];
const wallOf = (v: Values) => new WallLine({ side: side(v), face: num(v, 'face'), setback: num(v, 'setback') || undefined });
const count = (name: string, value: number, range: [number, number], doc: string, thing: string, on = name) =>
    own.number(name, value, [range[0], range[1], 1], doc, { on: `${thing} constructor { ${on} }` });

const MATERIALS = Object.keys(Material);

export const environmentParts: readonly Exhibit[] = [
    objectExhibit(
        'environment-water-tank',
        'Environment: a water tank',
        shows('WaterTank', [own.number('radius', 2.2, [1, 5, 0.1], 'How wide it is, from its middle.', { on: 'WaterTank constructor { radius }' })]),
        (v) =>
            cubes((put) => {
                const tank = new WaterTank({ radius: num(v, 'radius') });
                tank.emit(put);
            })
    ),
    objectExhibit(
        'environment-antenna',
        'Environment: an antenna',
        shows('Antenna', [own.number('high', 12, [4, 30, 1], 'How tall it is.', { on: 'Antenna constructor { high }' })]),
        (v) =>
            cubes((put) => {
                const mast = new Antenna({ high: num(v, 'high') });
                mast.emit(put);
            })
    ),
    objectExhibit('environment-dish', 'Environment: a dish', shows('Dish', [sideControl('Dish', 'Which way along the first axis it is turned from.')]), (v) =>
        cubes((put) => {
            const dish = new Dish({ side: side(v) });
            dish.emit(put);
        })
    ),
    objectExhibit('environment-planter', 'Environment: a planter', shows('Planter', [sideControl('Planter', 'Which way it runs out from its corner.')]), (v) =>
        cubes((put) => {
            const box = new Planter({ side: side(v) });
            box.emit(put);
        })
    ),
    objectExhibit(
        'environment-air-conditioner',
        'Environment: an air conditioner',
        shows('AirConditioner', [
            ...wallControls('AirConditioner'),
            count('storey', 1, [1, 8], 'Which storey it hangs at.', 'AirConditioner'),
            count('col', 3, [0, 30], 'The fine column of its left edge.', 'AirConditioner')
        ]),
        (v) =>
            cubes((put) => {
                const unit = new AirConditioner({ wall: wallOf(v), storey: num(v, 'storey'), col: num(v, 'col') });
                unit.emit(put);
            })
    ),
    objectExhibit(
        'environment-drainpipe',
        'Environment: a drainpipe',
        shows('Drainpipe', [
            ...wallControls('Drainpipe'),
            count('storeys', 4, [1, 12], 'How many storeys it runs down.', 'Drainpipe'),
            count('col', 1, [0, 30], 'The fine column it runs down.', 'Drainpipe')
        ]),
        (v) =>
            cubes((put) => {
                const pipe = new Drainpipe({ wall: wallOf(v), storeys: num(v, 'storeys'), col: num(v, 'col') });
                pipe.emit(put);
            })
    ),
    objectExhibit(
        'environment-wall',
        'Environment: a wall',
        shows('Wall', [
            own.select('material', 'Concrete', MATERIALS, 'What it is made of.', { on: 'Wall constructor { material }' }),
            own.select('size', '1.5', ['0.75', '1.5'], 'The size of one cube: fine, or coarse.', { on: 'Wall constructor { size }' }),
            count('long', 12, [3, 40], 'How far it runs across.', 'Wall', 'across'),
            count('high', 9, [3, 40], 'How high it is.', 'Wall', 'up'),
            count('deep', 3, [1, 20], 'How far it runs along.', 'Wall', 'along')
        ]),
        (v) =>
            cubes((put) => {
                const wall = new Wall({
                    across: [0, num(v, 'long')],
                    up: [0, num(v, 'high')],
                    along: [0, num(v, 'deep')],
                    material: Material[v.material as keyof typeof Material],
                    size: num(v, 'size')
                });
                wall.emit(put);
            })
    ),
    objectExhibit(
        'environment-window-bays',
        'Environment: bays of windows',
        shows('WindowBays', [
            ...wallControls('WindowBays'),
            count('cols', 32, [12, 60], 'How many fine columns wide the wall is.', 'WindowBays'),
            count('storeys', 4, [2, 12], 'How many storeys, the ground one being a shopfront’s.', 'WindowBays'),
            count('window', 4, [3, 6], 'Windows in a bay, in fine cubes.', 'WindowBays'),
            count('pier', 2, [2, 4], 'The pier between bays.', 'WindowBays'),
            own.boolean('bands', true, 'Paler bands at each floor.', { on: 'WindowBays constructor { bands }' }),
            count('lights', 5, [1, 99], 'The random numbers that light the windows: `emit(put, random)`.', 'WindowBays.emit(put, random)')
        ]),
        (v) =>
            cubes((put) => {
                const bays = new WindowBays({
                    wall: wallOf(v),
                    cols: num(v, 'cols'),
                    storeys: num(v, 'storeys'),
                    window: num(v, 'window'),
                    pier: num(v, 'pier'),
                    bands: flag(v, 'bands')
                });
                bays.emit(put, rng(num(v, 'lights')));
            })
    ),
    objectExhibit(
        'environment-balcony',
        'Environment: a balcony',
        shows('Balcony', [
            ...wallControls('Balcony'),
            count('storey', 1, [1, 8], 'Which storey it is at.', 'Balcony'),
            count('from', 4, [0, 30], 'The first fine column of its slab.', 'Balcony'),
            count('to', 12, [0, 40], 'The last fine column of its slab.', 'Balcony')
        ]),
        (v) =>
            cubes((put) => {
                const slab = new Balcony({ wall: wallOf(v), storey: num(v, 'storey'), from: num(v, 'from'), to: num(v, 'to') });
                slab.emit(put);
            })
    ),
    objectExhibit(
        'environment-fire-escape',
        'Environment: a fire escape landing',
        shows('FireEscape', [
            ...wallControls('FireEscape'),
            count('storey', 2, [1, 8], 'Which storey it is at.', 'FireEscape'),
            count('from', 4, [0, 30], 'The first fine column of its landing.', 'FireEscape'),
            count('to', 16, [2, 40], 'The last fine column of its landing.', 'FireEscape')
        ]),
        (v) =>
            cubes((put) => {
                const landing = new FireEscape({ wall: wallOf(v), storey: num(v, 'storey'), from: num(v, 'from'), to: num(v, 'to') });
                landing.emit(put);
            })
    ),
    objectExhibit(
        'environment-ledge',
        'Environment: a ledge',
        shows('Ledge', [
            sideControl('Ledge', 'Which side of its street it is on.'),
            count('face', 10, [4, 24], 'The wall’s line, from the middle of the street.', 'Ledge'),
            count('storey', 3, [1, 8], 'The storey the front steps back at.', 'Ledge'),
            count('cols', 20, [4, 60], 'How many fine columns wide it is.', 'Ledge')
        ]),
        (v) =>
            cubes((put) => {
                const ledge = new Ledge({ side: side(v), face: num(v, 'face'), storey: num(v, 'storey'), cols: num(v, 'cols') });
                ledge.emit(put);
            })
    ),
    objectExhibit(
        'environment-parapet',
        'Environment: a parapet',
        shows('Parapet', [
            ...wallControls('Parapet'),
            count('storeys', 4, [1, 12], 'How many storeys the wall below is.', 'Parapet'),
            count('cols', 24, [4, 60], 'How many fine columns wide it is.', 'Parapet')
        ]),
        (v) =>
            cubes((put) => {
                const cap = new Parapet({ wall: wallOf(v), storeys: num(v, 'storeys'), cols: num(v, 'cols') });
                cap.emit(put);
            })
    ),
    objectExhibit(
        'environment-neon-trim',
        'Environment: neon trim',
        shows('NeonTrim', [
            ...wallControls('NeonTrim'),
            count('storeys', 4, [2, 12], 'How many storeys the tube runs up.', 'NeonTrim'),
            count('cols', 24, [4, 60], 'How many fine columns wide the wall is.', 'NeonTrim'),
            count('col', 0, [0, 59], 'The column its tube runs up.', 'NeonTrim')
        ]),
        (v) =>
            cubes((put) => {
                const trim = new NeonTrim({ wall: wallOf(v), storeys: num(v, 'storeys'), cols: num(v, 'cols'), col: num(v, 'col') });
                trim.emit(put);
            })
    ),
    objectExhibit(
        'environment-side-windows',
        'Environment: windows on a building’s sides',
        shows('SideWindows', [
            sideControl('SideWindows', 'Which side of its street the building is on.'),
            count('face', 10, [4, 24], 'The wall’s line, from the middle of the street.', 'SideWindows'),
            count('storeys', 4, [2, 12], 'How many storeys.', 'SideWindows'),
            count('depth', 15, [6, 40], 'How deep the building is, back from its front.', 'SideWindows'),
            count('long', 20, [6, 60], 'How long it is along the street.', 'SideWindows', 'span'),
            count('lights', 5, [1, 99], 'The random numbers that light the windows: `emit(put, random)`.', 'SideWindows.emit(put, random)')
        ]),
        (v) =>
            cubes((put) => {
                const windows = new SideWindows({ side: side(v), face: num(v, 'face'), storeys: num(v, 'storeys'), depth: num(v, 'depth'), span: [0, num(v, 'long')] });
                windows.emit(put, rng(num(v, 'lights')));
            })
    ),
    objectExhibit(
        'environment-storefront',
        'Environment: a storefront',
        shows('Storefront', [
            ...wallControls('Storefront'),
            count('cols', 28, [8, 60], 'How many fine columns wide it is.', 'Storefront'),
            own.select('shop', 'glass', ['glass', 'shutter'], 'Lit shop glass under an awning, or a shutter.', { on: 'Storefront constructor { shop }' }),
            count('storeys', 4, [1, 12], 'Varies which panes are warm.', 'Storefront')
        ]),
        (v) =>
            cubes((put) => {
                const shop = new Storefront({ wall: wallOf(v), cols: num(v, 'cols'), shop: v.shop === 'shutter' ? 'shutter' : 'glass', storeys: num(v, 'storeys') });
                shop.emit(put);
            })
    ),
    objectExhibit(
        'environment-rooftop',
        'Environment: a rooftop',
        shows('Rooftop', [
            sideControl('Rooftop', 'Which side of its street the roof is on.'),
            count('depth', 20, [8, 40], 'How deep the roof is, back from the front.', 'Rooftop'),
            count('long', 24, [8, 60], 'How long it is along the street.', 'Rooftop'),
            own.boolean('tank', true, 'A water tank on legs.', { on: 'Rooftop constructor { tank }' }),
            own.boolean('antenna', true, 'An antenna.', { on: 'Rooftop constructor { antenna }' }),
            own.boolean('dish', true, 'A dish.', { on: 'Rooftop constructor { dish }' }),
            count('placing', 5, [1, 99], 'The random numbers that place things: `emit(put, random)`.', 'Rooftop.emit(put, random)')
        ]),
        (v) =>
            cubes((put) => {
                const roof = new Rooftop({
                    side: side(v),
                    depth: num(v, 'depth'),
                    long: num(v, 'long'),
                    tank: flag(v, 'tank'),
                    antenna: flag(v, 'antenna'),
                    dish: flag(v, 'dish')
                });
                roof.place(at([10 * side(v), 0, 0]));
                roof.emit(put, rng(num(v, 'placing')));
            })
    ),
    objectExhibit(
        'environment-lamp-post',
        'Environment: a lamp post',
        shows('LampPost', [
            sideControl('LampPost', 'Which way its arm reaches out.'),
            own.number('high', 9, [4, 20, 1], 'How tall the pole is.', { on: 'LampPost constructor { high }' })
        ]),
        (v) =>
            cubes((put) => {
                const post = new LampPost({ side: side(v), high: num(v, 'high') });
                post.emit(put);
            })
    ),
    objectExhibit(
        'environment-row',
        'Environment: a row of buildings',
        shows('Row', [
            count('count', 3, [1, 6], 'How many buildings.', 'Row', 'buildings'),
            count('storeys', 5, [2, 12], 'How tall each is.', 'Row', 'buildings'),
            count('face', 10, [4, 24], 'Where their fronts are, from the middle of the street.', 'Row', 'face'),
            own.number('lampBack', 2, [0.5, 6, 0.5], 'How far in front of a front its lamps stand.', { on: 'Row constructor { lampBack }' })
        ]),
        (v) =>
            cubes((_put, blocks) => {
                const buildings: Building[] = Array.from({ length: num(v, 'count') }, (_, i) => ({
                    side: 1,
                    s0: i * 15,
                    s1: i * 15 + 15,
                    storeys: num(v, 'storeys') + (i % 2),
                    depth: 12,
                    seed: 0.2 + i * 0.17,
                    style: styleOf(rng(i + 3), num(v, 'storeys'))
                }));
                new Row({ buildings, faces: { plus: num(v, 'face'), minus: num(v, 'face') }, lampBack: num(v, 'lampBack') }).emit(blocks);
            })
    ),
    objectExhibit(
        'environment-alley',
        'Environment: an alley',
        shows('Alley', [
            sideControl('Alley', 'Which side of its street it is cut into.'),
            count('wide', 6, [3, 14], 'How wide it is.', 'Alley'),
            count('deep', 18, [6, 40], 'How deep, back from the street’s wall.', 'Alley'),
            count('high', 15, [6, 30], 'How high it is.', 'Alley'),
            own.boolean('unlit', false, 'No light in it: past `seen` it is void.', { on: 'Alley constructor { unlit }' }),
            count('seen', 3, [0, 20], 'How far into an unlit one its walls can still be made out.', 'Alley')
        ]),
        (v) =>
            cubes((put) => {
                const alley = new Alley({
                    side: side(v),
                    wide: num(v, 'wide'),
                    deep: num(v, 'deep'),
                    high: num(v, 'high'),
                    paved: 1.6,
                    unlit: flag(v, 'unlit'),
                    seen: num(v, 'seen')
                });
                alley.place(at([0, 0.5, 0]));
                alley.emit(put);
            })
    ),
    objectExhibit(
        'environment-plaza',
        'Environment: a plaza',
        shows('Plaza', [
            count('half', 12, [6, 30], 'Half its width.', 'Plaza'),
            count('lamp', 8, [4, 16], 'How tall the lamp at each corner is.', 'Plaza'),
            count('plinth', 2, [0, 8], 'How high the plinth in the middle is; 0 leaves it open.', 'Plaza')
        ]),
        (v) =>
            cubes((put) => {
                const plaza = new Plaza({ half: num(v, 'half'), lamp: num(v, 'lamp'), plinth: num(v, 'plinth') });
                plaza.place(at([0, 0.5, 0]));
                plaza.emit(put);
            })
    )
];
