import { fakeVoxels } from '#lib/_test/voxels';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { inPassage, inRow, PASSAGES, shotengaiRoof, SHOTENGAI } from '#lib/visit/street/town/quarter';
import { RUNS } from '#lib/visit/street/ways/street-chase';
import { streetPoint } from './layout';
import { ROOFS } from '#lib/visit/street/buildings/roofs';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

import { createFakeScene, setShaderFloat, setShaderUniform, setThinInstanceCount, setThinInstances } from '#lib/_test/lite-mock';
import { Turn } from '#lib/engine/effects/turn';
import { BUILD } from '#lib/engine/effects/build';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { District } from '#lib/visit/city/metropolis/metropolis';
import { StreetSet } from './street-set';
import { SIGNS, TRAIN } from './street';
import { LONG_AGO, SPAN, STRETCHES } from '#lib/visit/street/town/alive';
import { CAR, LOOK_BACK, SHAKE, TRAIN_FLOOR, WRECK, WRECKED } from '#lib/visit/street/ways/train';
import { attackAt, QUICK, RIFT, riftAt } from '#lib/visit/street/fx/fall';
import { LEGS } from '#lib/visit/street/ways/street-chase';
import { RIDE, RIDE_SECONDS, STOP } from '#lib/visit/street/ways/train';
import { RIDE_AIR, RIDE_BANKS, RIDE_STAGE } from './street-set';
import { LINE } from './layout';

const shaders = { get: () => ({ vertex: '', fragment: '' }) } as unknown as ShaderLibrary;
const voxels = fakeVoxels();

import { PACK } from '#lib/visit/street/plunge/pack';
import { SPECTACLES } from '#lib/visit/street/fx/spectacle';
import { standAt } from '#lib/visit/street/buildings/stands';
import { Settings } from '#lib/core/runtime/settings';
import { describeIntegration, integration } from '#lib/_test/integration';

// the street's cubes are built once and shared: that cost is not a test's
beforeAll(async () => {
    await StreetSet.create({
        scene: createFakeScene() as never,
        shaders,
        voxels,
        settings: new Settings({ matches: () => false })
    });
});

/** The last value the shader was told of a uniform. */
const last = (name: string) =>
    vi
        .mocked(setShaderUniform)
        .mock.calls.filter(([, n]) => n === name)
        .at(-1)?.[2] as number[];

/** A street, made as the game makes it. */
const made = () =>
    StreetSet.create({
        scene: createFakeScene() as never,
        shaders,
        voxels,
        settings: new Settings({ matches: () => false })
    });

describe('the street as it is drawn', () => {
    integration('is a district the city can be handed: its skins, its ward, where its air is', async () => {
        const street: District = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        expect(street.ward).toBe('harbour');
        // the street, the way in to it by rail, the people on your train, the cars below it,
        // those out in the street, those who stay put there and those who come after you, what
        // else moves in it, and the chase's moments
        expect(street.skins()).toHaveLength(10);
        street.setActive(false);
        expect(vi.mocked(setThinInstanceCount).mock.calls.filter(([, n]) => n === 0).length).toBeGreaterThanOrEqual(2);
    });

    it('plays no spectacle over a fight, and plays on once it is over', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        const first = SPECTACLES.find((x) => x.leg === 'chase4')!;
        street.beat(first.leg);
        street.spectate(0);
        // a fight on: the moment's time passes unplayed
        street.acted({ verb: 'pounce', thing: 'husk', detail: 0 });
        street.spectate(first.at + 0.2);
        expect(street.sight()?.at).toBeUndefined();
        street.acted({ verb: 'over', thing: 'pounce', detail: 0 });
        street.spectate(0.1);
        expect(street.sight()?.at).toBeDefined();
    });

    it('runs its train by its own clock', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        const train = () =>
            vi
                .mocked(setShaderFloat)
                .mock.calls.filter(([, name]) => name === 'train')
                .at(-1)?.[2];
        street.update(1);
        expect(train()).toBe(1e6);
        street.update(TRAIN.first);
        expect(train()).toBeLessThan(1e5);
    });

    it('lights its signs as the build reaches them, red as far as the change has', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        const calm = new Turn({ origin: [0, 0, 0] });
        calm.set('calm');
        const all = street.signs(calm, undefined);
        // the screen over the train's door is only there while you ride it
        const outside = SIGNS.filter((s) => s.on !== 'train' && s.on !== 'ride');
        expect(all).toHaveLength(outside.length);
        expect(all.every((s) => s.anger === 0)).toBe(true);
        const focus = SIGNS[0].at;
        expect(street.signs(calm, { elapsed: 0, focus })).toEqual([]);
        expect(street.signs(calm, { elapsed: 60, focus })).toHaveLength(outside.length);
        expect(street.signs(calm, { elapsed: BUILD.pop, focus }).length).toBeLessThan(outside.length);
        const angry = new Turn({ origin: [0, 0, 0] });
        expect(street.signs(angry, undefined).every((s) => s.anger === 1)).toBe(true);
    });
});

