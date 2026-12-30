/**
 * Everyone going about the street on foot, simulated: each strolls its own stretch keeping to a
 * side, steers round whoever is in the way, turns as bodies turn (never on the spot in one go),
 * stops to look at things, and now and then steps into an alley and comes out again. Nobody
 * walks through anybody, and nobody comes close to where you stand. Each is a machine of its
 * own (`strolling`, `pausing`, `entering`, `lingering`, `leaving`). Seeded and pure: time in,
 * stances out (`engine/voxels/figures.ts` draws them).
 */
import { State, StateMachine } from '#lib/core/machine/state-machine';
import { rng } from '#lib/core/data/rng';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Figure, FigurePart, Stance } from '#lib/engine/voxels/figures/jointed-figures';
import { Material } from '#lib/engine/voxels/town';
import { ALLEYS, DARK } from '#lib/visit/street/buildings/side-alleys';
import { personFigure, type Look } from '#lib/engine/voxels/figures/person';
import { COATS, dogFigure, dogStance, personStance, robotFigure, type Motion } from './folk';
import { ACROSS, AXIS, HALF, PAVED, PAVEMENT, ROAD, STALL, STAND_ASIDE, STANDS, streetPoint } from '#lib/visit/street/layout';
import { turnedFigure } from './turned';

/** The fastest anyone turns (radians a second): about face takes a second and a half. */
export const TURN = 2.2;
/** How fast a walker picks up and sheds speed. */
const ACCEL = 5;
/** The most anyone is shifted at once to keep apart or keep in. */
const NUDGE = 0.12;
/** The nearest anyone comes to the line you walk. */
const CLEAR = 5.2;

/** How far across the street you are at `s` along it, walking from stand to stand. */
const youAt = (s: number) => {
    const marks = (['mouth', 'stall', 'cafe', 'alley'] as const).map((id) => [STANDS[id], STAND_ASIDE[id] ?? 0] as const);
    for (let i = 1; i < marks.length; i++) {
        const [[s0, u0], [s1, u1]] = [marks[i - 1], marks[i]];
        if (s >= s0 && s <= s1) return u0 + ((u1 - u0) * (s - s0)) / (s1 - s0);
    }
    return 0;
};

type ZoneId = 'left' | 'right' | 'pavement' | 'road';

type Zone = {
    from: number;
    to: number;
    /** The strip across the street open there: the lane going up it, and the one coming back. */
    lanes: (s: number) => readonly [up: number, back: number];
};

const ZONES: Record<ZoneId, Zone> = {
    // left of you, wide where it can be, giving you room where you cross toward the café
    left: { from: 22, to: 286, lanes: (s) => [Math.min(0, youAt(s)) - CLEAR, -11.6] },
    // right of you, narrow: short of the stall's stools
    right: { from: 24, to: 288, lanes: () => [CLEAR, 7] },
    // the right-hand pavement of the long end
    pavement: { from: 99, to: 272, lanes: () => [11.5, 13.5] },
    // between them, the bike's
    road: { from: 99, to: 290, lanes: () => [8.9, 9.4] }
};

type Walking = 'strolling' | 'pausing' | 'entering' | 'lingering' | 'leaving' | 'staring';

type FolkWalkingStateProps = { to: readonly Walking[] };

/** One way of going about the street: it may stop for, or move on to, a few others. */
class FolkWalkingState extends State<Walking> {
    constructor(private readonly props: FolkWalkingStateProps) {
        super();
    }

    get to(): readonly Walking[] {
        return this.props.to;
    }
}

type FolkMachineProps = { id: string; initial: Walking };

/** What a walker is doing: strolling, pausing, going into an alley, lingering, leaving, staring. */
class FolkMachine extends StateMachine<Walking> {
    constructor(props: FolkMachineProps) {
        const { id, initial } = props;
        super({
            id,
            initial,
            states: {
                strolling: new FolkWalkingState({ to: ['pausing', 'entering', 'staring'] }),
                pausing: new FolkWalkingState({ to: ['strolling', 'staring'] }),
                entering: new FolkWalkingState({ to: ['lingering', 'staring'] }),
                lingering: new FolkWalkingState({ to: ['leaving', 'staring'] }),
                leaving: new FolkWalkingState({ to: ['strolling', 'staring'] }),
                staring: new FolkWalkingState({ to: ['strolling'] })
            }
        });
    }
}

