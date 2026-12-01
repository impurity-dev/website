import { readable } from 'svelte/store';
import { Machine } from '$lib/core/machine';

type ViewInput = { type: 'open' } | { type: 'close' };

/** Whether the map is on screen. It only reads the city; opening it changes nothing in it. */
export const createMapView = () => {
	const view = new Machine<'closed' | 'open', ViewInput>({
		id: 'map',
		initial: 'closed',
		states: {
			closed: { to: ['open'], on: { open: () => 'open' } },
			open: { to: ['closed'], on: { close: () => 'closed' } }
		}
	});
	view.start();
	return {
		view,
		open: () => view.send({ type: 'open' }),
		close: () => view.send({ type: 'close' }),
		/** Svelte store of "is it open". */
		shown: readable(false, (set) => {
			set(view.is('open'));
			return view.onChange(({ to }) => set(to === 'open'));
		})
	};
};

export const mapView = createMapView();
