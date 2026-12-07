/**
 * Going from one realm to another: lunge out, the wipe or (between realms that can come
 * undone) a door's tunnel, swap, burst in, settle. A trip asked for during another is queued
 * and made when it lands. This keeps the trip; the controller says when one starts and ends.
 */
import type { SceneContext } from '@babylonjs/lite';
import { getLocation, HUB_ID, type Rgb } from '$lib/content/locations';
import type { Announces } from '$lib/core/messaging/channels';
import type { CameraController } from '$lib/engine/cameras/controller';
import type { Pose } from '$lib/engine/cameras/director';
import { pushPose, type Realm } from '$lib/engine/scene/realm';
import {
	advanceElapsed,
	BASE_FOV,
	durationOf,
	PORTAL_TIMING,
	sampleTransition,
	TIMING,
	type TransitionPlan
} from '$lib/engine/scene/transition';
import { NO_WORMHOLE, Wormhole } from '$lib/engine/scene/wormhole';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import type { Events } from '../messages';

/** What is left of a trip through a door when it is skipped: the last settling in. */
const SKIPPED_TAIL = 0.25;

/** Paints the full-screen voxel wipe: `cover` 0 = clear, 1 = covered, in `color`. */
export type CoverListener = (cover: number, color: Rgb) => void;

export type Jump = {
	plan: TransitionPlan;
	from: Realm;
	to: Realm;
	elapsed: number;
	swapped: boolean;
	/** The old realm has been put away and the new is not yet shown: only the tunnel is left. */
	hidden?: boolean;
};

export type TravelHost = {
	camera: () => CameraController | undefined;
	current: () => Realm | undefined;
	/** The city: coming into it part way along the opening, you surface where you stand. */
	hub: () => Realm | undefined;
	/** Where the visitor stands in the opening, if they stand somewhere of its. */
	standing: () => Pose | undefined;
	/** Show this realm now, and put the one shown away. */
	show: (realm: Realm) => void;
	/** The old realm is put away: whatever hunted in it too. */
	hidden: () => void;
	/** A trip sets off, and lands. */
	setOff: () => void;
	land: () => void;
	cover: CoverListener;
	reduced: () => boolean;
};

export class Traveller {
	private readonly wormhole: Wormhole;
	private jump: Jump | undefined;
	private queued: string | undefined;

	constructor(
		{ scene, shaders }: { scene: SceneContext; shaders: ShaderManager },
		private readonly host: TravelHost,
		private readonly events: Announces<Pick<Events, 'world.travelling' | 'world.arrived'>>
	) {
		this.wormhole = new Wormhole({ scene, shaders });
	}

	/** The trip under way, if any. */
	get trip(): Readonly<Jump> | undefined {
		return this.jump;
	}

	/** Forget the trip (the camera has left it, or is being torn down). */
	end = () => {
		this.jump = undefined;
	};

	/** Give up the trip where it is: nothing queued, and no tunnel left on screen. */
	abort = (pose: Pose) => {
		this.jump = undefined;
		this.queued = undefined;
		this.wormhole.update(0, NO_WORMHOLE, pose);
	};

	/** Forget anything queued. */
	unqueue = () => (this.queued = undefined);

	/** Go to `to` from `current`; during another trip, once that one lands. */
	go = (to: Realm) => {
		const camera = this.host.camera();
		const from = this.host.current();
		if (!camera || !from) return;
		if (this.jump) {
			this.queued = to.id;
			return;
		}
		if (to === from) return;
		const pose = camera.head();
		const stand = to === this.host.hub() ? this.host.standing() : undefined;
		const plan: TransitionPlan = {
			from: pose,
			out: from.exit(to.id, pose),
			entry: stand ? pushPose(stand, -20) : to.entry(from.id),
			rest: stand ?? to.rig(0),
			lens: { from: from.fov ?? BASE_FOV, to: to.fov ?? BASE_FOV },
			color: getLocation(to.id)?.accent ?? to.theme.accent,
			// between realms that can come undone, a door is walked through
			portal: !stand && !!from.chaos && !!to.chaos && !this.host.reduced(),
			direction: from === this.host.hub() ? 'in' : 'out'
		};
		this.host.setOff();
		this.jump = { plan, from, to, elapsed: 0, swapped: false };
		this.events.emit('world.travelling', {
			to: to.id,
			duration: durationOf(plan.portal ? PORTAL_TIMING : TIMING),
			portal: plan.portal ? plan.direction : undefined
		});
	};

	/** A trip through a door is cut short: straight to the last moments of it. */
	skip = () => {
		const { jump } = this;
		if (jump?.plan.portal)
			jump.elapsed = Math.max(jump.elapsed, durationOf(PORTAL_TIMING) - SKIPPED_TAIL);
	};

	/**
	 * One frame of the trip (`intercepted`: the Watcher has stopped it to ask something, which
	 * slows it before the swap). The realm queued next, once it lands.
	 */
	advance = (delta: number, intercepted: boolean): string | undefined => {
		const jump = this.jump!;
		const camera = this.host.camera()!;
		const { plan } = jump;
		jump.elapsed = advanceElapsed(
			jump.elapsed,
			delta,
			intercepted && !jump.swapped,
			plan.portal ? PORTAL_TIMING : TIMING
		);
		const frame = sampleTransition(plan, jump.elapsed);

		// the old world is gone: put the whole realm away, so nothing of it shows through the tunnel
		if (frame.hidden && !jump.hidden) {
			jump.hidden = true;
			jump.from.chaos?.(0, plan.out.position, 0);
			jump.from.setActive(false);
			this.host.hidden();
		}
		if (frame.swapped && !jump.swapped) {
			jump.swapped = true;
			this.host.show(jump.to);
		}
		if (plan.portal) {
			// going in, the world flies to the door; coming out, away from us
			const from = plan.direction === 'out' ? plan.from.position : plan.out.position;
			if (jump.swapped) jump.to.chaos?.(frame.chaos, plan.entry.position, 0);
			else if (!jump.hidden) jump.from.chaos?.(frame.chaos, from, frame.push);
		}
		this.wormhole.update(
			delta,
			frame.tunnel ? { ...frame.tunnel, tint: plan.color } : NO_WORMHOLE,
			frame.pose
		);
		camera.setPose(frame.pose, 0);
		camera.setFov(frame.fov);
		this.host.cover(frame.cover, plan.color);
		if (!frame.done) return undefined;

		this.host.land();
		camera.setFov(this.host.current()?.fov ?? BASE_FOV);
		this.host.cover(0, plan.color);
		this.wormhole.update(0, NO_WORMHOLE, frame.pose);
		this.events.emit('world.arrived', { to: jump.to.id });
		const next = this.queued;
		this.queued = undefined;
		return next && next !== (this.host.current()?.id ?? HUB_ID) ? next : undefined;
	};

	dispose = () => this.wormhole.dispose();
}