type Kind = 'person' | 'dog' | 'robot' | 'bike';

export type Walker = {
    kind: Kind;
    zone: ZoneId;
    /** Along the street and across it, and which way it faces (0: toward the arcade). */
    s: number;
    u: number;
    heading: number;
    speed: number;
    cruise: number;
    /** Which way along the street it is bound. */
    dir: 1 | -1;
    radius: number;
    walked: number;
    machine: FolkMachine;
    /** Seconds until it next stops, or starts again. */
    timer: number;
    /** While pausing: which way it turns to. */
    faces: number;
    /** How far its head is turned. */
    glance: number;
    seed: number;
    random: () => number;
    look?: Look;
    /** A dog on a lead: whose. */
    owner?: Walker;
    /** The alley it visits now and then, and the points it goes by. */
    errand?: { alley: number; wait: number; route: [s: number, u: number][] };
};

type Sort = {
    kind: Kind;
    zone: ZoneId;
    cruise: number;
    look?: Look;
    alley?: number;
    leads?: boolean;
};

/** What everyone has stopped to look at: you; and whether they come at you as you pass. */
export type Watched = { s: number; u: number; lunge: boolean };

/** The last of them has stopped to stare this many seconds after the first. */
const NOTICING = 1.2;
/** How near you come before a turned one comes for you, and how fast it comes. */
export const LUNGE = { from: 24, speed: 7, clear: 6.5 } as const;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, a: number, b: number) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), v));

/** A person's looks, from their seed. Umbrellas only where there is room for them. */
const lookOf = (random: () => number, room: boolean): Look => {
    const seed = random();
    const heads = ['hair', 'long', 'hood', 'cap'] as const;
    const carries = [undefined, undefined, 'bag', 'pack', 'box'] as const;
    const umbrella = random() < 0.3 && room;
    return {
        seed,
        height: 0.88 + random() * 0.2,
        head: heads[Math.floor(random() * heads.length)],
        umbrella,
        carries: carries[Math.floor(random() * carries.length)],
        lit: random() < 0.3
    };
};

/** Who is out: how many of each, where, and how fast. */
const cast = (random: () => number): Sort[] => {
    const people = (zone: ZoneId, many: number, more: (i: number) => Partial<Sort> = () => ({})): Sort[] =>
        Array.from({ length: many }, (_, i) => ({
            kind: 'person' as const,
            zone,
            cruise: 2.8 + random() * 2.2,
            look: lookOf(random, zone === 'left'),
            ...more(i)
        }));
    return [
        // the robots first: they start nearest the dark alley, which they stop at
        { kind: 'robot', zone: 'left', cruise: 3.6 },
        { kind: 'robot', zone: 'left', cruise: 4.4 },
        ...people('left', 16, (i) => ({
            leads: i === 3 || i === 10,
            alley: i === 6 ? 2 : undefined
        })),
        ...people('right', 13),
        ...people('pavement', 9, (i) => ({ alley: i === 2 ? 1 : undefined })),
        { kind: 'dog', zone: 'pavement', cruise: 4.8 },
        { kind: 'bike', zone: 'road', cruise: 13 }
    ];
};

/** Where the dog sits by the stall, hoping. */
export const STALL_DOG: Vec3Tuple = [STALL.side * (HALF - 6.75), ROAD, STALL.s + 11.5];

/** The bike's rider, not jointed: two wheels, a frame, a rider hunched over, dinner behind. */
const bikeFigure = (seed: number): Figure => {
    const box = (at: Vec3Tuple, size: Vec3Tuple, material: FigurePart['material']) => ({
        at,
        size,
        material
    });
    return {
        seed,
        joints: [],
        parts: [
            box([-1.5, 0.8, 0], [1.6, 1.6, 0.3], Material.Trim),
            box([1.5, 0.8, 0], [1.6, 1.6, 0.3], Material.Trim),
            box([0, 1.5, 0], [3, 0.35, 0.45], Material.Metal),
            box([-0.1, 2.9, 0], [0.9, 1.9, 1.1], Material.Cloth),
            box([0.35, 4.3, 0], [0.85, 0.85, 0.85], Material.Skin),
            box([0.35, 4.85, 0], [0.95, 0.35, 0.95], Material.Hair),
            box([-1.8, 2.9, 0], [1.5, 1.6, 1.6], Material.Paint),
            box([2.2, 2, 0], [0.3, 0.5, 0.5], Material.Screen),
            box([-2.6, 2.3, 0], [0.12, 0.35, 0.9], Material.TailLight)
        ]
    };
};