describe('the way in, as it is drawn', () => {
    it('stages the city and thins the air while you ride in the open, and not in the tunnel', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        expect(street.staging()).toBeUndefined();
        expect(street.air()).toBeUndefined();
        expect(street.banks()).toBeUndefined();
        street.beat('ride');
        street.update(1);
        expect(street.staging()).toMatchObject({ shape: RIDE_STAGE.shape, elapsed: 0 });
        // it goes up by the train's clock, not before
        street.update(RIDE_STAGE.from + 3);
        expect(street.staging()!.elapsed).toBeCloseTo(4);
        expect(street.air()).toBe(RIDE_AIR);
        expect(street.banks()).toBe(RIDE_BANKS);
        // far things are to be made out: most of the light of what stands 700 off gets through
        expect(Math.exp(-((RIDE_AIR * 700) ** 2))).toBeGreaterThan(0.8);
        expect(RIDE_BANKS).toBeLessThan(0.5);
        const open = (RIDE.from - STOP - LINE.tunnel) / RIDE.pace;
        street.update(open);
        expect(street.air()).toBeUndefined();
        expect(street.banks()).toBeUndefined();
        street.beat('platform');
        expect(street.staging()).toBeUndefined();
    });
});

describe('the street coming alive, as it is drawn', () => {
    it('sleeps until the eye has seen you, then wakes at its own pace', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        street.mood('calm');
        street.beat('notice');
        street.update(1);
        expect(last('marks')[2]).toBe(-1);
        street.beat('seen');
        street.update(1);
        expect(last('marks')[2]).toBeCloseTo(1);
        // the stretch before FOUR NINES falls as it wakes, on its clock (the shader is told the rest)
        expect(last('fall')).toEqual([-1, -1, -1, -1]);
        // the next beat does not hurry a city already waking; the next stretch goes as you leave
        street.beat('chase1');
        street.update(0.5);
        expect(last('marks')[2]).toBeCloseTo(1.5);
        street.beat('chase2');
        street.update(0.5);
        expect(last('fall')).toEqual([expect.closeTo(0.5), -1, -1, -1]);
    });

    it('lets each stretch fall as you leave it, and the shutter give way at the cliff', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        street.mood('angry');
        for (const leg of LEGS) {
            street.beat(leg.id);
            street.update(1);
        }
        expect(
            last('fall')
                .slice(0, 3)
                .every((f) => f > 0)
        ).toBe(true);
        expect(last('fall')[3]).toBe(-1);
        expect(last('marks')[3]).toBe(-1);
        street.beat('cliff');
        street.update(0.25);
        expect(last('fall')[3]).toBeCloseTo(0.25);
        expect(last('marks')[3]).toBeCloseTo(0.25);
        expect(STRETCHES[4].at).toBe('cliff');
    });

    it('built late, finds it all as far on as it should be', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        street.mood('angry');
        street.beat('chase3');
        street.update(0.1);
        expect(last('marks')[2]).toBeGreaterThan(LONG_AGO - 1);
        expect(last('fall')).toEqual([expect.closeTo(LONG_AGO + 0.1), expect.closeTo(0.1), -1, -1]);
        expect(LEGS[2].id).toBe('chase3');
    });

    it('lets the arches give way under the train in leg 4, and its front car come down', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        street.mood('angry');
        street.beat('chase3');
        street.update(0.5);
        expect(last('wreck')[0]).toBe(-1);
        expect(last('wreck')[1]).toBe(0);
        street.beat('chase6');
        street.update(SPAN.after + 0.5);
        expect(last('wreck')[0]).toBeCloseTo(0.5);
        street.update(WRECKED);
        expect(last('wreck')[1]).toBeCloseTo(WRECK.angle);
        expect(last('wreck').slice(2)).toEqual([WRECK.pivot, TRAIN_FLOOR]);
        // its doors burst open
        expect(last('strike')[1]).toBe(1);
        // it lies there through the rest of the chase
        street.beat('cliff');
        street.update(0.1);
        expect(last('wreck')[1]).toBeCloseTo(WRECK.angle);
    });

    it('lies flat as you land, dips under the pounce, then turns your head into the maw as the car slides back', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        street.mood('angry');
        street.beat('chase6');
        street.update(WRECKED + 0.1);
        street.landOn();
        street.update(CAR.landing - 0.1);
        expect(last('wreck')[1]).toBe(0);
        street.update(0.3);
        expect(last('wreck')[1]).toBeGreaterThan(0);
        expect(last('wreck')[1]).toBeLessThanOrEqual(SHAKE.dip + SHAKE.rock);
        // the glass gives way, you are up, and the car slides: the eyes go down into the maw below its end
        street.board();
        street.update(CAR.collapse + CAR.getup + 0.2);
        expect(street.train.node).toBe('WRECK-SLIDE');
        street.update(CAR.inside + CAR.turn / 2);
        expect(street.train.node).toBe('WRECK-TURN');
        const [slid] = [street.train.slid];
        const look = street.sight()!;
        expect(look.at[1]).toBeLessThan(TRAIN_FLOOR - 10);
        expect(look.left).toBeGreaterThan(0);
        expect(look.left).toBeLessThan(CAR.turn);
        expect(slid[0]).toBeLessThan(0);
        // then the head is let go to look where it will
        street.update(CAR.turn);
        expect(street.train.node).not.toBe('WRECK-TURN');
    });

    it('names the aisle’s fights as they come: the tentacle guys climbing, the run between, the foes standing ahead; and the pack ride the car down once you are off it', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        street.mood('angry');
        street.beat('chase6');
        street.update(WRECKED + 0.1);
        street.landOn();
        street.update(CAR.landing + 0.1);
        street.board();
        street.update(CAR.collapse + CAR.getup + CAR.inside + CAR.turn + 0.2);
        // the head is back from the maw: running, until something comes up the car
        expect(street.train.node).toBe('WRECK-TREADMILL');
        street.acted({ verb: 'climb', thing: 'husk', detail: 1 });
        expect(street.train.node).toBe('WRECK-TENTACLES');
        street.acted({ verb: 'over', thing: 'climb', detail: 1 });
        expect(street.train.node).toBe('WRECK-TREADMILL');
        street.acted({ verb: 'aisle', thing: '0', detail: 1 });
        expect(street.train.node).toBe('WRECK-FOES');
        // nobody rides it while you are on it
        expect(street.carRiders()).toBeUndefined();
        street.leaveCar();
        street.update(0.2);
        expect(street.carRiders()).toHaveLength(3);
        // it falls away: by the end of the look back it is gone into the maw, and they with it
        street.update(LOOK_BACK);
        expect(street.carRiders()).toBeUndefined();
    });

    it('sends those who were people after you, and they have you when you are caught', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        street.mood('angry');
        const eye = standAt('out').position;
        street.seenFrom(eye);
        street.beat('turned');
        street.update(0.1);
        expect(street.chaser()).toBeUndefined();
        const away = () => Math.hypot(street.chaser()![0] - eye[0], street.chaser()![2] - eye[2]);
        street.beat('chase1');
        street.update(0.1);
        for (let i = 0; i < 20; i++) street.update(0.1);
        expect(away()).toBeCloseTo(PACK.near, 0);
        // the wall no longer lashes in the chase: it is they who take you
        street.acted({ verb: 'strike', thing: 'grab' });
        street.update(0.5);
        expect(away()).toBeCloseTo(PACK.on, 0);
        expect(last('strike')[0]).toBe(-1);
    });

    it('throws the street at you in the fall, as each attack goes, and opens the portal under you', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        street.mood('angry');
        street.beat('cliff');
        street.beat('fall');
        street.update(QUICK[0].at - 0.1);
        expect(last('strike')[2]).toBe(0);
        street.update(1);
        // the slab, coming at you
        expect(last('strike')[2]).toBe(1);
        const coming = attackAt(0, QUICK[0].at + 0.9, undefined).at;
        expect(last('hurl').slice(0, 3)).toEqual(coming.map((v) => expect.closeTo(v, 1)));
        // dodged, it goes past
        street.acted({ verb: 'dodge', thing: 'slab', detail: 0 });
        street.update(0.5);
        expect(last('hurl')[0]).not.toBeCloseTo(coming[0], 0);
        street.update(1);
        expect(last('strike')[2]).toBe(0);
        // the lash, reaching for you
        street.update(QUICK[1].at - (QUICK[0].at + 2.4) + 1);
        expect(last('strike')[0]).toBeGreaterThanOrEqual(0);
        // the block, from above, bigger
        street.update(QUICK[2].at - QUICK[1].at + 0.5);
        expect(last('strike')[2]).toBeGreaterThan(1);
        // nothing of the portal yet; then it opens, and lights the world green
        expect(last('rift')[0]).toBe(-1);
        expect(last('glow')[3]).toBe(0);
        street.beat('through');
        street.update(RIFT.forms);
        expect(last('rift')[0]).toBeCloseTo(RIFT.forms);
        expect(last('rift').slice(1)).toEqual(riftAt().map((v) => expect.closeTo(v)));
        expect(last('glow')[3]).toBeGreaterThan(1);
        // and closes behind you once you are through
        street.update(5);
        expect(last('rift')[0]).toBe(-1);
    });

    it('has gone once the opening is over in an angry world, and stands again for a new visit', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        street.mood('turning');
        street.beat('seen');
        street.beat(undefined);
        street.mood('angry');
        street.update(0.1);
        expect(last('marks')[2]).toBeGreaterThanOrEqual(LONG_AGO);
        expect(last('fall').every((f) => f >= LONG_AGO)).toBe(true);
        expect(last('marks')[3]).toBeGreaterThanOrEqual(LONG_AGO);
        street.mood('calm');
        street.update(0.1);
        expect(last('marks')[2]).toBe(-1);
        expect(last('fall')).toEqual([-1, -1, -1, -1]);
    });

    it('keeps the city’s sea from under it while it is drawn, and only then', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        expect(street.hole()).toBeDefined();
        street.setActive(false);
        expect(street.hole()).toBeUndefined();
    });

    it('takes down a sign hung in a stretch that has fallen, and keeps the ones on the walls', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        const calm = new Turn({ origin: [0, 0, 0] });
        street.mood('angry');
        street.beat('seen');
        const before = street.signs(calm, undefined).map((s) => s.id);
        for (const beat of ['chase1', 'chase2', 'chase3', 'cliff']) street.beat(beat);
        street.update(2);
        const after = street.signs(calm, undefined).map((s) => s.id);
        expect(before).toContain('station');
        expect(after).not.toContain('station');
        expect(after).toContain('nines');
        // behind the street, in the quarter and the wrecked train, none are in sight
        street.beat('chase6');
        expect(street.signs(calm, undefined)).toEqual([]);
        street.beat('cliff');
        // the shutter's own signs went with its building
        expect(before).toContain('no-exit');
        expect(after).not.toContain('no-exit');
    });
});

