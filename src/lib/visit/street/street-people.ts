import type { Deed } from '#lib/kit/explore';
import { AISLE, blockOf } from '#lib/visit/street/ways/moves';
import { isChaseWay, LEGS } from '#lib/visit/street/ways/street-chase';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { posedFigure, posedStances, type Person } from '#lib/engine/voxels/figures/person';
import { MAN, PEOPLE } from '#lib/visit/street/folk/people';
import { type Walker } from '#lib/visit/street/folk/crowd';
import { personFigure } from '#lib/engine/voxels/figures/person';
import { personStance } from '#lib/visit/street/folk/folk';
import { CHARGE, ENCOUNTER, PACK } from '#lib/visit/street/plunge/pack';
import { ALLEY, ALLEY_LEDGE } from '#lib/visit/street/buildings/chase-alley';
import { chaserLook } from '#lib/visit/street/ways/chasers';
import { CHASED, turnedAt, turnedFigure, twitch, TWITCHING, watching, WATCHING, writhe } from '#lib/visit/street/folk/turned';
import { EYES } from '#lib/visit/street/buildings/stands';
import { figureMatrices, type Figure, type Stance } from '#lib/engine/voxels/figures/jointed-figures';
import { ARCADE, STREET_FRAME, gridOf } from './layout';
import { HUSKS } from '#lib/visit/street/town/processes';
import { FLOOR, streetPoint } from './street';
import type { StreetSet } from './street-set';

/** How much larger than his own the cubes of the scan over the man are. */
const PUFF = 1.12;

/** The deeds that begin a fight (`COMES` in the story). */
const FIGHT_DEEDS = ['pounce', 'rush', 'swarm', 'block', 'climb', 'aisle'];
/** Which of the pack ride the wrecked car in the flyby: the last of them, far back in the mass. */
const RIDERS = [PACK.many - 2, PACK.many - 3, PACK.many - 4];
/** The seconds over which the street empties once the city has woken. */
const EMPTIES = 2;
/** Seconds those staying put take to come round to you, and how far back the pack comes from. */
const STARING = 1.6;
const OUT_OF_ARCADE = 31;

/** The legs whose fights charge at you out of the way ahead (owner, 2026-12-27: the first three; later legs are roofs and stairs with no open way ahead). */
const CHARGING: readonly string[] = ['chase2', 'chase3'];
/** The first leg's fights come from behind, between you and the mouth, and never from under the arcade: no further along the street than this. */
const FIRST_FROM = ARCADE.s - 20;

/** Who is on the street: the crowd, the regulars and the pack after you, as the city's change has reached them. */
/** A husk over ground that has fallen drops (`g` units a second squared) and is gone after `gone` seconds. */
const DROP = { g: 40, gone: 0.9 } as const;

type StreetPeopleProps = { host: StreetSet };

export class StreetPeople {
    constructor(private readonly props: StreetPeopleProps) {}

    private get host() {
        return this.props.host;
    }

    readonly chaserLooks = Array.from({ length: PACK.many }, (_, i) => chaserLook(i));
    /** Each person as last drawn, by slot. */
    private readonly bodies = new Map<number, { figure: Figure; stance: Stance }>();
    readonly chaserFigures = this.chaserLooks.map((look) => turnedFigure(personFigure(look), look));
    readonly regularFigures = PEOPLE.map((p) => turnedFigure(posedFigure(p), p.look));

    /**
     * Once the city has woken the street empties of animals and machines, each in their own
     * moment. Its people stay, to turn on you.
     */
    gone = (seed: number) => this.host.alive !== undefined && this.host.alive > seed * EMPTIES;

    /** Whether someone is not to be drawn: their ground has fallen, or the opening is over. */
    private left = (seed: number, at: Vec3Tuple) => (this.host.at === undefined ? this.gone(seed) : this.host.fallen(at));

    private walkerGone = (w: Walker) => (w.kind === 'person' ? this.left(w.seed, streetPoint(w.s, w.u, FLOOR + 1)) : this.gone(w.seed));

