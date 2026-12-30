import { entriesOf } from '#lib/core/data/table';
import { describe, expect, it, vi } from 'vitest';
import type { Pose } from '#lib/engine/cameras/director';
import { fallingAt, PARKOUR, RUN_PACE, WRECK_WAY, type ChaseWay, RIDE_SECONDS, ridingAt, runSeconds, lengthsOf, pointsOf, runWay, standAt } from '#lib/visit/street';
import { bearing, turnBetween } from '#lib/engine/cameras/head';
import { MAX_TURN, TURN_ACCEL } from '#lib/player/feet/chase';
import { FALL_START, PART } from '#lib/visit/street/plunge/plunge';
import { arcadeStandAt } from './arcade-ground';
import type { DodgeMove } from '#lib/player/cinema';
import { LEAN, RUN_FEEL, CharacterController, type Stand } from './character-controller';
import { landingDip } from './landing';
import { CHASE_WAYS } from '#lib/visit/street/ways/street-chase';
import { Settings } from '#lib/core/runtime/settings';
import { integration } from '#lib/_test/integration';

const setup = (reduced = false) => {
    const step = vi.fn();
    const home = vi.fn();
    const move = vi.fn();
    const passed = vi.fn();
    let inHub = true;
    const rig: Pose = { position: [-600, 30, 0], target: [-500, 30, 0] };
    const characterController = new CharacterController({
        world: {
            inHub: () => inHub,
            rig: () => rig,
            onCar: (at) => at
        },
        body: { step, home, moved: move, hands: vi.fn(), landed: vi.fn(), gave: vi.fn(), passed },
        settings: new Settings({ matches: () => reduced })
    });
    characterController.stance.start();
    const frames = (seconds: number) => {
        let last: Pose | undefined;
        for (let t = 0; t < seconds; t += 0.05) last = characterController.guide(characterController.stance.send, 0.05, false) ?? last;
        return last;
    };
    return { characterController, step, home, move, passed, frames, away: () => (inHub = false) };
};