/** A lead, drawn as a string of beads of light between a hand and a collar. */
const BEADS = 9;
const bead = (seed: number): Figure => ({
    seed,
    joints: [],
    parts: [{ at: [0, 0, 0], size: [0.16, 0.16, 0.16], material: Material.Neon }]
});

/** The ground under `u`: the road, or up on a pavement or in an alley. */
const ground = (u: number) => {
    const k = clamp((Math.abs(u) - (HALF - PAVEMENT.wide - 0.4)) / 0.8, 0, 1);
    return ROAD + (PAVED - ROAD) * k;
};

/** The way a heading points, in the world. */
const facingOf = (heading: number): [number, number] => {
    const [ds, du] = [Math.cos(heading), Math.sin(heading)];
    return [AXIS[0] * ds + ACROSS[0] * du, AXIS[1] * ds + ACROSS[1] * du];
};

export type CrowdProps = {
    seed?: number;
};

export class Crowd {
    readonly walkers: Walker[] = [];
    readonly figures: Figure[];
    private time = 0;
    /** What they all watch, and since when. */
    private watched: Watched | undefined;
    private since = 0;

    constructor(props: CrowdProps = {}) {
        const { seed = 61 } = props;
        const random = rng(seed);
        const sorts = cast(random);
        const placed: Record<ZoneId, number> = { left: 0, right: 0, pavement: 0, road: 0 };
        const many = (zone: ZoneId) => sorts.filter((s) => s.zone === zone).length;
        const dogs: Walker[] = [];
        for (const sort of sorts) {
            const zone = ZONES[sort.zone];
            const i = placed[sort.zone]++;
            const dir = i % 2 ? -1 : 1;
            const s = zone.from + ((i + 0.5) / many(sort.zone)) * (zone.to - zone.from);
            const walker = this.walker(sort, s, zone.lanes(s)[dir > 0 ? 0 : 1], dir, rng(seed + i * 97 + many(sort.zone) * 7));
            this.walkers.push(walker);
            if (sort.leads) {
                const dog = this.walker({ kind: 'dog', zone: sort.zone, cruise: sort.cruise * 1.6 }, s - dir * 2.6, walker.u, dir, rng(seed + i * 131));
                dog.owner = walker;
                dogs.push(dog);
            }
        }
        this.walkers.push(...dogs);
        // the one by the stall, sitting for good
        const sitter = this.walker({ kind: 'dog', zone: 'road', cruise: 0 }, STALL_DOG[2], STALL_DOG[0], -1, rng(5));
        sitter.machine.stop();
        sitter.machine.startAt('pausing');
        sitter.timer = Infinity;
        sitter.faces = Math.PI;
        this.walkers.push(sitter);

        this.figures = [...this.walkers.map((w, i) => this.figureOf(w, i)), ...dogs.flatMap((d) => Array.from({ length: BEADS }, () => bead(d.seed)))];
    }

    private walker = (sort: Sort, s: number, u: number, dir: 1 | -1, random: () => number): Walker => {
        const machine = new FolkMachine({ id: `${sort.kind}`, initial: 'strolling' });
        machine.start();
        const radius = {
            person: sort.look?.umbrella ? 1.3 : 0.85,
            dog: 1.05,
            robot: 1.05,
            bike: 1
        };
        const heading = dir > 0 ? 0 : Math.PI;
        return {
            kind: sort.kind,
            zone: sort.zone,
            s,
            u,
            heading,
            speed: sort.cruise,
            cruise: sort.cruise,
            dir,
            radius: radius[sort.kind],
            walked: 0,
            machine,
            timer: 4 + random() * 18,
            faces: heading,
            glance: 0,
            seed: sort.look?.seed ?? random(),
            random,
            look: sort.look,
            errand: sort.alley === undefined ? undefined : { alley: sort.alley, wait: 6 + random() * 20, route: [] }
        };
    };

