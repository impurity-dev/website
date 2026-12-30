/**
 * The mouth that pursues, as the street draws it (plan 06, `MOUTH-*`): told by the story where it
 * stands (`moved`: its phase, the gap, how fast that closes), it follows you along the street at
 * the gap, takes bites of the city near it (blasts of cubes, pieces dissolving in its colour) and,
 * on a leg's look back, is what the head turns to. It never moves the gap; the story does. Under
 * reduced motion it stays over the arcade's doors, whole and still, with no bites.
 */
import type { ChunkSpec } from '#lib/engine/effects/particles/debris';
import type { Cube } from '#lib/engine/effects/particles/shot-dissolve';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { streetPoint } from '#lib/visit/street/layout';
import { Cooldown } from '#lib/visit/street/entity/timers';
import {
    bitesAt,
    blastChunks,
    pullChunks,
    pullsAt,
    clampGap,
    eatenCubes,
    GAP,
    GLANCE,
    roarEvery,
    ROAR,
    mouthAt,
    mouthDrop,
    mouthShift,
    passAt,
    PURSUER,
    type Bite
} from '#lib/visit/street/fx/pursuit';

/** What the story tells of it (`StoryFact` `pursued`). */
export type Pursued = {
    phase: 'shut' | 'opening' | 'gnashing' | 'gaining' | 'lookback' | 'hidden' | 'returning' | 'gone';
    gap: number;
    closing: number;
    shown: boolean;
    running?: boolean;
};

export type PursuerProps = {
    /** The skin that draws the mouths: how far along the street this one is moved, and whether it is hidden. */
    skin: { setPursuit: (shift: number, hidden: boolean) => void };
    /** Pieces of the city it eats, dissolving in its colour. */
    eaten: { begin: (id: number, at: Vec3Tuple, cubes: readonly Cube[]) => void; step: (dt: number) => void };
    /** The blasts' cubes, drawn each frame. */
    blasts: { place: (chunks: readonly ChunkSpec[]) => void };
    /** Whether less motion is asked for. */
    steady: boolean;
};

/** The bites' phases: a mouth still opening or looking back takes none of the city. */
const BITING = ['gnashing', 'gaining', 'lookback'];
/** The phases the visor tries to lock on it in, and cannot: whenever it is behind you, gnashing (owner, 2026-12-27). */
const TRACKED = ['gnashing', 'gaining', 'lookback'];

export class Pursuer {
    private told: Pursued = { phase: 'shut', gap: GAP.start, closing: 0, shown: false };
    /** The gap now, closing between what the story tells. */
    gap: number = GAP.start;
    /** Seconds the pursuit has gone on. */
    private clock = 0;
    private readonly begun = new Set<number>();
    /** Where you are along the street, as last seen. */
    private at = 0;
    /** In its pass (the look back at the turn): where along the street it began, and the seconds since. */
    private passFrom = PURSUER.at[2];
    private passClock = 0;
    /** Seconds into the chase's run (not the opening), whether the look back as you run has been, and how long it has left. */
    private ran = 0;
    private glanced = false;
    private glanceLeft = 0;
    /** When it roars next: first `ROAR.first` seconds after it is behind you, then as near as it is says (`roarEvery`). */
    private readonly roar = new Cooldown({ first: ROAR.first });

    /** Told when the head turns back to it as you run (the eyes make a cinematic of it): for how many seconds. */
    glance: (seconds: number) => void = () => undefined;

    constructor(private readonly props: PursuerProps) {}

    /** The story tells where it stands. */
    moved = (told: Pursued) => {
        if (told.phase === 'shut') {
            this.clock = 0;
            this.ran = 0;
            this.glanced = false;
            this.glanceLeft = 0;
        }
        // the look back at the turn: it runs on from where it was, down the street, past you
        if (told.phase === 'lookback' && this.told.phase !== 'lookback') {
            this.passFrom = mouthAt(this.at, told.gap)[2];
            this.passClock = 0;
        }
        this.told = told;
        this.gap = told.gap;
    };

    get phase() {
        return this.told.phase;
    }

    /** Whether it is drawn over the street now. */
    get shown() {
        return this.told.shown;
    }

    /** How near it is, 0 (the furthest) to 1 (the nearest it comes): the visor glitches the more as it closes. */
    get closeness() {
        return this.shown ? 1 - (this.gap - GAP.near) / (GAP.far - GAP.near) : 0;
    }