describe('the quiet until the second roof (plan 07)', () => {
    it('moves nothing on the climb or the first roof: no mouth bursts, the pit has not begun', async () => {
        const street = await made();
        street.mood('calm');
        for (const beat of ['chase4', 'chase5']) {
            street.beat(beat);
            street.seenFrom(streetPoint(60, ROOFS.climbed.u0 + 3, 40));
            street.update(3);
            street.spectate(3);
            expect(last('burst').slice(0, 2), beat).toEqual([1, LONG_AGO]);
            expect(last('pit')[0], beat).toBe(-1);
            expect(street.sight()?.maw, beat).toBeUndefined();
        }
    });

    it('wakes on the second roof: the pit begins and the mouths burst', async () => {
        const street = await made();
        street.mood('calm');
        street.beat('chase5');
        street.seenFrom(streetPoint(60, ROOFS.climbed.u0 + 3, 40));
        street.update(1);
        expect(last('pit')[0]).toBe(-1);
        street.seenFrom(streetPoint(56, ROOFS.next.u0 + 2.5, 40));
        street.update(0.5);
        street.update(0.5);
        street.spectate(0.5);
        expect(last('pit')[0]).toBeCloseTo(0.5);
        expect(last('burst')[0]).toBeGreaterThan(1);
    });

    it('wakes too when you go by the ledge, over the gap to the third roof', async () => {
        const street = await made();
        street.mood('calm');
        street.beat('chase5');
        street.seenFrom(streetPoint(ROOFS.edge.s1 - 1, ROOFS.climbed.u0 + 5, 30));
        street.update(0.5);
        street.update(0.5);
        expect(last('pit')[0]).toBeCloseTo(0.5);
    });

    it('runs on once the roofs are left: the next leg is not quiet', async () => {
        const street = await made();
        street.mood('calm');
        street.beat('chase6');
        street.update(1);
        street.spectate(1);
        expect(last('pit')[0]).toBeGreaterThan(0);
        expect(last('burst')[0]).toBeGreaterThan(1);
    });
});