describe('the feet in the opening', () => {
    it('stays home, giving the realm its own view, until asked to stand', () => {
        const { characterController, frames } = setup();
        expect(frames(1)).toBeUndefined();
        expect(characterController.standing).toBe(false);
    });

    it('rides the train in, carried with it, then steps off at its door', () => {
        const { characterController, frames } = setup();
        characterController.stance.send({ type: 'stand', station: 'carriage' });
        const early = frames(2)!;
        expect(early.position[0]).toBeCloseTo(ridingAt(2).position[0], 0);
        const late = frames(RIDE_SECONDS)!;
        const stop = standAt('carriage').position;
        for (let i = 0; i < 3; i++) expect(late.position[i]).toBeCloseTo(stop[i], 1);
        // off the train: a short walk to the door, never a jump
        characterController.stance.send({ type: 'stand', station: 'doorway' });
        const first = frames(0.05)!;
        expect(Math.hypot(first.position[0] - stop[0], first.position[2] - stop[2])).toBeLessThan(2);
        const door = frames(2)!;
        const doorway = standAt('doorway').position;
        expect(Math.hypot(door.position[0] - doorway[0], door.position[2] - doorway[2])).toBeLessThan(0.1);
    });

    it('walks into the arcade, about it and out again, never jumping', () => {
        const { characterController, frames } = setup();
        characterController.stance.send({ type: 'stand', station: 'door' });
        let at = frames(1)!.position;
        const walk = (station: Stand, goal: Pose) => {
            characterController.stance.send({ type: 'stand', station });
            for (let i = 0; i < 400; i++) {
                const next = frames(0.05)!.position;
                expect(Math.hypot(next[0] - at[0], next[2] - at[2]), String(station)).toBeLessThan(2);
                at = next;
            }
            expect(Math.hypot(at[0] - goal.position[0], at[2] - goal.position[2])).toBeLessThan(0.5);
        };
        for (const spot of ['arcade:door', 'arcade:claw'] as const) walk(spot, arcadeStandAt(spot));
        walk('out', standAt('out'));
        walk('arcade:booth', arcadeStandAt('arcade:booth'));
    });

    it('stands where asked, then walks between stands, a step at a time', () => {
        const { characterController, frames, step } = setup();
        characterController.ask('mouth');
        characterController.stance.send({ type: 'stand', station: 'mouth' });
        expect(characterController.standing).toBe(true);
        const there = frames(1)!;
        expect(there.position[0]).toBeCloseTo(standAt('mouth').position[0], 0);
        characterController.stance.send({ type: 'stand', station: 'stall' });
        frames(10);
        expect(step.mock.calls.length).toBeGreaterThan(3);
        expect(characterController.stand()).toEqual(standAt('stall'));
    });

    it('runs a way of the chase from where it begins to where it ends, at a run', () => {
        const { characterController, frames } = setup();
        characterController.stance.send({ type: 'stand', station: 'out' });
        frames(1);
        characterController.stance.send({ type: 'stand', station: 'run:crossing' });
        // from where you stood, never a jump to the end
        const first = frames(0.05)!;
        const start = runWay('run:crossing').pointOn(0).at;
        expect(Math.hypot(first.position[0] - start[0], first.position[2] - start[2])).toBeLessThan(2);
        // there, about as soon as the story says (it waits that long before the next leg)
        const there = frames(runSeconds('crossing') + 0.1)!;
        const end = standAt('run:crossing').position;
        expect(Math.hypot(there.position[0] - end[0], there.position[2] - end[2])).toBeLessThan(0.1);
    });

    it('starts a way of the chase where it begins even if the stand before was far from it', () => {
        const { characterController, frames } = setup();
        characterController.stance.send({ type: 'stand', station: 'mouth' });
        frames(1);
        characterController.stance.send({ type: 'stand', station: 'run:crossing' });
        const first = frames(0.05)!;
        const start = runWay('run:crossing').pointOn(0).at;
        expect(Math.hypot(first.position[0] - start[0], first.position[2] - start[2])).toBeLessThan(2);
    });

    it('runs a way of the chase from its start when it is the first place asked for', () => {
        const { characterController, frames } = setup();
        characterController.stance.send({ type: 'stand', station: 'run:crossing' });
        const first = frames(0.05)!;
        const start = runWay('run:crossing').pointOn(0).at;
        expect(Math.hypot(first.position[0] - start[0], first.position[2] - start[2])).toBeLessThan(2);
    });

    it('falls off the edge and down, the eyes where the fall takes them, from its start', () => {
        const { characterController, frames } = setup();
        characterController.stance.send({ type: 'stand', station: 'falling' });
        const early = frames(0.5)!;
        expect(early.position[1]).toBeCloseTo(fallingAt(0.5).position[1], 0);
        // down the alley, to the edge, over it, and down
        const late = frames(FALL_START + 4.5)!;
        expect(Math.abs(late.position[1] - fallingAt(FALL_START + 5).position[1])).toBeLessThan(3);
        expect(late.position[1]).toBeLessThan(early.position[1] - 8);
    });

    it('vaults the fence and drops to the road running the fence way, each told once', () => {
        const { characterController, frames, move } = setup();
        characterController.stance.send({ type: 'stand', station: 'run:fence' });
        frames(runSeconds('fence') + 0.5);
        expect(move.mock.calls.map(([kind]) => kind)).toEqual(['vault', 'drop']);
    });

    it('tells a move over several stretches once, with its time, on the swing way', () => {
        const { characterController, frames, move } = setup();
        characterController.stance.send({ type: 'stand', station: 'run:swing' });
        frames(runSeconds('swing') + 0.5);
        expect(move.mock.calls).toEqual(PARKOUR.swing!.map((m) => [m.kind, m.seconds, 'swing']));
    });

    it('slows over the fence for the vault, then drops, the eyes over it and looking ahead', () => {
        const { characterController, move } = setup();
        characterController.stance.send({ type: 'stand', station: 'run:fence' });
        const told: [string, number][] = [];
        const eyes: number[] = [];
        let t = 0;
        for (; t < runSeconds('fence') + 0.5; t += 1 / 60) {
            const pose = characterController.guide(characterController.stance.send, 1 / 60, false) as Pose | undefined;
            if (pose) eyes.push(pose.position[1]);
            for (const [kind] of move.mock.calls.slice(told.length)) told.push([kind, t]);
        }
        const [[, vaulted], [, dropped]] = told;
        const [vault] = PARKOUR.fence!;
        expect(told.map(([kind]) => kind)).toEqual(['vault', 'drop']);
        // the vault takes its own time, not the blink a stretch takes at a run
        expect(dropped - vaulted).toBeGreaterThan(vault.seconds - 0.05);
        expect(dropped - vaulted).toBeLessThan(vault.seconds + 0.1);
        // the drop stays up, then falls: the eyes go higher than the fence top before coming down
        expect(Math.max(...eyes)).toBeGreaterThan(eyes[0] + 2);
    });

    it('turns into a corner of a run before it comes, as a runner does', () => {
        const { characterController } = setup();
        characterController.stance.send({ type: 'stand', station: 'run:arches' });
        const points = pointsOf('arches');
        const lengths = lengthsOf('arches');
        const i = lengths.findIndex((l, j) => j > 0 && l > 15 && lengths[j - 1] > 6);
        const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
        const unit = (p: number[], q: number[]) => {
            const long = Math.hypot(q[0] - p[0], q[2] - p[2]);
            return [(q[0] - p[0]) / long, (q[2] - p[2]) / long];
        };
        const [before, after] = [unit(a, b), unit(b, c)];
        // run until the feet are at the corner
        let pose: Pose | undefined;
        for (let t = 0; t < 10; t += 0.02) {
            pose = characterController.guide(characterController.stance.send, 0.02, false) ?? pose;
            if (pose && Math.hypot(pose.position[0] - b[0], pose.position[2] - b[2]) < 1.5) break;
        }
        const look = unit(pose!.position, pose!.target);
        const dot = (u: number[], v: number[]) => u[0] * v[0] + u[1] * v[1];
        expect(dot(look, after)).toBeGreaterThan(dot(look, before));
        // leaning into it: rolled toward the side it turns to (+x is right of +z ahead)
        const cross = before[0] * after[1] - before[1] * after[0];
        expect(Math.abs(characterController.lean)).toBeGreaterThan(0.01);
        expect(Math.abs(characterController.lean)).toBeLessThanOrEqual(LEAN.most);
        expect(Math.sign(characterController.lean)).toBe(-Math.sign(cross));
    });

    it('dips the eyes on landing, quickly down and slowly up', () => {
        expect(landingDip(-0.1)).toBe(0);
        expect(landingDip(Infinity)).toBe(0);
        expect(landingDip(0.08)).toBeLessThan(-0.9);
        expect(landingDip(0.08)).toBeLessThan(landingDip(0.35));
        expect(landingDip(0.7)).toBe(0);
    });

    it('says nothing of moves along a way of the street', () => {
        const { characterController, frames, move } = setup();
        characterController.stance.send({ type: 'stand', station: 'run:crossing' });
        frames(runSeconds('crossing') + 0.5);
        expect(move).not.toHaveBeenCalled();
    });

    it('runs the alley with no move, then falls, climbs the platform, and leaps, each once', () => {
        const { characterController, frames, move } = setup();
        characterController.stance.send({ type: 'stand', station: 'falling' });
        frames(FALL_START - 0.2);
        expect(move).not.toHaveBeenCalled();
        frames(PART.air + 0.5);
        expect(move.mock.calls.map((c) => c[0])).toEqual(['fall', 'climb']);
        frames(PART.run + PART.hold + 0.5);
        expect(move.mock.calls.map((c) => c[0])).toEqual(['fall', 'climb', 'leap']);
    });

    it('walks only in the hub, and goes home when let go from the shut street', () => {
        const { characterController, frames, home, away } = setup();
        characterController.stance.send({ type: 'stand', station: 'mouth' });
        frames(1);
        characterController.stance.send({ type: 'stand', station: undefined });
        expect(characterController.stance.state).toBe('returning');
        frames(0.2);
        expect(characterController.stance.state).toBe('home');
        expect(home).toHaveBeenCalled();
        characterController.stance.send({ type: 'stand', station: 'stall' });
        away();
        expect(frames(1)).toBeUndefined();
    });

    it('remembers what it was asked, through anything in between', () => {
        const { characterController } = setup();
        expect(characterController.ask('door')).toBe(true);
        expect(characterController.ask('door')).toBe(false);
        expect(characterController.wanted).toBe('door');
    });

    integration('never snaps the view on any way of the chase: turn, speed of turn and its change stay bounded', () => {
        for (const [word] of entriesOf(PARKOUR)) {
            const { characterController } = setup();
            characterController.stance.send({ type: 'stand', station: `run:${word}` as Stand });
            let last: Pose | undefined;
            let rate = 0;
            const worst = { turn: 0, jerk: 0 };
            const dt = 1 / 60;
            for (let t = 0; t < runSeconds(word) + 0.5; t += dt) {
                const pose = characterController.guide(characterController.stance.send, dt, false);
                if (!pose) continue;
                if (last) {
                    const was = bearing(last).yaw;
                    const turn = turnBetween(was, bearing(pose).yaw) / dt;
                    worst.turn = Math.max(worst.turn, Math.abs(turn));
                    worst.jerk = Math.max(worst.jerk, Math.abs(turn - rate) / dt);
                    rate = turn;
                }
                last = pose;
            }
            // the head never turns faster than a runner's, nor builds its turn abruptly
            expect(worst.turn, word).toBeLessThan(MAX_TURN * 1.05);
            expect(worst.jerk, word).toBeLessThan(TURN_ACCEL * 2);
        }
    });
});

