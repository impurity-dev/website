import { describe, expect, it, vi } from 'vitest';
import { DisposableManager } from './disposable';

describe('DisposableManager', () => {
    it('disposes everything added, in insertion order', () => {
        const manager = new DisposableManager();
        const order: string[] = [];
        manager.add({ dispose: () => order.push('a') });
        manager.addSubscriber(() => order.push('b'));
        manager.addObserver({ remove: () => order.push('c') });

        manager.dispose();

        expect(order).toEqual(['a', 'b', 'c']);
    });

    it('forgets disposables after disposing so a second dispose is a no-op', () => {
        const manager = new DisposableManager();
        const dispose = vi.fn();
        manager.add({ dispose });

        manager.dispose();
        manager.dispose();

        expect(dispose).toHaveBeenCalledTimes(1);
    });

    it('accepts new disposables after disposing', () => {
        const manager = new DisposableManager();
        manager.dispose();
        const dispose = vi.fn();
        manager.add({ dispose });

        manager.dispose();

        expect(dispose).toHaveBeenCalledTimes(1);
    });
});
