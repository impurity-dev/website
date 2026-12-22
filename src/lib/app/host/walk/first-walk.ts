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
import type { Regard, Walk, WalkCue } from '#lib/visit/street';
import { AWAY_CALL } from '#lib/visit/street';
import type { StreetSet } from '#lib/visit/street/world';

/** What the walk reaches in the world: the head, the walker, and the street's alleys. */
type FirstWalkHost = {
    direct: (look: Regard | undefined) => unknown;
    player: Pick<Player, 'halt' | 'resume' | 'zoomTo'>;
    /** The street, once it is built. */
    street: Pick<StreetSet, 'walking' | 'remarked' | 'glitching'> | undefined;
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

    /** The arcade people's glitch was under way last frame. */
    private tearing = false;

    /** What the walk did that is seen and felt: the sounds, the head drawn off, the panel's nerves. */
    private felt = (cue: WalkCue) => {
        const { events } = this.props;
        // the panel's nerves: harder the nearer he comes (1 to 3)
        const startle = (level: number) => events.emit('watcher.startled', { level: Math.max(1, Math.min(3, Math.round(level))) });
        if (cue.kind === 'glare') {
            events.emit('walk.felt', { kind: 'glare' });
            startle(3);
        }
        if (cue.kind === 'knock') {
            events.emit('walk.felt', { kind: 'knock' });
            startle(1);
        }
        if (cue.kind === 'away') {
            events.emit('walk.felt', { kind: 'away' });
            events.emit('walk.called', { to: AWAY_CALL });
        }
        if (cue.kind === 'step') {
            events.emit('walk.felt', { kind: 'step', n: cue.n, of: cue.of });
            startle(1 + (cue.n / (cue.of - 1)) * 2);
        }
        if (cue.kind === 'tear') {
            events.emit('walk.felt', { kind: 'tear' });
            startle(3);
        }
    };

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
        // the visor zooms in on what he is looked at, and lets go of it with him
        host.player.zoomTo(view.zoom);
        host.street?.walking(view, this.typing);
        for (const cue of walk.takeCues()) this.felt(cue);
        // anyone of the arcade glitching in sight is heard too, as it begins
        const tearing = !!host.street?.glitching();
        if (tearing && !this.tearing) events.emit('walk.felt', { kind: 'tear' });
        this.tearing = tearing;
        // WINSLOW sees one of the arcade people look (the first time), and speaks of the walk's figure when it is time
        const odd = host.street?.remarked();
        if (odd) events.emit('walk.spoke', { who: 'butler', text: odd });
        const line = walk.takeLine();
        if (!line) return;
        events.emit('walk.spoke', { who: 'butler', text: line.text });
        if (line.call) events.emit('walk.called', { to: line.call });
    };
}
