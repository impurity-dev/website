import type { Handles } from '$lib/core/messaging/channels';
import type { MapCommands } from './messages';
import type { createMapView } from './view';

export const serveMap = (
	commands: Handles<MapCommands, Record<never, never>>,
	map: ReturnType<typeof createMapView>
) => {
	const off = [
		commands.handle('map.open', () => map.open()),
		commands.handle('map.close', () => map.close())
	];
	return () => off.forEach((release) => release());
};