describe('the feet on every way of the run, with the motion asked for and with less', () => {
    const WAYS = [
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

    it.each([false, true])('goes the length of each, never off the ground, moving the body (reduced: %s)', (reduced) => {
        const { characterController, frames, move } = setup(reduced);
        for (const way of WAYS) {
            characterController.stance.send({ type: 'stand', station: `run:${way}` as never });
            const pose = frames(0.6);
            if (pose) expect(pose.position.every(Number.isFinite)).toBe(true);
        }

        expect(move).toHaveBeenCalled();
        expect(characterController.rush).toBeDefined();
    });

    it('is carried up the wrecked car as it falls, when the world says where its floor is', () => {
        const step = vi.fn();
        const onCar = vi.fn((at: [number, number, number]) => [at[0], at[1] + 1, at[2]] as [number, number, number]);
        const controller = new CharacterController({
            world: { inHub: () => true, rig: () => ({ position: [0, 0, 0], target: [0, 0, 1] }), onCar },
            body: { step, home: vi.fn(), moved: vi.fn(), hands: vi.fn(), landed: vi.fn(), gave: vi.fn(), passed: vi.fn() },
            settings: new Settings({ matches: () => false })
        });
        controller.stance.start();
        controller.stance.send({ type: 'stand', station: `run:${WRECK_WAY}` as never });
        for (let t = 0; t < 1; t += 0.05) controller.guide(controller.stance.send, 0.05, false);

        expect(onCar).toHaveBeenCalled();
    });
});

describe('the head never snaps up or down', () => {
    it('tips toward a look far above only as fast as it turns: building, then no faster than the most', () => {
        const { characterController } = setup();
        const level: Pose = { position: [0, 0, 0], target: [10, 0, 0] };
        const up: Pose = { position: [0, 0, 0], target: [10, 8, 0] };
        characterController.follow(level, 1 / 60);
        const pitches: number[] = [];
        for (let i = 0; i < 60; i++) {
            characterController.follow(up, 1 / 60);
            pitches.push(bearing(characterController.guided!).pitch);
        }
        const steps = pitches.map((p, i) => p - (pitches[i - 1] ?? 0));

        expect(steps[0]).toBeLessThanOrEqual((TURN_ACCEL / 60) * (1 / 60) + 1e-9);
        for (const step of steps) expect(step).toBeLessThanOrEqual(MAX_TURN / 60 + 1e-9);
        expect(pitches.at(-1)).toBeCloseTo(bearing(up).pitch, 1);
    });
});

describe('the feet on the street: going to a place', () => {
    /** How far (radians) the head is turned off the way the feet go, at each frame of the walk, with how far there is to go. */
    const approach = (reduced: boolean) => {
        const { characterController, frames } = setup(reduced);
        characterController.stance.send({ type: 'stand', station: 'mouth' });
        frames(2);
        characterController.stance.send({ type: 'stand', station: 'cafe' });
        const goal = standAt('cafe');
        const off = (pose: Pose) => {
            const h = characterController.feet.street.heading;
            const way = { position: pose.position, target: [pose.position[0] + Math.sin(h), pose.position[1], pose.position[2] + Math.cos(h)] as Pose['target'] };
            return Math.abs(turnBetween(bearing(pose).yaw, bearing(way).yaw));
        };
        const seen: { left: number; off: number }[] = [];
        for (let i = 0; i < 1200; i++) {
            const pose = frames(0.05)!;
            seen.push({ left: Math.hypot(pose.position[0] - goal.position[0], pose.position[2] - goal.position[2]), off: off(pose) });
            if (characterController.feet.street.target === undefined) break;
        }
        return seen;
    };

    it('turns the head to it more and more over the last of the way, not all at once on arriving, and not under reduced motion', () => {
        const [eased, calm] = [approach(false), approach(true)];
        const at = (seen: typeof eased, left: number) => seen.find((x) => x.left < left)!;
        // the same place on the way: the head is round further when it is eased in than when it is not asked to
        expect(at(eased, 14).off).toBeGreaterThan(at(calm, 14).off + 0.1);
        expect(at(eased, 30).off).toBeLessThan(at(eased, 14).off + 0.05);
        // eased: no frame is a jump
        // (till the last steps, where the feet themselves turn in to the place)
        const walking = eased.filter((x) => x.left > 8);
        for (let i = 1; i < walking.length; i++) expect(Math.abs(walking[i].off - walking[i - 1].off)).toBeLessThan(0.2);
    });
});

describe('the feet on the street: passing, halting and going on', () => {
    const toDoor = () => {
        const made = setup();
        const { characterController } = made;
        characterController.stance.send({ type: 'stand', station: 'mouth' });
        made.frames(2);
        characterController.stance.send({ type: 'stand', station: 'door' });
        return made;
    };

    it('tells each stand it goes by on the street, bound for where it is going', () => {
        const { frames, passed } = toDoor();
        frames(40);
        const nodes = passed.mock.calls.map(([node]) => node);
        expect(nodes).toEqual(expect.arrayContaining(['stall', 'cafe', 'lane1', 'lane2']));
        expect(nodes.indexOf('stall')).toBeLessThan(nodes.indexOf('cafe'));
        expect(nodes.indexOf('lane1')).toBeLessThan(nodes.indexOf('lane2'));
        expect(passed.mock.calls.every(([, bound]) => bound === 'door')).toBe(true);
    });

    it('halts where it stands when told, holds there, and goes on to where it was bound', () => {
        const { characterController, frames, passed } = toDoor();
        let halted: Pose | undefined;
        for (let i = 0; i < 800 && !halted; i++) {
            frames(0.05);
            if (passed.mock.calls.some(([node]) => node === 'lane1')) {
                characterController.halt();
                halted = frames(0.05);
            }
        }
        expect(halted).toBeDefined();
        const feet = characterController.feet.street;
        expect(feet.target).toBeUndefined();
        const held = frames(3)!;
        expect(Math.hypot(held.position[0] - halted!.position[0], held.position[2] - halted!.position[2])).toBeLessThan(0.3);
        characterController.resume();
        expect(feet.target).toBe('door');
        const on = frames(60)!;
        const door = standAt('door').position;
        expect(Math.hypot(on.position[0] - door[0], on.position[2] - door[2])).toBeLessThan(0.5);
    });

    it('does nothing for a resume when it is already on its way, or has nowhere to go', () => {
        const { characterController, frames } = toDoor();
        frames(1);
        const target = characterController.feet.street.target;
        characterController.resume();
        expect(characterController.feet.street.target).toBe(target);
        const idle = setup().characterController;
        idle.resume();
        expect(idle.feet.street.target).toBeUndefined();
    });
});

describe('the feet dodging what is thrown', () => {
    it('lifts the eyes over a thing for a hop and drops them under one for a duck, then back; never under reduced motion', () => {
        const heights = (reduced: boolean, kind: DodgeMove) => {
            const { characterController, frames } = setup(reduced);
            characterController.stance.send({ type: 'stand', station: 'out' });
            const still = frames(2)!.position[1];
            characterController.dodge(kind, 1.3);
            const seen: number[] = [];
            for (let i = 0; i < 60; i++) seen.push(frames(0.05)!.position[1] - still);
            return seen;
        };
        expect(Math.max(...heights(false, 'vault'))).toBeGreaterThan(0.5);
        expect(Math.min(...heights(false, 'slide'))).toBeLessThan(-1);
        expect(heights(false, 'slide').at(-1)).toBeCloseTo(0, 1);
        for (const kind of ['vault', 'slide', 'duck'] as const) for (const h of heights(true, kind)) expect(h).toBeCloseTo(0, 5);
    });

    it('braces, kicks and settles the eyes through a shot, and not at all under reduced motion', () => {
        const heights = (reduced: boolean) => {
            const { characterController, frames } = setup(reduced);
            characterController.stance.send({ type: 'stand', station: 'out' });
            const still = frames(2)!.position[1];
            characterController.aim(3.95);
            return Array.from({ length: 90 }, () => frames(0.05)!.position[1] - still);
        };
        const seen = heights(false);
        expect(Math.min(...seen)).toBeLessThan(-0.2);
        expect(seen.at(-1)).toBeCloseTo(0, 1);
        for (const h of heights(true)) expect(h).toBeCloseTo(0, 5);
    });

    it('a jump goes straight up: the eyes do not move aside nor the view turn', () => {
        const { characterController, frames } = setup(false);
        characterController.stance.send({ type: 'stand', station: 'out' });
        const still = frames(2)!;
        characterController.dodge('vault', 1.3);
        for (let i = 0; i < 40; i++) {
            const pose = frames(0.05)!;
            expect(pose.position[0]).toBeCloseTo(still.position[0], 5);
            expect(pose.position[2]).toBeCloseTo(still.position[2], 5);
            expect(pose.target[0] - pose.position[0]).toBeCloseTo(still.target[0] - still.position[0], 1);
        }
    });
});

/** One run of the way named `word` at 60 fps: each frame's time, heading, turn rate and lean, and where the eyes are. */
const runOf = (word: ChaseWay) => {
    const { characterController } = setup();
    characterController.stance.send({ type: 'stand', station: `run:${word}` as Stand });
    const dt = 1 / 60;
    const frames: { t: number; yaw: number; rate: number; lean: number; at: [number, number] }[] = [];
    let last: number | undefined;
    for (let t = 0; t < runSeconds(word) + 1; t += dt) {
        const pose = characterController.guide(characterController.stance.send, dt, false) as Pose | undefined;
        if (!pose) continue;
        const yaw = bearing(pose).yaw;
        frames.push({ t, yaw, rate: last === undefined ? 0 : turnBetween(last, yaw) / dt, lean: characterController.lean, at: [pose.position[0], pose.position[2]] });
        last = yaw;
    }
    return frames;
};

/**
 * Each corner of a way (both its stretches at least `LONG` long, turning at least 20°): its angle,
 * the most the head leans about it, the share of it the head has turned as the feet reach it, and
 * the seconds the head takes to settle after (none: it had not within 1.5 s). `held`: a move holds
 * the eyes there (they look where it lands), or the corner before is too near for the head to have
 * finished it: its lead is not held to the standard (`RUN_FEEL.corner`).
 */
const LONG = 4;
const cornersOf = (word: ChaseWay) => {
    const points = pointsOf(word);
    const frames = runOf(word);
    const heading = (a: number[], b: number[]) => Math.atan2(b[2] - a[2], b[0] - a[0]);
    const flat = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[2] - a[2]);
    const corners: { at: number; angle: number; lean: number; lead: number; settle: number | undefined; held: boolean; straight: boolean }[] = [];
    for (let i = 1; i < points.length - 1; i++) {
        const [a, b] = [heading(points[i - 1], points[i]), heading(points[i], points[i + 1])];
        const angle = Math.abs(turnBetween(a, b));
        if (angle < 0.35 || flat(points[i - 1], points[i]) < LONG || flat(points[i], points[i + 1]) < LONG) continue;
        let k = 0;
        frames.forEach((f, j) => {
            if (flat([f.at[0], 0, f.at[1]], points[i]) < flat([frames[k].at[0], 0, frames[k].at[1]], points[i])) k = j;
        });
        const now = frames[k].t;
        const near = frames.filter((f) => f.t > now - 0.8 && f.t < now + 1.2);
        const after = frames.filter((f) => f.t > now && f.t < now + 1.5);
        const settled = after.find((f, j) => j > 2 && after.slice(j).every((g) => Math.abs(g.rate) < 0.15));
        const moved = (PARKOUR[word] ?? []).some((m) => i - 1 >= m.at - 1 && i - 1 <= m.at + (m.span ?? 1));
        const before = i > 1 && Math.abs(turnBetween(heading(points[i - 2], points[i - 1]), a)) > 0.35 && flat(points[i - 1], points[i]) < 12;
        corners.push({
            at: i,
            angle,
            lean: Math.max(...near.map((f) => Math.abs(f.lean))),
            lead: (Math.sign(turnBetween(a, b)) * turnBetween(a, frames[k].yaw)) / angle,
            settle: settled && settled.t - now,
            held: moved || before,
            // a straight after it long enough to settle in, at a run
            straight: flat(points[i], points[i + 1]) >= RUN_PACE * RUN_FEEL.corner.settle
        });
    }
    return corners;
};

