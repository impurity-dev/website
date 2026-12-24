/**
 * What is thrown at you on a run (`RUN-HURL`, docs/machines/opening.md "A run"), as the chase tells it:
 * one `Dodge` machine for each, and what each move of one shows, says and costs. The chase hands in
 * what it keeps (its fights, the shot, the snow globe); none is thrown under reduced motion.
 */
import { HURL_LINES, HURL_SEEN, hurlSlot } from '#lib/visit/street';
import type { ChaseFight } from './chase-fight';
import type { ShotTarget } from './shot';
import { Dodge, type DodgePhase, type DodgeProps } from './dodge';
import type { ChaseHost } from './story-chase';

/** Makes each thing thrown at you (none: nothing is thrown). */
export class ChaseDodges {
    start = (props: DodgeProps): Dodge | undefined => new Dodge(props);
}

/** What the chase gives the hurls: its fights, how to pace them, the globe's one save, and the shot. */
type HurlWorld = {
    fights: ChaseFight[];
    paceFights: () => void;
    /** Whether the snow globe takes this one (it takes the first only). */
    spare: () => boolean;
    fire: (target: ShotTarget, land: () => void) => boolean;
};

export type ChaseHurlsProps = { host: ChaseHost; world: HurlWorld; dodges?: ChaseDodges };

export class ChaseHurls {
    /** What is thrown at you on this run: one at a time, each dodged, shot or landing. */
    dodges: Dodge[] = [];

    constructor(private readonly props: ChaseHurlsProps) {}

    /** Whether something thrown at you is on its way now (told or open). */
    get throwing() {
        return this.dodges.some((d) => d.live);
    }

    /** What is thrown on this run, made now (none under reduced motion); whatever was still to come is gone. */
    make = (made: DodgeProps[]) => {
        for (const dodge of this.dodges) dodge.send({ type: 'left' });
        const maker = this.props.dodges ?? new ChaseDodges();
        this.dodges = this.props.host.clocked()
            ? made.flatMap((props) => {
                  const dodge = maker.start(props);
                  dodge?.machine.onChange(({ from, to }) => this.moved(dodge, from, to));
                  return dodge ? [dodge] : [];
              })
            : [];
    };

    /** A thing thrown has moved on: what is seen, said and lost. */
    private moved = (dodge: Dodge, from: DodgePhase, to: DodgePhase) => {
        const { host, world } = this.props;
        const { hurl, way } = dodge.props;
        const slot = hurlSlot(way, hurl.id);
        const tell = (phase: DodgePhase, seconds: number) => host.emit({ type: 'hurled', way, id: hurl.id, slot, kind: hurl.kind, word: hurl.word, phase, seconds });
        if (to === 'telling') {
            host.emit({ type: 'said', lines: [HURL_SEEN[hurl.kind]], show: true });
            tell(to, hurl.tell + hurl.window);
            host.set({ command: hurl.word });
            return world.paceFights();
        }
        if (to === 'open') return tell(to, hurl.window);
        if (from !== 'telling' && from !== 'open') return tell(to, 0);
        tell(to, 0);
        const other = world.fights.find((f) => f.live);
        host.set({ quick: undefined, command: other?.word });
        world.paceFights();
        if (to === 'cleared') {
            host.emit({ type: 'acted', gesture: 'dodge', deed: { verb: 'dodge', thing: hurl.kind, detail: slot } });
            return host.say([HURL_LINES.cleared[hurl.word]]);
        }
        if (to === 'shot') return host.say([HURL_LINES.shot]);
        if (to !== 'hit') return;
        const spared = world.spare();
        host.emit({ type: 'acted', gesture: spared ? 'dodge' : 'jolt', deed: { verb: spared ? 'dodge' : 'hit', thing: hurl.kind, detail: slot } });
        if (spared) return host.say(['you throw the snow globe. what was thrown turns to follow it, and goes wide.']);
        host.emit({ type: 'advanced', what: 'struck' });
        host.say([HURL_LINES.hit], HURL_LINES.error);
    };

    /** A dodge word typed: the thing coming at you is cleared by the right one, hit by any other. False: nothing is coming. */
    typed = (word: string) => {
        const on = this.dodges.find((d) => d.live);
        if (!on) return false;
        on.send({ type: 'typed', word });
        return true;
    };

    /** A bare `kill` at what is thrown at you: the deck takes it out of the air. */
    shoot = () => {
        const on = this.dodges.find((d) => d.live);
        if (!on) return false;
        const slot = hurlSlot(on.props.way, on.hurl.id);
        this.props.world.fire({ slots: [slot], pid: 0 }, () => {
            on.send({ type: 'shot' });
            this.props.host.emit({ type: 'acted', deed: { verb: 'zap', thing: 'hurl', detail: slot } });
        });
        return true;
    };
}