describe('the first walk and the looks, as they are drawn', () => {
    const view = (extra = {}) => ({
        node: 'firstEyes' as const,
        holding: true,
        lamps: [0.4, 0, 0, 0, 0, 0, 0] as const,
        seen: [1, 0, 0, 0, 0, 0, 0] as const,
        tear: 0,
        knocked: false,
        rat: false,
        ...extra
    });

    it('keeps what the walk says of the man, for the people to show: who is seen and how torn', async () => {
        const street = await made();
        street.walking(view({ seen: [0, 0, 0, 0, 0, 0, 1], tear: 1 }), false);
        street.update(0.1);
        expect(street.walk).toMatchObject({ seen: [0, 0, 0, 0, 0, 0, 1], tear: 1 });
        street.walking(view({ seen: [1, 0, 0, 0, 0, 0, 0], tear: 0 }), false);
        expect(street.walk.seen[0]).toBe(1);
    });

    it('says when one of the arcade people is glitching in sight', async () => {
        const street = await made();
        expect(street.glitching()).toBe(false);
    });

    it('lets the arcade people look only on the street’s own beat, once the walk is under way and not holding', async () => {
        const arcade = streetPoint(262, 0, 8);
        const toward = streetPoint(300, 0, 8);
        const looks = async (beat: string | undefined, node: 'start' | 'done', holding: boolean) => {
            const street = await made();
            street.beat(beat as never);
            street.seenFrom(arcade, toward);
            street.walking(view({ node, holding }), false);
            for (let t = 0; t < 25; t += 1) street.update(1);
            return street.looks.left;
        };
        const most = (await looks('roam', 'start', false)) + 0;
        expect(await looks('roam', 'done', false)).toBeLessThan(most);
        expect(await looks('roam', 'done', true)).toBe(most);
        expect(await looks('arcade', 'done', false)).toBe(most);
        expect(await looks(undefined, 'done', false)).toBe(most);
    });

    it('lets none look who is not in view', async () => {
        const street = await made();
        street.beat('roam');
        // looking away from the arcade, down the street
        street.seenFrom(streetPoint(150, 0, 8), streetPoint(0, 0, 8));
        street.walking(view({ node: 'done', holding: false }), false);
        const left = street.looks.left;
        for (let t = 0; t < 25; t += 1) street.update(1);
        expect(street.looks.left).toBe(left);
    });

    it('has WINSLOW say it is odd once, the first time one looks', async () => {
        const street = await made();
        street.beat('roam');
        street.seenFrom(streetPoint(262, 0, 8), streetPoint(300, 0, 8));
        street.walking(view({ node: 'done', holding: false }), false);
        const said: (string | undefined)[] = [];
        for (let t = 0; t < 30; t += 0.5) {
            street.update(0.5);
            said.push(street.remarked());
        }
        expect(said.filter(Boolean)).toEqual(['That’s odd. Must be a bug.']);
    });
});

