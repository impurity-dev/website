import { describe, expect, it, vi } from 'vitest';
import { DisposableManager } from './disposable';

describe('DisposableManager', () => {
    it('disposes everything it was given, in the order added', () => {
        const manager = new DisposableManager();
        const order: string[] = [];
        manager.add({ dispose: () => order.push('a') });
        manager.addSubscriber(() => order.push('b'));
        manager.addObserver({ remove: () => order.push('c') });

        manager.dispose();

        expect(order).toEqual(['a', 'b', 'c']);
    });

    it('lets go of them once: a second dispose does nothing', () => {
        const manager = new DisposableManager();
        const gone = vi.fn();
        manager.addSubscriber(gone);

        manager.dispose();
        manager.dispose();

        expect(gone).toHaveBeenCalledTimes(1);
    });
});