    /** A person's stance, as far as the change has got with them. */
    private changed = (stance: Stance, figure: Figure, seed: number, reach = 0): Stance => {
        if (!WATCHING.includes(this.host.at ?? '')) return stance;
        const { turn, glitch } = turnedAt(seed, this.host.turning, this.host.steadyLight);
        const jolt = !this.host.steadyLight && TWITCHING.includes(this.host.at!) ? twitch(seed, this.host.time) : 0;
        return {
            ...stance,
            angles: writhe(figure, stance.angles, this.host.idle(), seed, reach),
            turn,
            glitch: Math.max(glitch, jolt)
        };
    };

    crowdStances = () => {
        const stances = this.host.folk.stances(this.walkerGone);
        let person = 0;
        this.crowdNear = [];
        return stances.map((stance, i) => {
            const w = this.host.folk.walkers[i];
            if (w?.kind !== 'person') return stance;
            const slot = HUSKS.chasers + person++;
            const drawn = this.process(this.changed(stance, this.host.folk.figures[i], w.seed, w.speed > 1 ? 1 : 0), slot, this.host.folk.figures[i]);
            if (!drawn.hidden && !this.host.fightFx.isHusk(slot)) this.crowdNear.push(drawn.at);
            return drawn;
        });
    };

    /** One of the arcade people, looking at you now and then: head round, eyes lit yellow, then torn and back as they were (`looks.ts`). */
    private looking = (stance: Stance, person: Person) => {
        const { turn, yellow, tear } = this.host.looks.view();
        const round = watching(person, stance, [this.host.eye[0], this.host.eye[2]], turn);
        return { ...round, turn: 0, glitch: tear, glare: yellow };
    };

    /**
     * The man of the first walk, as it has him: leaning in the first alley, smoking, till he looks round at you with his eyes lit;
     * under each post of the second one at a time, eyes lit, torn as he comes close. Nothing of him is shown otherwise.
     */
    private theMan = (stance: Stance, person: Person, i: number): Stance | undefined => {
        const { seen, tear } = this.host.walk;
        const post = MAN.posts.indexOf(i);
        if (i !== MAN.leaning && post < 0) return undefined;
        // where his middle is, whether he is shown yet or not: the visor goes to it as the walk stops
        this.manSpots.set(i, [stance.at[0], stance.at[1] + EYES * 0.7, stance.at[2]]);
        const [glare, shown] = i === MAN.leaning ? [(seen[0] ?? 0) > 0, true] : [true, (seen[1 + post] ?? 0) > 0];
        if (!shown) return { ...stance, hidden: true };
        if (!glare) return stance;
        const round = watching(person, stance, [this.host.eye[0], this.host.eye[2]], 1);
        return { ...round, turn: 0, glitch: post < 0 ? 0 : tear, glare: true };
    };

    /** Where each of the man's places has him (his middle), and which post of the second alley he was last under. */
    private readonly manSpots = new Map<number, Vec3Tuple>();
    private lastPost = 0;

    /**
     * Where the walk's man is (his middle) while the walk holds you at an alley: the leaning man in the first; in the second the post he
     * is under, or was last under (the dark between his steps keeps the aim where it was), the farthest before the first. None otherwise.
     * `shown`: only while he can be seen (the second alley's dark has none).
     */
    manAt = (shown = false): Vec3Tuple | undefined => {
        const { node, holding, seen } = this.host.walk;
        if (!holding) return undefined;
        if (!node.startsWith('second')) {
            this.lastPost = 0;
            return this.manSpots.get(MAN.leaning);
        }
        for (let post = 0; post < MAN.posts.length; post++) if ((seen[1 + post] ?? 0) > 0) this.lastPost = post;
        // (`shown`: only while he is there to be seen, not in the dark between his steps)
        return shown && (seen[1 + this.lastPost] ?? 0) <= 0 ? undefined : this.manSpots.get(MAN.posts[this.lastPost]);
    };

    /** Where the people about their business are, as drawn this frame: the crowd, and those who stand about (not the processes). */
    private crowdNear: Vec3Tuple[] = [];
    private standingNear: Vec3Tuple[] = [];

