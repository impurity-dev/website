/** Joins the ambushes to the world: what they ask for goes over the buses. */
import { token } from '#lib/core/lifecycle/scope';
import type { Announces, Listens, Sends } from '#lib/core/messaging/channels';
import type { Avatar, CityCommands, CityEvents, CityReplies } from '#lib/visit/city/metropolis/index';
import type { WatcherCommands, WatcherEvents, WatcherReplies } from '#lib/kit/watcher';
import { Ambushes, type AmbushesProps } from './ambush';
import type { AmbushEvents } from './messages';

type Channels = {
    events: Announces<AmbushEvents> & Listens<WatcherEvents & CityEvents>;
    commands: Sends<CityCommands & WatcherCommands, CityReplies & WatcherReplies>;
};

export type AmbushDirectorProps = {
    channels: Channels;
    body: Avatar;
    /** What the ambushes may be told of the world beyond (see `AmbushesProps`). */
    options: Omit<AmbushesProps, 'host'>;
};

/** The ambushes, joined to the world: what they ask for goes over the buses. */
/** The ambushes joined to the world: one per visit scope. */
export const AMBUSHES = token<AmbushDirector>('ambushes');

export class AmbushDirector {
    readonly ambush: Ambushes;
    /** Stops hearing how the Watcher's challenges came out. */
    readonly off: () => void;

    private readonly body: Avatar;

    constructor(props: AmbushDirectorProps) {
        const { channels, body, options } = props;
        const { events, commands } = channels;
        this.body = body;
        this.ambush = new Ambushes({
            host: {
                raise: (challenge) => {
                    const started = !!commands.ask('watcher.ambush', challenge)?.started;
                    if (started) events.emit('ambush.struck', { by: challenge.source });
                    return started;
                },
                hold: (on) => void commands.dispatch('city.hold', { on }),
                knockBack: () => commands.ask('city.knockback', {})?.to,
                say: (lines) => events.emit('ambush.said', { lines: [...lines] })
            },
            ...options
        });
        this.off = events.on('watcher.acted', ({ what }) => {
            if (what === 'evaded' || what === 'escaped' || what === 'seen') this.ambush.outcome(what);
        });
    }

    /** Time passes. `challenging` is whether the Watcher still has something to be typed. */
    tick = (dt: number, challenging: () => boolean) => {
        const { ambush, body } = this;
        const going = !body.node && body.state !== 'idle';
        ambush.tick(dt, { at: body.at, going, riding: body.state === 'riding' });
        // a challenge given up some other way (ghost typed into it) leaves nothing to wait for
        if (ambush.machine.is('challenged') && !challenging()) ambush.outcome('dropped');
    };
}
