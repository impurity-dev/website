import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Sleeper } from './sleeper';

describe('Sleeper', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('settles a pause once its time has passed', async () => {
		const sleeper = new Sleeper();
		const done = vi.fn();
		void sleeper.sleep(500).then(done);
		await vi.advanceTimersByTimeAsync(499);
		expect(done).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1);
		expect(done).toHaveBeenCalledOnce();
	});

	it('never settles a pause that was waiting when it was disposed', async () => {
		const sleeper = new Sleeper();
		const done = vi.fn();
		void sleeper.sleep(500).then(done);
		sleeper.dispose();
		await vi.advanceTimersByTimeAsync(1000);
		expect(done).not.toHaveBeenCalled();
		expect(vi.getTimerCount()).toBe(0);
	});

	it('never settles a pause asked for after it was disposed', async () => {
		const sleeper = new Sleeper();
		sleeper.dispose();
		const done = vi.fn();
		void sleeper.sleep(10).then(done);
		await vi.advanceTimersByTimeAsync(100);
		expect(done).not.toHaveBeenCalled();
	});
});