    npcs = (): readonly Vec3Tuple[] => [...this.crowdNear, ...this.standingNear];

    /** Those of them flickering badly now (the arcade's glitching person), for the radar to show red. */
    private torn: Vec3Tuple[] = [];

    glitchers = (): readonly Vec3Tuple[] => this.torn;

    /** The man as he is drawn this frame, if he is. */
    private manDrawn: { figure: Figure; stance: Stance } | undefined;

    /**
     * The man's own body as cubes (a little puffed out, to lie over his), where the visor scans him: his matrices and where his
     * feet are. None while he is not drawn, or the walk is not holding you at him.
     */
    /** A person's stance as its process has it, and kept as drawn (its figure with it) for the scan of a shot to lie over. */
    private process = (stance: Stance, slot: number, figure: Figure) => {
        const drawn = this.host.fightFx.process(stance, slot);
        // (a body that is gone keeps how it was last drawn: the dissolve takes it as it stood)
        if (!drawn.hidden) this.bodies.set(slot, { figure, stance: drawn });
        return drawn;
    };

    /** The bodies the deck is on, as cubes (a little puffed out, to lie over their own): all their matrices, and where the lowest feet are. */
    bodiesOf = (slots: readonly number[]): { matrices: Float32Array; feet: number } | undefined => {
        const on = slots.flatMap((slot) => this.bodies.get(slot) ?? []);
        if (!on.length) return undefined;
        const matrices = figureMatrices(
            on.map((b) => b.figure),
            on.map((b) => b.stance)
        );
        for (let o = 0; o < matrices.length; o += 16) for (const c of [0, 1, 2, 4, 5, 6, 8, 9, 10]) matrices[o + c] *= PUFF;
        return { matrices, feet: Math.min(...on.map((b) => b.stance.at[1])) };
    };

    manBody = (): { matrices: Float32Array; feet: number } | undefined => {
        const body = this.host.walk.holding ? this.manDrawn : undefined;
        if (!body) return undefined;
        const matrices = figureMatrices([body.figure], [body.stance]);
        // each cube a little larger than the one it lies over
        for (let o = 0; o < matrices.length; o += 16) for (const c of [0, 1, 2, 4, 5, 6, 8, 9, 10]) matrices[o + c] *= PUFF;
        return { matrices, feet: body.stance.at[1] };
    };

    regularStances = () => {
        this.manDrawn = undefined;
        this.standingNear = [];
        this.torn = [];
        const k = this.host.stared === undefined ? 0 : Math.min(1, this.host.stared / STARING);
        const look = this.host.looks.view();
        const stances = posedStances(PEOPLE, STREET_FRAME, this.host.idle()).map((stance, i) => {
            const person = PEOPLE[i];
            const man = this.theMan(stance, person, i);
            if (man) {
                const drawn = this.process(
                    { ...man, hidden: man.hidden || this.left(person.look.seed, [stance.at[0], FLOOR + 1, stance.at[2]]) },
                    HUSKS.chasers + HUSKS.walkers + i,
                    this.regularFigures[i]
                );
                if (!drawn.hidden) this.manDrawn = { figure: this.regularFigures[i], stance: drawn };
                return drawn;
            }
            if (look.person === i && !k)
                return this.process(
                    { ...this.looking(stance, person), hidden: this.left(person.look.seed, [stance.at[0], FLOOR + 1, stance.at[2]]) },
                    HUSKS.chasers + HUSKS.walkers + i,
                    this.regularFigures[i]
                );
            const turned = k ? watching(person, stance, [this.host.eye[0], this.host.eye[2]], k) : stance;
            return this.process(
                { ...this.changed(turned, this.regularFigures[i], person.look.seed), hidden: this.left(person.look.seed, [stance.at[0], FLOOR + 1, stance.at[2]]) },
                HUSKS.chasers + HUSKS.walkers + i,
                this.regularFigures[i]
            );
        });
        // (the walk's man is the visor's to scan, not one of the people about)
        if (look.tear > 0 && look.person !== undefined && !stances[look.person].hidden) this.torn.push(stances[look.person].at);
        stances.forEach((s, i) => {
            const man = i === MAN.leaning || MAN.posts.includes(i);
            if (!s.hidden && !man && !this.host.fightFx.isHusk(HUSKS.chasers + HUSKS.walkers + i)) this.standingNear.push(s.at);
        });
        return stances;
    };

