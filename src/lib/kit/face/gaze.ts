import { rng } from '#lib/engine/shared/rng';
/**
 * The life of a face between emotions: when it blinks, where it looks, how wide the mouth is
 * while it talks. Seeded, so a given speaker behaves the same on every visit; time arrives as
 * `step(dt)`, so it is tested without a clock.
 */
export type Gaze = {
    /** Where the pupils are, -1 to 1 each way. */
    x: number;
    y: number;
    /** 1 open to 0 shut. */
    blink: number;
    /** How open the mouth is, 0 to 1. */
    mouth: number;
};

const BLINK_SECONDS = 0.14;

export type FaceActorProps = {
    seed?: number;
};

export class FaceActor {
    private readonly random: () => number;
    private untilBlink: number;
    private blinking = 0;
    private untilGlance = 0.5;
    private target = { x: 0, y: 0 };
    private now = { x: 0, y: 0 };
    private spoke = 0;
    private jaw = 0;

    constructor(props: FaceActorProps = {}) {
        const { seed = 1 } = props;
        this.random = rng(seed);
        this.untilBlink = 1.5 + this.random() * 3;
    }

    /**
     * Move on `dt` seconds. `restless` is glances a second (`Look.restless`); `talking` makes the
     * mouth work and the eyes come back to the listener now and then.
     */
    step = (dt: number, restless: number, talking: boolean): Gaze => {
        this.untilBlink -= dt;
        if (this.untilBlink <= 0) {
            this.blinking = BLINK_SECONDS;
            this.untilBlink = 1.5 + this.random() * 4;
        }
        this.blinking = Math.max(0, this.blinking - dt);

        this.untilGlance -= dt;
        if (this.untilGlance <= 0) {
            this.untilGlance = restless > 0 ? (0.5 + this.random()) / restless : 5;
            // while talking the eyes return to the front about half the time
            const front = talking && this.random() < 0.5;
            this.target = front ? { x: 0, y: 0 } : { x: (this.random() * 2 - 1) * 0.9, y: (this.random() * 2 - 1) * 0.5 };
        }
        // the eyes jump most of the way at once
        const follow = 1 - Math.exp(-dt * 18);
        this.now = {
            x: this.now.x + (this.target.x - this.now.x) * follow,
            y: this.now.y + (this.target.y - this.now.y) * follow
        };

        this.spoke += dt * (talking ? 11 : 0);
        const open = talking ? 0.35 + 0.65 * Math.abs(Math.sin(this.spoke + this.random() * 0.4)) : 0;
        this.jaw += (open - this.jaw) * (1 - Math.exp(-dt * 25));

        return {
            x: this.now.x,
            y: this.now.y,
            blink: this.blinking > 0 ? 0.08 : 1,
            mouth: this.jaw
        };
    };
}