describe('the crowd, as it is drawn', () => {
    it('keeps its people to turn on you, and is empty once the opening is over', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        const drawn = () => {
            const call = vi
                .mocked(setThinInstances)
                .mock.calls.filter(([mesh]) => (mesh as { name: string }).name === 'crowd')
                .at(-1)!;
            const matrices = call[1] as Float32Array;
            let up = 0;
            for (let i = 5; i < matrices.length; i += 16) if (matrices[i] !== 0) up++;
            return up;
        };
        street.mood('calm');
        street.beat('roam');
        street.update(0.1);
        expect(drawn()).toBeGreaterThan(1000);
        street.mood('angry');
        street.beat('seen');
        street.update(3);
        expect(drawn()).toBeGreaterThan(1000);
        street.beat(undefined);
        street.update(3);
        expect(drawn()).toBe(0);
    });
});

describeIntegration('riding in through the tunnel', () => {
    integration('goes dark, the lamps flashing by, and is lit again once out at the platform', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        const light = () =>
            vi
                .mocked(setShaderFloat)
                .mock.calls.filter(([, n]) => n === 'tunnel')
                .map(([, , v]) => v as number);
        street.beat('ride');
        vi.mocked(setShaderFloat).mockClear();
        for (let t = 0; t < RIDE_SECONDS; t += 0.05) street.update(0.05);
        const seen = light();
        // out in the open: none; in the tunnel: dark, and bright as each lamp goes by
        expect(seen[0]).toBe(-1);
        expect(seen.some((v) => v === 0)).toBe(true);
        expect(seen.some((v) => v > 0.5)).toBe(true);
        expect(seen.at(-1)).toBe(-1);
    });
});

