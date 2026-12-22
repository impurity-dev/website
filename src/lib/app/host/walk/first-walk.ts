/**
 * The first walk down the street, joined to the world (`visit/street/folk/walk.ts` is its rules): it hears
 * the walker pass the marks, what is being typed, the beat and what the story has the head on, and each frame
 * has the walker halted or on again, the head held on the alley it is at, the two alleys' lamps and the
 * figure in them set, and WINSLOW's line said (and the head called to the arcade for a moment, which it comes
 * back from of itself). Wiring only.
 */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import type { EventBus } from '#lib/core/messaging/bus';
import type { Events } from '#lib/app/stage/messages';
import type { Player } from '#lib/player/world';
import type { Regard, Walk } from '#lib/visit/street';
import type { StreetSet } from '#lib/visit/street/world';

/** What the walk reaches in the world: the head, the walker, and the street's alleys. */
type FirstWalkHost = {
    direct: (look: Regard | undefined) => unknown;
    player: Pick<Player, 'halt' | 'resume'>;
    /** The street, once it is built. */
    street: Pick<StreetSet, 'walking' | 'remarked'> | undefined;
};

export type FirstWalkProps = {
    walk: Walk;
    events: EventBus<Events>;
    host: FirstWalkHost;
};

export class FirstWalk extends Lifecycle {
    private typing = false;
    /** The walker is halted by the walk. */
    private held = false;
    /** What the story has the head on: where it goes back to when the walk lets go of it. */
    private regarded: Regard | undefined;
    /** The head is held on an alley by the walk. */
    private looked = false;

    constructor(private readonly props: FirstWalkProps) {
        super();
        const { walk, events } = props;
        this.listen(events, 'player.passed', ({ node, bound }) => walk.passed(node, bound));
        this.listen(events, 'story.beat', ({ beat }) => walk.at(beat));
        this.listen(events, 'shell.typing', ({ typing }) => (this.typing = typing));
        this.listen(events, 'shell.typed', () => walk.typed());
        this.listen(events, 'opening.regarded', ({ thing }) => (this.regarded = thing as Regard | undefined));
    }

    /** The opening is at `beat` (also told by `story.beat`; a world built late is told here). */
    at = (beat: string | undefined) => this.props.walk.at(beat);

    /** A frame: the walk goes on by `dt`, and the world is told what it asks. */
    update = (dt: number) => {
        const { walk, host, events } = this.props;
        walk.tick(dt, this.typing);
        const view = walk.view();
        if (view.holding !== this.held) {
            this.held = view.holding;
            if (this.held) host.player.halt();
            else host.player.resume();
        }
        // held on the alley while the walk has it; given back to what the story had it on after
        if (view.look) host.direct(view.look as Regard);
        else if (this.looked) host.direct(this.regarded);
        this.looked = view.look !== undefined;
        host.street?.walking(view, this.typing);
        // WINSLOW sees one of the arcade people look (the first time), and speaks of the walk's figure when it is time
        const odd = host.street?.remarked();
        if (odd) events.emit('walk.spoke', { who: 'butler', text: odd });
        const line = walk.takeLine();
        if (!line) return;
        events.emit('walk.spoke', { who: 'butler', text: line.text });
        if (line.call) events.emit('walk.called', { to: line.call });
    };
}
