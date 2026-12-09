import { readable, type Readable } from 'svelte/store';
import { Machine } from '$lib/core/machine';

type ViewInput = { type: 'open' } | { type: 'close' };

/** Whether the map is on screen. It only reads the city; opening it changes nothing in it. */
export class MapView {
	readonly view = new Machine<'closed' | 'open', ViewInput>({
		id: 'map',
		initial: 'closed',
		states: {
			closed: { to: ['open'], on: { open: () => 'open' } },
			open: { to: ['closed'], on: { close: () => 'closed' } }
		}
	});

	/** Svelte store of "is it open". */
	readonly shown: Readable<boolean> = readable(false, (set) => {
		set(this.view.is('open'));
		return this.view.onChange(({ to }) => set(to === 'open'));
	});

	constructor() {
		this.view.start();
	}

	open = () => this.view.send({ type: 'open' });
	close = () => this.view.send({ type: 'close' });
}

export const mapView = new MapView();