    private figureOf = (w: Walker, i: number): Figure => {
        if (w.kind === 'person') return turnedFigure(personFigure(w.look!), w.look!);
        if (w.kind === 'robot') return robotFigure(w.seed);
        if (w.kind === 'bike') return bikeFigure(w.seed);
        return dogFigure(COATS[i % COATS.length], w.seed);
    };

    /** On by `dt` seconds, in steps short enough that nobody steps through anybody. */
    step = (dt: number) => {
        for (let left = Math.min(dt, 0.5); left > 1e-6; left -= 0.05) this.advance(Math.min(left, 0.05));
    };

    /** Everyone stops to look at `you` (nothing: they go about their business again). */
    watch = (you: Watched | undefined) => {
        if (you && !this.watched) this.since = this.time;
        this.watched = you;
    };

    /** Stop to stare, each in their own moment, or go back to walking. */
    private notice = (w: Walker) => {
        if (w.kind !== 'person') return;
        const due = !!this.watched && this.time - this.since >= w.seed * NOTICING;
        if (due && w.machine.state !== 'staring') w.machine.go('staring');
        else if (!this.watched && w.machine.state === 'staring') w.machine.go('strolling');
    };

    /** Staring: turned to you; and as you pass, once turned, in at you but never onto your way. */
    private stare = (w: Walker) => {
        const you = this.watched!;
        const bearing = Math.atan2(you.u - w.u, you.s - w.s);
        w.faces = bearing;
        w.glance = clamp(wrap(bearing - w.heading), -1.4, 1.4);
        const stay = { s: w.s, u: w.u, speed: 0 };
        const far = Math.hypot(you.s - w.s, you.u - w.u);
        const beside = Math.abs(w.u - you.u) - LUNGE.clear;
        if (!you.lunge || far > LUNGE.from || beside < 0.4 || Math.abs(w.u) > HALF - 4) return stay;
        return { s: you.s, u: you.u + Math.sign(w.u - you.u) * LUNGE.clear, speed: LUNGE.speed };
    };

    private advance = (dt: number) => {
        this.time += dt;
        for (const w of this.walkers) {
            this.notice(w);
            const goal = w.owner ? this.heel(w) : this.intent(w, dt);
            this.move(w, goal, dt);
        }
        for (let pass = 0; pass < 4; pass++) this.separate();
    };

