import { describe, expect, it, vi } from 'vitest';
import { TAP_SLOP, watchPointer } from './pointer';

const setup = (armed = true) => {
    const listeners = new Map<string, (event: object) => void>();
    const canvas = {
        addEventListener: (type: string, listener: (event: object) => void) => listeners.set(type, listener),
        removeEventListener: (type: string) => listeners.delete(type),
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 100 })
    } as unknown as HTMLCanvasElement;
    const handlers = { hover: vi.fn(), tap: vi.fn(), world: { armed } };
    const detach = watchPointer(canvas, handlers);
    const fire = (type: string, x = 0, y = 0, pointerType = 'mouse') => listeners.get(type)?.({ clientX: x, clientY: y, pointerId: 1, button: 0, pointerType });
    return { handlers, detach, fire, listeners };
};

describe('watchPointer', () => {
    it('reports a still press as a tap, in screen coordinates', () => {
        const { handlers, fire } = setup();
        fire('pointerdown', 150, 25);
        fire('pointerup', 150, 25);
        expect(handlers.tap).toHaveBeenCalledWith([0.5, 0.5]);
    });

    it('does not treat a drag as a tap, even one that comes back', () => {
        const { handlers, fire } = setup();
        fire('pointerdown', 100, 50);
        fire('pointermove', 100 + TAP_SLOP * 3, 50);
        fire('pointerup', 100, 50);
        expect(handlers.tap).not.toHaveBeenCalled();
    });

    it('ignores a press that began while it was not armed', () => {
        const { handlers, fire } = setup(false);
        fire('pointerdown', 100, 50);
        fire('pointerup', 100, 50);
        expect(handlers.tap).not.toHaveBeenCalled();
    });

    it('hovers for a mouse only, and stops when it leaves', () => {
        const { handlers, fire } = setup();
        fire('pointermove', 100, 50, 'touch');
        expect(handlers.hover).not.toHaveBeenCalled();
        fire('pointermove', 100, 50);
        expect(handlers.hover).toHaveBeenLastCalledWith([0, 0]);
        fire('pointerleave');
        expect(handlers.hover).toHaveBeenLastCalledWith(undefined);
    });

    it('detaches every listener', () => {
        const { detach, listeners } = setup();
        detach();
        expect(listeners.size).toBe(0);
    });
});
