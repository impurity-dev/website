/**
 * The fights in the wrecked car's aisle (plan 08, `WRECK-TENTACLES` to `WRECK-FOES`): once its roof has given way
 * and the car has slid and the head has looked into the maw (`CAR`), one comes up over its back end after you, and
 * when it is down two stand in the aisle ahead, one after another. The run holds mid-aisle (`aisleHoldAt`) until
 * all three are down, struck or gone. Pure: when each comes, and whether the run is held; the story makes the fights.
 */
import { CAR } from '#lib/visit/street';
import { AISLE_GAP, AISLE_LINES, BLOCK_PACE } from '#lib/visit/story/script/lines';
import type { ChaseFightSpec } from './chase-fight';

/** Seconds (the world's) after the roof gives way that the first comes: the car has slid, the head has turned into the maw and back. */
export const AISLE_FIRST = CAR.collapse + CAR.getup + CAR.inside + CAR.turn;

/** The fights in order: the one that climbs the car, then the foes standing in the aisle. */
export const AISLE_STEPS: readonly ChaseFightSpec[] = [
    { kind: 'climb', at: 0, coming: AISLE_LINES.climb },
    ...AISLE_LINES.foes.map((coming, foe): ChaseFightSpec => ({ kind: 'block', at: 0, coming, slow: BLOCK_PACE, foe }))
];

/** What the aisle asks of the chase it is part of: make the fight it names. */
export interface AisleWorld {
    start(spec: ChaseFightSpec): void;
}

export type ChaseAisleProps = { world: AisleWorld };

export class ChaseAisle {
    /** Seconds since the roof gave way (none: it has not). */
    private clock: number | undefined;
    /** How many of the fights have been made, and whether the last made is still on. */
    private made = 0;
    private on = false;
    /** Seconds until the next, once the last is over. */
    private gap = 0;

    constructor(private readonly props: ChaseAisleProps) {}

    /** The roof has given way: the car's fights are set. */
    begin = () => {
        this.clock = 0;
        this.made = 0;
        this.on = false;
        this.gap = 0;
    };

    /** Nothing is set (a new beat, or the way left). */
    reset = () => {
        this.clock = undefined;
        this.on = false;
    };

    /** Whether the run is held mid-aisle: the fights are set and not all are over. */
    get holding() {
        return this.clock !== undefined && (this.made < AISLE_STEPS.length || this.on);
    }

    /** Whether a fight of the aisle is one of this one's (it ends it). */
    owns = (spec: ChaseFightSpec) => spec.kind === 'climb' || spec.foe !== undefined;

    /** The one on is over, however it ended: the next comes after a gap. */
    over = () => {
        this.on = false;
        this.gap = AISLE_GAP;
    };

    /** The world's `dt` seconds pass. */
    tick = (dt: number) => {
        if (this.clock === undefined) return;
        this.clock += dt;
        if (this.on || this.made >= AISLE_STEPS.length) return;
        if (this.made === 0 ? this.clock < AISLE_FIRST : (this.gap -= dt) > 0) return;
        this.on = true;
        this.props.world.start(AISLE_STEPS[this.made++]);
    };
}