    /** What a walker means to do: where it is heading, how fast, and which way it turns if still. */
    private intent = (w: Walker, dt: number): { s: number; u: number; speed: number } => {
        const zone = ZONES[w.zone];
        const { machine, random } = w;
        w.timer -= dt;
        if (w.errand) w.errand.wait -= dt;
        const stay = { s: w.s, u: w.u, speed: 0 };
        const dark = w.zone === 'left' ? Math.abs(w.s - (DARK.s + DARK.wide / 2)) : Infinity;
        switch (machine.state) {
            case 'staring':
                return this.stare(w);
            case 'pausing':
                w.glance = Math.sin(this.time * 0.9 + w.seed * 20) * 0.7 * (w.kind === 'robot' ? 0 : 1);
                if (w.timer <= 0) {
                    machine.go('strolling');
                    w.timer = 8 + random() * 20;
                }
                return stay;
            case 'lingering':
                w.glance = Math.sin(this.time * 1.2 + w.seed * 11) * 0.8;
                if (w.timer <= 0) {
                    const { s, side } = ALLEYS[w.errand!.alley];
                    const back = s + ALLEYS[w.errand!.alley].wide / 2 + 0.85;
                    w.errand!.route = [
                        [back, side * (HALF - 4.5)],
                        // the middle of its strip, so the turn out of the alley never carries it wide
                        [back + w.dir * 4, (zone.lanes(back)[0] + zone.lanes(back)[1]) / 2]
                    ];
                    machine.go('leaving');
                }
                return stay;
            case 'entering':
            case 'leaving': {
                const route = w.errand!.route;
                const [s, u] = route[0];
                if (Math.hypot(s - w.s, u - w.u) < 0.8) route.shift();
                if (!route.length) {
                    if (machine.state === 'entering') {
                        machine.go('lingering');
                        w.timer = 4 + random() * 6;
                    } else {
                        machine.go('strolling');
                        w.errand!.wait = 25 + random() * 30;
                    }
                }
                return { s, u, speed: Math.min(w.cruise, 2) };
            }
        }
        // strolling: turn back at the ends of its stretch
        if (w.s > zone.to) w.dir = -1;
        if (w.s < zone.from) w.dir = 1;
        const errand = w.errand;
        if (errand && errand.wait <= 0) {
            const { s, side } = ALLEYS[errand.alley];
            const mouth = s + ALLEYS[w.errand!.alley].wide / 2 + 0.85;
            if (Math.abs(w.s - (mouth - w.dir * 3.5)) < 3) {
                errand.route = [
                    [mouth, side * (HALF - 4.5)],
                    [mouth, side * (HALF + 7)]
                ];
                machine.go('entering');
                return { s: mouth, u: side * (HALF - 4.5), speed: Math.min(w.cruise, 2) };
            }
        }
        // past the dark alley they hurry, and look; the robots stop and stare into it
        w.glance = 0;
        if (w.kind === 'robot' && dark < 2 && w.timer <= 3) {
            w.faces = -Math.PI / 2;
            w.timer = 4 + random() * 4;
            machine.go('pausing');
            return stay;
        }
        if (dark < 9 && w.kind === 'person') w.glance = clamp(wrap(-Math.PI / 2 - w.heading), -1, 1);
        if (w.timer <= 0) {
            // only where there is room to be walked round, and never beside the dark
            if (w.zone === 'left' && dark > 12) {
                // mostly the shopfronts, now and then back across the road
                w.faces = random() < 0.65 ? -Math.PI / 2 : Math.PI / 2;
                w.timer = 2 + random() * 4;
                machine.go('pausing');
                return stay;
            }
            w.timer = 8 + random() * 20;
        }
        const ahead = w.s + w.dir * 4;
        const lane = zone.lanes(ahead)[w.dir > 0 ? 0 : 1];
        const hurry = dark < 9 && w.kind === 'person' ? 1.5 : 1;
        return { s: ahead, u: lane, speed: w.cruise * hurry };
    };

    /** A dog on its lead keeps a couple of paces behind whoever has the other end. */
    private heel = (w: Walker) => {
        const owner = w.owner!;
        const s = owner.s - Math.cos(owner.heading) * 2.8;
        const u = owner.u - Math.sin(owner.heading) * 2.8;
        const far = Math.hypot(s - w.s, u - w.u);
        w.glance = 0;
        return { s, u, speed: far < 0.5 ? 0 : Math.min(w.cruise, far * 2.2) };
    };

    /** Turn toward the goal, no faster than a body turns, and go as fast as the turn allows. */
    private move = (w: Walker, goal: { s: number; u: number; speed: number }, dt: number) => {
        let { u } = goal;
        let speed = goal.speed;
        // whoever is in the way: ease round them, and slow if close behind
        if (speed > 0)
            for (const other of this.walkers) {
                if (other === w || other === w.owner || other.owner === w) continue;
                const [ds, du] = [other.s - w.s, other.u - w.u];
                const ahead = ds * Math.cos(w.heading) + du * Math.sin(w.heading);
                const need = w.radius + other.radius;
                if (ahead <= 0 || ahead > need + 3 || Math.abs(u - other.u) >= need) continue;
                u = other.u + (u >= other.u ? need : -need);
                if (Math.abs(du) < need * 0.8) speed *= clamp((ahead - need) / 2.5, 0.25, 1);
            }
        const still = goal.speed === 0;
        const toward = still ? (w.machine.state === 'pausing' || w.machine.state === 'staring' ? w.faces : w.heading) : Math.atan2(u - w.u, goal.s - w.s);
        const off = wrap(toward - w.heading);
        w.heading = wrap(w.heading + clamp(off, -TURN * dt, TURN * dt));
        const wants = speed * clamp(Math.cos(off), 0.2, 1);
        w.speed += clamp(wants - w.speed, -ACCEL * 2 * dt, ACCEL * dt);
        const step = w.speed * dt;
        w.s += Math.cos(w.heading) * step;
        w.u += Math.sin(w.heading) * step;
        w.walked += step;
        this.keepIn(w);
    };