describe('the feel of a run (RUN_FEEL), from the reference run into the alley', () => {
    it('reaches on the reference (leg 3’s shotengai and arches) the numbers that are the standard', () => {
        for (const word of ['shotengai', 'arches'] as const) {
            const corners = cornersOf(word);
            expect(corners.length, word).toBeGreaterThan(3);
            for (const c of corners) {
                expect(c.lean, `${word} ${c.at}`).toBeGreaterThanOrEqual(Math.min(LEAN.most, RUN_FEEL.corner.lean * c.angle) * 0.9);
                if (!c.held) expect(c.lead, `${word} ${c.at}`).toBeGreaterThanOrEqual(RUN_FEEL.corner.lead);
            }
        }
    });

    integration('brings every way of the chase to it: lean on every corner, the eyes leading into it, the same settle', () => {
        const under: string[] = [];
        for (const word of CHASE_WAYS) {
            const corners = cornersOf(word);
            corners.forEach((c) => {
                const name = `${word} corner ${c.at} (${Math.round((c.angle * 180) / Math.PI)}°)`;
                const lean = Math.min(LEAN.most, RUN_FEEL.corner.lean * c.angle);
                if (c.lean < lean * 0.9) under.push(`${name}: lean ${c.lean.toFixed(3)} < ${lean.toFixed(3)}`);
                if (!c.held && c.lead < RUN_FEEL.corner.lead) under.push(`${name}: lead ${c.lead.toFixed(2)} < ${RUN_FEEL.corner.lead}`);
                // one with a straight after it: settled in the reference's time
                if (!c.held && c.straight && (c.settle ?? Infinity) > RUN_FEEL.corner.settle) under.push(`${name}: settles in ${c.settle?.toFixed(2) ?? '>1.5'} s`);
            });
        }
        expect(under).toEqual([]);
    });

    it('leans not at all under reduced motion', () => {
        const { characterController, frames } = setup(true);
        characterController.stance.send({ type: 'stand', station: 'run:arches' });
        for (let i = 0; i < 100; i++) {
            frames(0.05);
            expect(characterController.lean).toBe(0);
        }
    });
});

