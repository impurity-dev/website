import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '$lib/core/messaging/bus';
import type { Events } from '../messages';
import { CUES, cueHead } from './cues';

const heard = (cues = CUES) => {
	const events = new EventBus<Events>();
	const head = { gesture: vi.fn(), glance: vi.fn() };
	const off = cueHead(events, head, cues);
	return { events, head, off };
};

describe('what the head does about what happens', () => {
	it('looks round for a listing, leans in for a take, bends to a machine', () => {
		const { events, head } = heard();
		events.emit('shell.pinged', { paths: ['/home'] });
		events.emit('rewards.taken', { id: 'x' as never });
		events.emit('hub.worked', {});
		expect(head.gesture.mock.calls.map((c) => c[0])).toEqual(['sweep', 'take', 'work']);
	});

	it('lifts the chin and turns to the way that rises when a puzzle is solved', () => {
		const { events, head } = heard();
		events.emit('hub.solved', { toward: 'ledger' });
		expect(head.gesture).toHaveBeenCalledWith('solved');
		expect(head.glance).toHaveBeenCalledWith('ledger');
	});

	it('dodges what is escaped and jolts at what is seen, and does nothing for the rest', () => {
		const { events, head } = heard();
		events.emit('watcher.acted', { what: 'evaded' });
		events.emit('watcher.acted', { what: 'escaped' });
		events.emit('watcher.acted', { what: 'scare' });
		events.emit('watcher.acted', { what: 'seen' });
		expect(head.gesture.mock.calls.map((c) => c[0])).toEqual(['dodge', 'dodge', 'jolt', 'jolt']);
		head.gesture.mockClear();
		events.emit('watcher.acted', { what: 'traced' } as never);
		expect(head.gesture).not.toHaveBeenCalled();
	});

	it('stops listening when it is let go, and takes a cue added to the table', () => {
		const { events, head, off } = heard();
		for (const release of off) release();
		events.emit('shell.pinged', { paths: [] });
		expect(head.gesture).not.toHaveBeenCalled();
		const extra = heard([{ on: 'city.step', gesture: () => 'work' } as never]);
		extra.events.emit('city.step', {});
		expect(extra.head.gesture).toHaveBeenCalledWith('work');
	});
});
