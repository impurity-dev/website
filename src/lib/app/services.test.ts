import { describe, expect, it } from 'vitest';
import { VISIT_CLOCK } from '#lib/core/game-loop';
import { SETTINGS } from '#lib/core/settings';
import { SOUND } from '#lib/kit/audio';
import { AVATAR } from '#lib/visit/city/metropolis/index';
import { STORY } from '#lib/visit/story';
import { WATCHER } from '#lib/kit/watcher';
import { Settings } from '#lib/core/settings';
import { WindowService } from '#lib/core/window-service';
import { createAppScope, createVisitScope } from './services';

describe('the scopes', () => {
	it('two roots share no service: a beat in one leaves the other unchanged', () => {
		const one = createVisitScope(
			createAppScope(new Settings({ matches: () => false }), new WindowService())
		);
		const two = createVisitScope(
			createAppScope(new Settings({ matches: () => false }), new WindowService())
		);
		const before = two.get(AVATAR).node;
		one.get(AVATAR).place('plaza:edge');
		expect(one.get(AVATAR).node).toBe('plaza:edge');
		expect(two.get(AVATAR).node).toBe(before);
		expect(one.get(STORY)).not.toBe(two.get(STORY));
	});

	it('a visit scope gives its own avatar and watcher, and one settings for the page', () => {
		const app = createAppScope(new Settings({ matches: () => false }), new WindowService());
		const a = createVisitScope(app);
		const b = createVisitScope(app);
		expect(a.get(AVATAR)).not.toBe(b.get(AVATAR));
		expect(a.get(WATCHER)).not.toBe(b.get(WATCHER));
		expect(a.get(SETTINGS)).toBe(b.get(SETTINGS));
		expect(a.get(SOUND)).toBe(b.get(SOUND));
	});

	it('dropping a visit leaves the app scope working, and a new visit starts its clock afresh', () => {
		const app = createAppScope(new Settings({ matches: () => false }), new WindowService());
		const first = createVisitScope(app);
		const clock = first.get(VISIT_CLOCK);
		let steps = 0;
		clock.fixed.add('count', () => void steps++);
		clock.advance(0.01); // less than a step: it is owed to the next frame
		first.dispose();
		expect(app.get(SOUND)).toBeDefined();
		const second = createVisitScope(app);
		const fresh = second.get(VISIT_CLOCK);
		expect(fresh).not.toBe(clock);
		fresh.fixed.add('count', () => void steps++);
		fresh.advance(0.01);
		expect(steps).toBe(0);
	});
});