    /** Where it is on the street's grid `[u, y, s]`, you being at `playerS`. Still, over the arcade, under reduced motion. */
    place = (playerS = this.at): Vec3Tuple => {
        if (this.props.steady) return [...PURSUER.at] as Vec3Tuple;
        // in its pass it is on its own way along the street, not behind you
        if (this.told.phase === 'lookback') {
            const s = passAt(this.passFrom, this.passClock);
            return [PURSUER.at[0], PURSUER.at[1] + mouthDrop(s - PURSUER.at[2]), s];
        }
        return mouthAt(playerS, this.gap);
    };

    /** Where it is in the world, while it is drawn over the street (none: it is not). */
    world = (): Vec3Tuple | undefined => {
        if (!this.told.shown) return undefined;
        const [u, y, s] = this.place();
        return streetPoint(s, u, y);
    };

    /** Where the visor tracks it, while it closes on you or you look back at it (none: not then). */
    tracked = (): Vec3Tuple | undefined => (TRACKED.includes(this.told.phase) ? this.world() : undefined);

    /** Where the head looks back at it, in its look back (a cinematic, once a leg). */
    lookedAt = (): Vec3Tuple | undefined => (this.looking || this.glanceLeft > 0 ? this.world() : undefined);

    /** Whether the head is turned to look back at it (a cinematic). */
    get looking() {
        return this.told.phase === 'lookback' && this.told.shown;
    }

    /** A frame passes, you being at `playerS` along the street (none: not in it): it follows, and bites. */
    update = (dt: number, playerS: number | undefined) => {
        const { skin, steady } = this.props;
        this.props.eaten.step(dt);
        this.at = playerS ?? this.at;
        this.glanceLeft = Math.max(0, this.glanceLeft - dt);
        this.glancing(dt, playerS !== undefined);
        this.gap = clampGap(this.gap - this.told.closing * dt);
        // hidden once it was seen (the alley, the climb, the fall); before that it is as the town has it
        const passing = this.told.phase === 'lookback' && !steady;
        if (passing) this.passClock += dt;
        const shift = passing ? passAt(this.passFrom, this.passClock) - PURSUER.at[2] : steady || playerS === undefined ? 0 : mouthShift(playerS, this.gap);
        skin.setPursuit(shift, this.told.phase !== 'shut' && !this.told.shown);
        const biting = !steady && this.told.shown && BITING.includes(this.told.phase) && (playerS !== undefined || passing);
        if (!biting) {
            this.props.blasts.place([]);
            if (!this.told.shown) this.begun.clear();
            return;
        }
        this.clock += dt;
        // (in its pass it bites what lies along its way, nothing is in front of it that is yours)
        const bites = passing ? bitesAt(this.clock, this.place()[2], -1e9) : bitesAt(this.clock, mouthAt(playerS!, this.gap)[2], playerS!);
        // buildings torn up and vortexed into its mouth, each piece a piece of the city dissolving where it stood
        const mouth = this.place();
        const pulls = pullsAt(this.clock, mouth[2], passing ? -1e9 : playerS!);
        this.props.blasts.place([...bites.filter((b) => b.kind === 'blast').flatMap(blastChunks), ...pulls.flatMap((pull) => pullChunks(pull, mouth))]);
        for (const bite of bites) this.eat(bite);
        for (const pull of pulls) this.tear(pull.id, pull.from);
    };

    /** A frame passes: whether it roars now (while it is drawn over the street behind you, in its phases that bite; none under less motion, it being still). */
    roars = (dt: number) => {
        if (this.props.steady || !this.told.shown || !BITING.includes(this.told.phase)) {
            this.roar.reset();
            return false;
        }
        return this.roar.tick(dt, roarEvery(this.closeness));
    };

    /** Once the run has gone `GLANCE.after` seconds with it gnashing behind you, the head turns back to it (never under less motion). */
    private glancing = (dt: number, running: boolean) => {
        const { steady } = this.props;
        const behind = this.told.shown && this.told.running && running && ['gnashing', 'gaining'].includes(this.told.phase);
        if (steady || !behind || this.glanced) return;
        this.ran += dt;
        if (this.ran < GLANCE.after) return;
        this.glanced = true;
        this.glanceLeft = GLANCE.seconds;
        this.glance(GLANCE.seconds);
    };

    /** The piece of the city a vortex takes begins to dissolve where it stood, once. */
    private tear = (id: number, from: Vec3Tuple) => {
        const key = 1_000_000 + id;
        if (this.begun.has(key)) return;
        this.begun.add(key);
        this.props.eaten.begin(key, from, eatenCubes(key));
    };

    /** A piece of the city it eats begins to dissolve, once. */
    private eat = (bite: Bite) => {
        if (bite.kind !== 'eat' || this.begun.has(bite.id)) return;
        this.begun.add(bite.id);
        this.props.eaten.begin(bite.id, bite.at, eatenCubes(bite.id));
    };
}
