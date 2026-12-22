import type { Deed } from '#lib/kit/explore';
import { blockOf } from '#lib/visit/street/ways/moves';
import { isChaseWay, LEGS } from '#lib/visit/street/ways/street-chase';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { posedFigure, posedStances, type Person } from '#lib/engine/voxels/figures/person';
import { MAN, PEOPLE } from '#lib/visit/street/folk/people';
import { type Walker } from '#lib/visit/street/folk/crowd';
import { personFigure } from '#lib/engine/voxels/figures/person';
import { personStance } from '#lib/visit/street/folk/folk';
import { PACK } from '#lib/visit/street/plunge/pack';
import { ALLEY, ALLEY_LEDGE } from '#lib/visit/street/buildings/chase-alley';
import { chaserLook } from '#lib/visit/street/ways/chasers';
import { CHASED, turnedAt, turnedFigure, twitch, TWITCHING, watching, WATCHING, writhe } from '#lib/visit/street/folk/turned';
import { EYES } from '#lib/visit/street/buildings/stands';
import { type Figure, type Stance } from '#lib/engine/voxels/figures/jointed-figures';
import { STREET_FRAME, gridOf } from './layout';
import { HUSKS } from '#lib/visit/street/town/processes';
import { FLOOR, streetPoint } from './street';
import type { StreetSet } from './street-set';

/** The deeds that begin a fight (`COMES` in the story). */
const FIGHT_DEEDS = ['pounce', 'rush', 'swarm', 'block', 'slide'];
/** The seconds over which the street empties once the city has woken. */
const EMPTIES = 2;
/** Seconds those staying put take to come round to you, and how far back the pack comes from. */
const STARING = 1.6;
const OUT_OF_ARCADE = 31;

/** Who is on the street: the crowd, the regulars and the pack after you, as the city's change has reached them. */
export class StreetPeople {
    constructor(private readonly props: { host: StreetSet }) {}

    private get host() {
        return this.props.host;
    }

    readonly chaserLooks = Array.from({ length: PACK.many }, (_, i) => chaserLook(i));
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
        return stances.map((stance, i) => {
            const w = this.host.folk.walkers[i];
            return w?.kind === 'person'
                ? this.host.fightFx.process(this.changed(stance, this.host.folk.figures[i], w.seed, w.speed > 1 ? 1 : 0), HUSKS.chasers + person++)
                : stance;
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
        const [glare, shown] = i === MAN.leaning ? [(seen[0] ?? 0) > 0, true] : [true, (seen[1 + post] ?? 0) > 0];
        if (!shown) return { ...stance, hidden: true };
        if (!glare) return stance;
        const round = watching(person, stance, [this.host.eye[0], this.host.eye[2]], 1);
        return { ...round, turn: 0, glitch: post < 0 ? 0 : tear, glare: true };
    };

    regularStances = () => {
        const k = this.host.stared === undefined ? 0 : Math.min(1, this.host.stared / STARING);
        const look = this.host.looks.view();
        return posedStances(PEOPLE, STREET_FRAME, this.host.idle()).map((stance, i) => {
            const person = PEOPLE[i];
            const man = this.theMan(stance, person, i);
            if (man)
                return this.host.fightFx.process(
                    { ...man, hidden: man.hidden || this.left(person.look.seed, [stance.at[0], FLOOR + 1, stance.at[2]]) },
                    HUSKS.chasers + HUSKS.walkers + i
                );
            if (look.person === i && !k)
                return this.host.fightFx.process(
                    { ...this.looking(stance, person), hidden: this.left(person.look.seed, [stance.at[0], FLOOR + 1, stance.at[2]]) },
                    HUSKS.chasers + HUSKS.walkers + i
                );
            const turned = k ? watching(person, stance, [this.host.eye[0], this.host.eye[2]], k) : stance;
            return this.host.fightFx.process(
                {
                    ...this.changed(turned, this.regularFigures[i], person.look.seed),
                    hidden: this.left(person.look.seed, [stance.at[0], FLOOR + 1, stance.at[2]])
                },
                HUSKS.chasers + HUSKS.walkers + i
            );
        });
    };

    chaserStances = (): Stance[] =>
        this.host.pack.chasers().map((chaser, i) => {
            if (!chaser) {
                this.host.fightFx.bodies.delete(i);
                return { at: [0, 0, 0], facing: [1, 0], hidden: true, turn: 1 };
            }
            const look = this.chaserLooks[i];
            const { angles, lift } = personStance(look, {
                walked: chaser.walked,
                speed: PACK.speed,
                time: this.host.time,
                glance: 0
            });
            return this.host.fightFx.process(
                {
                    at: chaser.at,
                    facing: chaser.facing,
                    lift,
                    angles: writhe(this.chaserFigures[i], angles, this.host.time, look.seed, 1),
                    turn: 1,
                    glitch: this.host.steadyLight ? 0 : chaser.glitch
                },
                i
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
        this.host.pack.step(dt);
        this.host.parts.chasers.update(dt, this.chaserStances());
    };

    /** The one pouncing on you, about its middle (nothing: none is). */
    pouncer = (): Vec3Tuple | undefined => {
        const at = this.host.pack.pouncer();
        return at && [at[0], at[1] + EYES * 0.8, at[2]];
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

    /** Something done in the opening: caught in the chase; in the fall, an attack dodged or landed. */
    acted = ({ verb, thing, detail }: Deed) => {
        if (FIGHT_DEEDS.includes(verb)) this.host.engaged++;
        if (verb === 'over') this.host.engaged = Math.max(0, this.host.engaged - 1);
        // a bowl or a cup in your hands: the steam rises past your eyes
        if (verb === 'eat' || verb === 'drink') return this.host.whiff.fire();
        // caught in the chase: they have you, or the snow globe has them
        if (verb === 'strike') return thing === 'globe' ? this.host.pack.hold() : this.host.pack.take();
        // a fight: one of them pounces, or rushes into your reach (struck, it is thrown back), or
        // they all come at once; over, any still coming goes back among the rest
        if (verb === 'pounce' && detail !== undefined) return this.host.pack.pounce(detail);
        if (verb === 'rush' && detail !== undefined) return this.host.pack.rush(detail);
        if (verb === 'slide' && detail !== undefined) return this.host.pack.slide(detail);
        if (verb === 'punch' && detail !== undefined) return this.host.fightFx.kill(detail, verb);
        if (verb === 'swarm') return this.host.pack.take();
        // one in your way: the deed names the way it stands in
        if (verb === 'block' && detail !== undefined) {
            const block = isChaseWay(thing) ? blockOf(thing) : undefined;
            return block && this.host.pack.block(detail, block.spot);
        }
        if (verb === 'over') {
            if (thing === 'swarm') return this.host.pack.loose();
            return detail === undefined ? undefined : this.host.pack.land(detail);
        }
        if (verb === 'zap' && detail !== undefined) return this.host.fightFx.kill(detail, verb);
        if ((verb === 'dodge' || verb === 'hit') && detail !== undefined && this.host.falling !== undefined) this.host.outcomes[detail] = { how: verb, at: this.host.falling };
    };
}
