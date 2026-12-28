import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';
import { LASER } from './crew';

type LaserBeat = 'idle' | 'aim' | 'fire' | 'fade';

type LaserInput = { type: 'fire' } | { type: 'tick'; dt: number } | { type: 'clear' };

/** How strong and how wide a laser is, now. */
export type Laser = { power: number; radius: number };

/** What every beat shares: seconds into the beat, and how the laser is now. */
type Burning = { since: number; now: Laser };

const OFF: Laser = { power: 0, radius: 0 };

/** Between shots. */
class LaserIdleState extends State<LaserBeat, LaserInput> {
    readonly to = ['aim'] as const;
    override on: Handlers<LaserBeat, LaserInput> = { fire: () => 'aim' };

    constructor(private readonly burning: Burning) {
        super();
    }

    override enter() {
        this.burning.now = OFF;
    }
}

/** One beat of a laser: it runs `lasts` seconds, its strength a function of how far through (0 to 1), then the next. */
class LaserBeatState extends State<LaserBeat, LaserInput> {
    readonly to: readonly LaserBeat[];
    override on: Handlers<LaserBeat, LaserInput>;

    constructor(private readonly props: { burning: Burning; lasts: number; next: LaserBeat; strength: (k: number) => Laser }) {
        super();
        const { burning, lasts, next, strength } = props;
        this.to = next === 'idle' ? ['idle'] : [next, 'idle'];
        this.on = {
            tick: ({ dt }) => {
                burning.since += dt;
                burning.now = strength(Math.min(1, burning.since / lasts));
                return burning.since >= lasts ? next : undefined;
            },
            clear: () => 'idle'
        };
    }

    override enter() {
        this.props.burning.since = 0;
        this.props.burning.now = this.props.strength(0);
    }
}

/** A crew member's laser as a machine: aimed (a thin faint line), fired (full), fading, then idle. */
class LaserMachine extends StateMachine<LaserBeat, LaserInput> {
    constructor(burning: Burning) {
        const beat = (next: LaserBeat, lasts: number, strength: (k: number) => Laser) => new LaserBeatState({ burning, lasts, next, strength });
        super({
            id: 'laser',
            initial: 'idle',
            states: {
                idle: new LaserIdleState(burning),
                aim: beat('fire', LASER.aim, (k) => ({ power: 0.15 + 0.2 * k, radius: LASER.radius * 0.5 })),
                fire: beat('fade', LASER.fire, () => ({ power: 1, radius: LASER.radius })),
                fade: beat('idle', LASER.fade, (k) => ({ power: 1 - k, radius: LASER.radius * 0.6 }))
            }
        });
    }
}

/** One laser: fired at a thing, it is aimed, fires and fades by itself. */
export class CrewLaser {
    private readonly burning: Burning = { since: 0, now: OFF };
    readonly machine = new LaserMachine(this.burning);

    constructor() {
        this.machine.start();
    }

    /** It is on (aimed, fired or fading). */
    get live() {
        return !this.machine.is('idle');
    }

    get beat() {
        return this.machine.state;
    }

    /** How strong and wide it is now. */
    get now(): Laser {
        return this.burning.now;
    }

    fire = () => void this.machine.send({ type: 'fire' });

    clear = () => void this.machine.send({ type: 'clear' });

    step = (dt: number) => void this.machine.send({ type: 'tick', dt });
}
