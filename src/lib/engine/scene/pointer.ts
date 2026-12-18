import type { ScreenPoint } from './framing';
import { DisposableManager } from '#lib/engine/shared/disposable';

/** Pixels a press may wander and still count as a click rather than a drag. */
export const TAP_SLOP = 6;

export type PointerHandlers = {
	/** Where a mouse is resting over the canvas, or nowhere. */
	hover: (at: ScreenPoint | undefined) => void;
	/** A click or tap that was not a drag. */
	tap: (at: ScreenPoint) => void;
	/** Whether a press starting now may become a tap (read live). */
	world: { readonly armed: boolean };
};

/** Tell hovering and tapping apart from the camera's dragging. Returns the detach. */
export const watchPointer = (canvas: HTMLCanvasElement, { hover, tap, world }: PointerHandlers) => {
	let press: { id: number; x: number; y: number } | undefined;

	const at = ({ clientX, clientY }: PointerEvent): ScreenPoint => {
		const rect = canvas.getBoundingClientRect();
		return [
			((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
			1 - ((clientY - rect.top) / Math.max(1, rect.height)) * 2
		];
	};
	const wandered = (event: PointerEvent) =>
		!!press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > TAP_SLOP;

	const listeners = {
		pointerdown: (event: PointerEvent) => {
			press =
				event.button === 0 && world.armed
					? { id: event.pointerId, x: event.clientX, y: event.clientY }
					: undefined;
		},
		pointermove: (event: PointerEvent) => {
			if (event.pointerType === 'mouse') hover(at(event));
			if (wandered(event)) press = undefined;
		},
		pointerup: (event: PointerEvent) => {
			if (press && press.id === event.pointerId && !wandered(event)) tap(at(event));
			press = undefined;
		},
		pointercancel: () => (press = undefined),
		pointerleave: () => hover(undefined)
	};
	const disposable = new DisposableManager();
	for (const [type, listener] of Object.entries(listeners) as [string, EventListener][]) {
		canvas.addEventListener(type, listener);
		disposable.addSubscriber(() => canvas.removeEventListener(type, listener));
	}
	return disposable.dispose;
};