    /** Nobody leaves their strip of the street, but to go into an alley. */
    private keepIn = (w: Walker) => {
        const { state } = w.machine;
        if (state === 'entering' || state === 'lingering' || state === 'leaving') return;
        if (state === 'staring') return this.offYourWay(w);
        if (!w.cruise) return;
        const [a, b] = ZONES[w.zone].lanes(w.s);
        // eased back, never snapped: coming out of an alley it is still on its way
        w.u += clamp(clamp(w.u, a, b) - w.u, -NUDGE * 3.5, NUDGE * 3.5);
    };

    /** Turned and coming at you, none ends up on your way: eased back off it. */
    private offYourWay = (w: Walker) => {
        const you = this.watched;
        if (!you?.lunge || Math.hypot(you.s - w.s, you.u - w.u) > LUNGE.from) return;
        const du = w.u - you.u;
        const short = LUNGE.clear - Math.abs(du);
        if (short > 0) w.u += Math.sign(du || 1) * Math.min(short, NUDGE);
    };

    /** No two overlap: push them apart, and along the street where there is no room across. */
    private separate = () => {
        for (let i = 0; i < this.walkers.length; i++)
            for (let j = i + 1; j < this.walkers.length; j++) {
                const [a, b] = [this.walkers[i], this.walkers[j]];
                const need = a.owner === b || b.owner === a ? 1.9 : a.radius + b.radius;
                let [ds, du] = [b.s - a.s, b.u - a.u];
                const far = Math.hypot(ds, du);
                if (far >= need) continue;
                // whoever is standing still holds their ground
                const [wa, wb] = [a.speed > 0.2 ? 1 : 0.15, b.speed > 0.2 ? 1 : 0.15];
                const push = Math.min(need - far, NUDGE) / (wa + wb);
                const [ns, nu] = far > 1e-4 ? [ds / far, du / far] : [1, 0];
                a.s -= ns * push * wa;
                a.u -= nu * push * wa;
                b.s += ns * push * wb;
                b.u += nu * push * wb;
                this.keepIn(a);
                this.keepIn(b);
                [ds, du] = [b.s - a.s, b.u - a.u];
                if (Math.hypot(ds, du) >= need - 1e-3) continue;
                const along = Math.min(Math.sqrt(Math.max(0, need * need - du * du)) - Math.abs(ds), NUDGE);
                const way = ds >= 0 ? 1 : -1;
                a.s -= (way * along * wa) / (wa + wb);
                b.s += (way * along * wb) / (wa + wb);
            }
    };

    private motion = (w: Walker): Motion => ({
        walked: w.walked,
        speed: w.speed,
        time: this.time,
        glance: w.glance
    });

    private at = (w: Walker): Vec3Tuple => streetPoint(w.s, w.u, ground(w.u));

    private stanceOf = (w: Walker): Stance => {
        const place = { at: this.at(w), facing: facingOf(w.heading) };
        if (w.kind === 'person') return { ...place, ...personStance(w.look!, this.motion(w)) };
        if (w.kind === 'bike') return place;
        const sniffs = w.machine.state === 'pausing' && w.kind === 'dog' && w.cruise ? 0.7 : 0;
        return { ...place, ...dogStance(w.seed, this.motion(w), sniffs, w.kind === 'dog') };
    };

    /** How everyone is now, in the order of `figures`; those `hidden` says are not drawn. */
    stances = (hidden?: (walker: Walker) => boolean): Stance[] => {
        const stances = this.walkers.map((w): Stance => ({
            ...this.stanceOf(w),
            hidden: hidden?.(w)
        }));
        for (const dog of this.walkers.filter((w) => w.owner)) {
            const owner = dog.owner!;
            const hand = this.at(owner);
            const collar = this.at(dog);
            const gone = hidden?.(owner) || hidden?.(dog);
            for (let i = 0; i < BEADS; i++) {
                const k = (i + 0.5) / BEADS;
                const sag = Math.sin(k * Math.PI) * 0.45;
                stances.push({
                    at: [hand[0] + (collar[0] - hand[0]) * k, hand[1] + 2.7 + (collar[1] + 1.9 - hand[1] - 2.7) * k - sag, hand[2] + (collar[2] - hand[2]) * k],
                    facing: [1, 0],
                    hidden: gone
                });
            }
        }
        return stances;
    };
}