describeIntegration('the signs from the train', () => {
    integration('shows the screen over your door while you ride, and the street only once you are over it', async () => {
        const street = await StreetSet.create({
            scene: createFakeScene() as never,
            shaders,
            voxels,
            settings: new Settings({ matches: () => false })
        });
        const calm = new Turn({ origin: [0, 0, 0] });
        calm.set('calm');
        street.beat('ride');
        street.update(1);
        const ids = () => street.signs(calm, undefined).map((s) => s.id);
        // out past the city: only the train's own screen, and the tower that welcomes you
        expect(ids().filter((id) => !id.startsWith('welcome'))).toEqual(['next']);
        expect(ids().filter((id) => id.startsWith('welcome'))).toHaveLength(3);
        for (let t = 0; t < RIDE_SECONDS + 1; t += 0.5) street.update(0.5);
        expect(ids()).toContain('next');
        expect(ids()).toContain('station-jp');
        expect(ids()).toContain('nines');
        street.beat('platform');
        street.beat('roam');
        street.update(0.1);
        expect(ids()).not.toContain('next');
        expect(ids().some((id) => id.startsWith('welcome'))).toBe(false);
    });
});

describe('the shopping street’s roof', () => {
    it('keeps the rain off its whole floor, and no further than its rows', () => {
        const roof = shotengaiRoof();
        const [x, , z] = streetPoint((SHOTENGAI.s0 + SHOTENGAI.s1) / 2, (SHOTENGAI.u0 + SHOTENGAI.u1) / 2, 0);
        expect(roof.at).toEqual([x, z]);
        expect(roof.along * 2).toBe(SHOTENGAI.s1 - SHOTENGAI.s0);
        expect(roof.across * 2).toBe(SHOTENGAI.u1 - SHOTENGAI.u0);
        expect(roof.top).toBeGreaterThan(SHOTENGAI.roof);
    });
});

describe('inside the left-hand row', () => {
    it('keeps the rain off every way through its ground floors and through it to the platform', () => {
        for (const { s0, s1 } of PASSAGES) {
            expect(inPassage(-20, 1, (s0 + s1) / 2)).toBe(true);
            expect(inRow(-20, (s0 + s1) / 2)).toBe(true);
        }
        // up inside the building from the service door
        for (const [u, s] of RUNS.door.slice(7, -2)) expect(inRow(u, s), `${u}, ${s}`).toBe(true);
        // and none of it out on the street
        expect(inRow(0, 50)).toBe(false);
    });
});
