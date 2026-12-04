/**
 * What is laid over the world for the page: labels on the realm's things, the street's signs
 * as large as they look from here, and the visor (the way the head points and what it holds,
 * or the thing looked at, whose command is offered at the prompt). Each is told to the page
 * only when it has changed.
 */
import type { Events } from '../messages';
import type { Announces } from '$lib/core/messaging/channels';
import { bearing } from '$lib/engine/cameras/head';
import { worldToScreen, type ScreenPoint, type View } from '$lib/engine/scene/framing';
import type { HungSign, Marker, PlacedMarker, PlacedSign, Sight } from '$lib/engine/scene/realm';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import type { Hold } from './head';

/** Signs further off than this are not drawn: the fog has them. */
const SIGN_REACH = 320;
/** Signs smaller than this many pixels are not drawn. */
const SIGN_SMALLEST = 3;
/** The tallest a sign's characters are drawn, as a share of the screen's height. */
const SIGN_LARGEST = 0.05;
/** How far from the middle of the view something can be and still be what is looked at. */
const REGARD = 0.35;
const UPRIGHT = 0.5;
/** How strongly something merely looked at is lit. */
export const GLANCE = 0.6;

/** What the visor shows: the way the head points, and what it has hold of. */
export type Visor = {
	/** Degrees round from east, 0..359. */
	heading: number;
	/** What is being faced or looked at: where on screen, in percent, and how surely. */
	lock: { x: number; y: number; label: string; strength: number } | undefined;
};

export type MarkerListener = (markers: PlacedMarker[]) => void;
export type SignListener = (signs: PlacedSign[]) => void;
export type VisorListener = (visor: Visor) => void;

/** A point on screen as percent across and down. */
const percent = (v: number) => Math.round((v + 1) * 500) / 10;

/** Markers where their things are on screen (those off it are kept, hidden). */
export const placeMarkers = (markers: readonly Marker[], view: View): PlacedMarker[] =>
	markers.map(({ at, ...marker }) => {
		const { at: screen, depth } = worldToScreen(view, at);
		const shown = depth >= 1 && Math.abs(screen[0]) <= 1.05 && Math.abs(screen[1]) <= 1.05;
		return {
			...marker,
			shown,
			x: shown ? percent(screen[0]) : 0,
			y: shown ? percent(-screen[1]) : 0
		};
	});

/** Signs where they hang on screen, as large as they look from here (none too near or far). */
export const hangSigns = (signs: readonly HungSign[], view: View, height: number) => {
	const placed: PlacedSign[] = [];
	for (const { at, size, ...sign } of signs) {
		const { at: screen, depth } = worldToScreen(view, at);
		if (depth < 1 || depth > SIGN_REACH) continue;
		if (Math.abs(screen[0]) > 1.3 || Math.abs(screen[1]) > 1.3) continue;
		// a sign right overhead would fill the view: none is drawn taller than a share of it
		const px = Math.min(
			Math.round((size / (Math.tan(view.fov / 2) * depth)) * (height / 2)),
			Math.round(height * SIGN_LARGEST)
		);
		if (px < SIGN_SMALLEST) continue;
		placed.push({
			...sign,
			anger: Math.round(sign.anger * 20) / 20,
			x: percent(screen[0]),
			y: percent(-screen[1]),
			px
		});
	}
	return placed;
};

/** Calls `tell` only when what it is given differs from last time. */
const onChange = <T>(tell: (value: T) => void) => {
	let last = '';
	return (value: T) => {
		const key = JSON.stringify(value);
		if (key === last) return;
		last = key;
		tell(value);
	};
};

export class Overlays {
	private readonly markers: (placed: PlacedMarker[]) => void;
	private readonly signs: (placed: PlacedSign[]) => void;
	private readonly visor: (visor: Visor) => void;
	/** The command offered for what is being looked at. */
	private offered: string | undefined;

	constructor(
		private readonly events: Announces<Pick<Events, 'world.regarded'>>,
		listeners: { markers: MarkerListener; signs: SignListener; visor: VisorListener }
	) {
		this.markers = onChange(listeners.markers);
		this.signs = onChange(listeners.signs);
		this.visor = onChange(listeners.visor);
	}

	/** Lay the labels and signs of what is shown (nothing while travelling or watching the arrival). */
	label = (view: View, height: number, shown: { markers: Marker[]; signs: HungSign[] }) => {
		this.markers(placeMarkers(shown.markers, view));
		this.signs(hangSigns(shown.signs, view, height));
	};

	/**
	 * Light what the head holds, or else what the viewer has turned their head onto, and say so:
	 * the visor's lock, and the command offered for it. `regard` lights the thing in the realm.
	 */
	regard = ({
		view,
		held,
		sights,
		looking,
		regard
	}: {
		view: View;
		/** What a typed line has the head hold, while at rest. */
		held: Hold | undefined;
		/** What could be looked at, while the viewer looks about at rest. */
		sights: readonly Sight[] | undefined;
		looking: boolean;
		regard: (key: string | undefined, strength: number) => void;
	}) => {
		const onScreen = (point: Vec3Tuple): ScreenPoint | undefined => {
			const { at, depth } = worldToScreen(view, point);
			return depth > 0 ? at : undefined;
		};
		const place = (at: ScreenPoint, label: string, strength: number) => ({
			x: Math.round((Math.max(-0.96, Math.min(0.96, at[0])) + 1) * 500) / 10,
			y: Math.round((Math.max(-0.96, Math.min(0.96, -at[1])) + 1) * 500) / 10,
			label,
			strength: Math.round(strength * 20) / 20
		});
		let lock: Visor['lock'];
		let command: string | undefined;
		let key: string | undefined;
		if (held) {
			const at = onScreen(held.at);
			if (at) lock = place(at, held.what.split('/').pop()!, held.amount);
			key = held.what;
		} else if (looking) {
			let nearest = REGARD;
			for (const sight of sights ?? []) {
				const at = onScreen(sight.at);
				if (!at) continue;
				// across counts for more than up and down: a head is turned, not craned
				const off = Math.hypot(at[0] * view.aspect, at[1] * UPRIGHT);
				if (off >= nearest) continue;
				nearest = off;
				lock = place(at, sight.label, GLANCE);
				command = sight.command;
				key = sight.key;
			}
		}
		regard(key, held ? held.amount : key ? GLANCE : 0);
		if (command !== this.offered) {
			this.offered = command;
			this.events.emit('world.regarded', { command });
		}
		const { yaw } = bearing(view.pose);
		this.visor({ heading: (Math.round((yaw * 180) / Math.PI) + 360) % 360, lock });
	};
}