describe('the head at an intersection and at the fall’s start (RUN_FEEL)', () => {
    it('turns to a way at the end of a run as a runner does: leaning into the turn, then settled and level', () => {
        const { characterController, frames } = setup();
        characterController.stance.send({ type: 'stand', station: 'run:crossing' });
        frames(runSeconds('crossing') + 1);
        const at = characterController.guided!.position;
        // a way off to the side is typed: the head comes round to it
        characterController.direct([at[0] + 40, at[1], at[2] - 5]);
        let most = 0;
        for (let i = 0; i < 20; i++) {
            frames(0.05);
            most = Math.max(most, Math.abs(characterController.lean));
        }
        expect(most).toBeGreaterThan(0.03);
        expect(most).toBeLessThanOrEqual(LEAN.most);
        frames(2);
        expect(Math.abs(characterController.lean)).toBeLessThan(0.005);
    });

    it('runs the fall’s alley with the run’s gait, then rocks on the edge as before', () => {
        const { characterController, frames } = setup();
        characterController.stance.send({ type: 'stand', station: 'falling' });
        frames(FALL_START + 0.6);
        expect(Number.isFinite(characterController.lean)).toBe(true);
        const quiet = setup(true);
        quiet.characterController.stance.send({ type: 'stand', station: 'falling' });
        quiet.frames(FALL_START + 0.6);
        expect(quiet.characterController.lean).toBe(0);
    });
});