    /** When each of the pack found its ground gone (the world's seconds), or none. */
    private readonly droppedAt: (number | undefined)[] = [];

    chaserStances = (): Stance[] =>
        this.host.pack.chasers().map((chaser, i) => {
            if (!chaser) {
                this.host.fightFx.bodies.delete(i);
                return { at: [0, 0, 0], facing: [1, 0], hidden: true, turn: 1 };
            }
            // over ground that has fallen, one drops and is gone, never walking on nothing (owner, 2026-12-26)
            const over = !chaser.carried && this.host.fallen(chaser.at);
            const down = over ? (this.droppedAt[i] ??= this.host.time) : (this.droppedAt[i] = undefined);
            const fell = down === undefined ? 0 : this.host.time - down;
            if (fell > DROP.gone) return { at: [0, 0, 0], facing: [1, 0], hidden: true, turn: 1 };
            const look = this.chaserLooks[i];
            const { angles, lift } = personStance(look, {
                walked: chaser.walked,
                speed: PACK.speed,
                time: this.host.time,
                glance: 0
            });
            return this.process(
                {
                    at: chaser.at,
                    facing: chaser.facing,
                    lift: lift - 0.5 * DROP.g * fell * fell,
                    // a fight coming for you whips its tentacles at you
                    angles: writhe(
                        this.chaserFigures[i],
                        angles,
                        this.host.time,
                        look.seed,
                        1 + (chaser.whip ?? 0) * CHARGE.whip * (0.5 + 0.5 * Math.sin(this.host.time * 11 + look.seed * 9))
                    ),
                    turn: 1,
                    glitch: this.host.steadyLight ? 0 : chaser.glitch
                },
                i,
                this.chaserFigures[i]
            );
        });

    /** Your steps kept for those behind you, and they after you. */
    chase = (dt: number) => {
        const chased = CHASED.includes(this.host.at ?? '');
        this.host.parts.chasers.skin.setActive(this.host.shown && chased);
        if (!chased) return this.host.pack.reset();
        const feet: Vec3Tuple = [this.host.eye[0], this.host.eye[1] - EYES, this.host.eye[2]];
        if (!this.host.pack.running) {
            // from the start, out of FOUR NINES at your back
            const behind = streetPoint(this.host.along + OUT_OF_ARCADE, this.host.aside, feet[1]);
            this.host.pack.start(feet, this.host.at === LEGS[0].id ? behind : undefined);
        }
        // the further on, the harder they press
        const leg = LEGS.findIndex((l) => l.id === this.host.at);
        this.host.pack.press(leg < 0 ? 0 : leg / (LEGS.length - 1));
        this.host.pack.see(feet);
        this.perch(feet);
        this.ride();
        this.host.pack.step(dt);
        this.host.parts.chasers.update(dt, this.chaserStances());
    };

    /** The one pouncing on you, about its middle (nothing: none is). */
    pouncer = (): Vec3Tuple | undefined => {
        const at = this.host.pack.pouncer();
        return at && [at[0], at[1] + EYES * 0.8, at[2]];
    };

    /** Whether some of the pack are riding the wrecked car as it falls away. */
    private riding = false;

    /** As you look back at the wrecked car, some of the pack ride it down into the maw; the car gone, they come back among the rest. */
    private ride = () => {
        const spots = this.host.carRiders();
        if (spots) spots.forEach((at, n) => this.host.pack.ride(RIDERS[n], at));
        else if (this.riding) for (const slot of RIDERS) this.host.pack.land(slot);
        this.riding = !!spots;
    };

    /** Whether leg 3's husk has been put on its ledge yet. */
    private perched = false;

