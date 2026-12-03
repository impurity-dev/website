/** Joins the ambushes to the world: what they ask for goes over the buses. */
import type { Announces, Listens, Sends } from '$lib/core/messaging/channels';
import type { Avatar, CityCommands, CityEvents, CityReplies } from '$lib/features/city';
import type { WatcherCommands, WatcherEvents, WatcherReplies } from '$lib/features/watcher';
import { createAmbush } from './ambush';
import type { AmbushEvents } from './messages';

type Channels = {
	events: Announces<AmbushEvents> & Listens<WatcherEvents & CityEvents>;
	commands: Sends<CityCommands & WatcherCommands, CityReplies & WatcherReplies>;
};

export const directAmbush = (
	{ events, commands }: Channels,
	body: Avatar,
	options: Parameters<typeof createAmbush>[1] = {}
) => {
	const ambush = createAmbush(
		{
			raise: (challenge) => {
				const started = !!commands.ask('watcher.ambush', challenge)?.started;
				if (started) events.emit('ambush.struck', { by: challenge.source });
				return started;
			},
			hold: (on) => void commands.dispatch('city.hold', { on }),
			knockBack: () => commands.ask('city.knockback', {})?.to,
			say: (lines) => events.emit('ambush.said', { lines: [...lines] })
		},
		options
	);
	const off = events.on('watcher.acted', ({ what }) => {
		if (what === 'evaded' || what === 'escaped' || what === 'seen') ambush.outcome(what);
	});
	return {
		ambush,
		/** Time passes. `challenging` is whether the Watcher still has something to be typed. */
		tick: (dt: number, challenging: () => boolean) => {
			const going = !body.node && body.state !== 'idle';
			ambush.tick(dt, { at: body.at, going, riding: body.state === 'riding' });
			// a challenge given up some other way (ghost typed into it) leaves nothing to wait for
			if (ambush.machine.is('challenged') && !challenging()) ambush.outcome('dropped');
		},
		off
	};
};