describe('a steady camera on the runs', () => {
    it('rises and falls with each stride only a small step, damped: no jolt at each foot', () => {
        const { characterController } = setup();
        characterController.stance.send({ type: 'stand', station: 'run:crossing' });
        const heights: number[] = [];
        for (let t = 0; t < runSeconds('crossing') - 0.3; t += 1 / 60) {
            const pose = characterController.guide(characterController.stance.send, 1 / 60, false) as Pose | undefined;
            if (pose && t > 0.5) heights.push(pose.position[1]);
        }
        // the crossing is flat: what moves the eyes is the stride
        expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(RUN_FEEL.bob.most + 0.01);
        const jerk = heights.slice(2).map((h, i) => Math.abs(h - 2 * heights[i + 1] + heights[i]));
        expect(Math.max(...jerk)).toBeLessThan(0.01);
    });

    it('never rolls the view past the lean’s cap on any way of the chase', () => {
        for (const word of CHASE_WAYS) {
            const { characterController } = setup();
            characterController.stance.send({ type: 'stand', station: `run:${word}` as Stand });
            for (let t = 0; t < runSeconds(word) + 0.5; t += 1 / 30) {
                characterController.guide(characterController.stance.send, 1 / 30, false);
                expect(Math.abs(characterController.lean), word).toBeLessThanOrEqual(LEAN.most + 1e-9);
            }
        }
    });
});
