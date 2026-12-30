import { describe, expect, it, vi } from 'vitest';
import type { Placeable } from '#lib/environment/control/contracts';
import { at } from '#lib/environment/control/transform';
import { tune } from '#lib/environment/control/dials';
import { NeonPanel } from '#lib/environment/base/signs/neon-panel';
import { Lamp } from '#lib/environment/base/lights/lamp';
import { Antenna } from '#lib/environment/base/props/antenna';
import { Dish } from '#lib/environment/base/props/dish';
import { PaperLantern } from '#lib/environment/base/props/paper-lantern';
import { Planter } from '#lib/environment/base/props/planter';
import { WaterTank } from '#lib/environment/base/props/water-tank';
import { Wire } from '#lib/environment/base/props/wire';
import { AirConditioner } from '#lib/environment/base/structure/air-conditioner';
import { Balcony } from '#lib/environment/base/structure/balcony';
import { Bracket } from '#lib/environment/base/structure/bracket';
import { Drainpipe } from '#lib/environment/base/structure/drainpipe';
import { FireEscape } from '#lib/environment/base/structure/fire-escape';
import { Ledge } from '#lib/environment/base/structure/ledge';
import { NeonTrim } from '#lib/environment/base/structure/neon-trim';
import { Parapet } from '#lib/environment/base/structure/parapet';
import { SideWindows } from '#lib/environment/base/structure/side-windows';
import { Wall } from '#lib/environment/base/structure/wall';
import { WindowBays } from '#lib/environment/base/structure/window-bays';
import { Pavement } from '#lib/environment/base/surface/pavement';
import { Road } from '#lib/environment/base/surface/road';
import { Alley } from '#lib/environment/complex/alley/alley';
import { Frontage } from '#lib/environment/complex/building/building';
import { Row } from '#lib/environment/complex/building/row';
import { Surroundings } from '#lib/environment/complex/district/surroundings';
import { Plaza } from '#lib/environment/complex/plaza/plaza';
import { LanternString } from '#lib/environment/compound/furniture/lantern-string';
import { LampPost } from '#lib/environment/compound/lamp-post/lamp-post';
import { Rooftop } from '#lib/environment/compound/rooftop/rooftop';
import { Stall } from '#lib/environment/compound/stall/stall';
import { Storefront } from '#lib/environment/compound/storefront/storefront';
import { VendingMachine } from '#lib/environment/compound/vending/vending-machine';

/** Their props are only read when they draw, so a stand-in does for what only places and reports. */
const props = {} as never;

const OBJECTS: Record<string, () => Placeable> = {
    Lamp: () => new Lamp({ radius: 3, colour: [1, 1, 1] }),
    Antenna: () => new Antenna({ high: 4 }),
    Dish: () => new Dish({ side: 1 }),
    PaperLantern: () => new PaperLantern({ thin: 0.5 }),
    Planter: () => new Planter({ side: 1 }),
    WaterTank: () => new WaterTank({ radius: 2 }),
    Wire: () => new Wire({ span: 4, sag: 1, skew: 0, thin: 0.5 }),
    NeonPanel: () => new NeonPanel({ id: 'a', text: 'A', size: 1, colour: [1, 0, 0] }),
    AirConditioner: () => new AirConditioner(props),
    Balcony: () => new Balcony(props),
    Bracket: () => new Bracket(props),
    Drainpipe: () => new Drainpipe(props),
    FireEscape: () => new FireEscape(props),
    Ledge: () => new Ledge(props),
    NeonTrim: () => new NeonTrim(props),
    Parapet: () => new Parapet(props),
    SideWindows: () => new SideWindows(props),
    Wall: () => new Wall(props),
    WindowBays: () => new WindowBays({ wall: {} as never, cols: 20, storeys: 2, window: 2, pier: 1, bands: false }),
    Pavement: () => new Pavement(props),
    Road: () => new Road(props),
    Alley: () => new Alley(props),
    Frontage: () => new Frontage(props),
    Row: () => new Row(props),
    Surroundings: () => new Surroundings(props),
    Plaza: () => new Plaza(props),
    LanternString: () => new LanternString(props),
    LampPost: () => new LampPost(props),
    Rooftop: () => new Rooftop(props),
    Stall: () => new Stall(props),
    Storefront: () => new Storefront(props),
    VendingMachine: () => new VendingMachine(props)
};

describe('every placeable', () => {
    it.each(Object.keys(OBJECTS))('%s reports where it was placed, and starts at the origin', (name) => {
        const object = OBJECTS[name]();
        expect(object.transform.position).toEqual([0, 0, 0]);
        const here = at([3, 4, 5]);
        object.place(here);
        expect(object.transform).toBe(here);
    });
});

describe('Frontage anchors', () => {
    it('names its roof, over the middle of its span, and refuses any other name', () => {
        const front = new Frontage({ side: 1, span: [10, 30], storeys: 2, depth: 8, seed: 1, style: {} as never });
        front.place(at([5, 1, 0]));
        const [x, y, z] = front.anchor('roof').position;
        expect([x, z]).toEqual([5, 20]);
        expect(y).toBeGreaterThan(1);
        expect(() => front.anchor('door')).toThrow("no anchor 'door'");
    });
});

describe('NeonPanel with its own looks', () => {
    it('uses the colours and the flicker it is given in place of the usual', () => {
        const panel = new NeonPanel({ id: 'a', text: 'A', size: 1, colour: [0, 0, 0], angry: [1, 0, 0], sick: [0, 1, 0], flicker: 2 });
        tune(panel, 'anger', 1);
        const state = panel.state();
        expect(state.flicker).toBe(2);
        expect(state.colour[0]).toBeCloseTo(1);
        expect(state.colour[1]).toBeCloseTo(0);
    });
});

describe('tune without a channel, out of test', () => {
    it('is logged, not thrown, in the game', () => {
        vi.stubEnv('MODE', 'production');
        try {
            expect(() => tune(new Lamp({ radius: 1, colour: [1, 1, 1] }), 'nope', 1)).not.toThrow();
        } finally {
            vi.unstubAllEnvs();
        }
    });
});