    /**
     * Leg 3's alley: one of the pack waits crouched on a ledge over the way, and as you pass under
     * it, it drops in behind you.
     */
    private perch = (feet: Vec3Tuple) => {
        if (this.host.at !== 'chase3') return void (this.perched = false);
        const slot = PACK.many - 1;
        if (!this.perched) {
            this.host.pack.perch(slot, streetPoint(ALLEY_LEDGE.s, ALLEY_LEDGE.u, ALLEY_LEDGE.y));
            this.perched = true;
        }
        const [u, , s] = gridOf(feet);
        const under = Math.abs(u - ALLEY_LEDGE.u) < ALLEY_LEDGE.near && Math.abs(s - ALLEY.s) < 3;
        if (under && this.host.pack.perched(slot)) this.host.pack.drop(slot);
    };

    /** The first of those after you, about its middle (nothing: none are). */
    chaser = (): Vec3Tuple | undefined => {
        const at = this.host.pack.head();
        return at && [at[0], at[1] + EYES * 0.8, at[2]];
    };

    /** Where fights now set out along your way: ahead on the street's second and third legs, where the way ahead is open; behind on its first (nothing: out of the pack). */
    private charging = () => {
        if (CHARGING.includes(this.host.at ?? '')) return CHARGE.from;
        if (this.host.at !== LEGS[0].id) return undefined;
        return -Math.max(ENCOUNTER.clear + 6, Math.min(CHARGE.behind, FIRST_FROM - this.host.along));
    };

    /** One of them comes up the wrecked car after you; the car's graph is told (`WRECK-TENTACLES`). */
    private climbed = (slot: number) => {
        this.host.pack.climb(slot);
        this.host.carFight('tentacles');
    };

    /** Something done in the opening: caught in the chase; in the fall, an attack dodged or landed. */
    acted = ({ verb, thing, detail, pulse }: Deed) => {
        if (FIGHT_DEEDS.includes(verb)) this.host.engaged++;
        if (verb === 'over') this.host.engaged = Math.max(0, this.host.engaged - 1);
        // a bowl or a cup in your hands: the steam rises past your eyes
        if (verb === 'eat' || verb === 'drink') return this.host.whiff.fire();
        // caught in the chase: they have you, or the snow globe has them
        if (verb === 'strike') return thing === 'globe' ? this.host.pack.hold() : this.host.pack.take();
        // a fight: one of them pounces, or rushes into your reach (struck, it is thrown back), or
        // they all come at once; over, any still coming goes back among the rest
        if (verb === 'pounce' && detail !== undefined) return this.host.pack.pounce(detail, this.charging());
        if (verb === 'rush' && detail !== undefined) return this.host.pack.rush(detail, this.charging());
        if (verb === 'climb' && detail !== undefined) return this.climbed(detail);
        // a foe in the wrecked car's aisle: `thing` is its number among them
        if (verb === 'aisle' && detail !== undefined) {
            this.host.carFight('foes');
            return this.host.pack.stand(detail, AISLE.foes[Math.min(Number(thing), AISLE.foes.length - 1)]);
        }
        if (verb === 'punch' && detail !== undefined) return this.host.fightFx.kill(detail, verb);
        if (verb === 'swarm') return this.host.pack.take();
        // one in your way: the deed names the way it stands in
        if (verb === 'block' && detail !== undefined) {
            const block = isChaseWay(thing) ? blockOf(thing) : undefined;
            return block && this.host.pack.block(detail, block.spot);
        }
        if (verb === 'over') {
            if (thing === 'climb') this.host.carFight('treadmill');
            if (thing === 'swarm') return this.host.pack.loose();
            return detail === undefined ? undefined : this.host.pack.land(detail);
        }
        if (verb === 'zap' && detail !== undefined) return this.host.fightFx.kill(detail, verb, pulse);
        if ((verb === 'dodge' || verb === 'hit') && detail !== undefined && this.host.falling !== undefined) this.host.outcomes[detail] = { how: verb, at: this.host.falling };
    };
}
