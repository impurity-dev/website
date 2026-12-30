import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import { Batch, type Instanced } from './batch';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

type DotProps = { x: number };

class Dot implements Instanced {
    changed = true;
    constructor(private readonly props: DotProps) {}
    writeMatrix = (out: Float32Array, offset: number) => {
        out[offset] = this.props.x;
    };
    settle = () => {
        this.changed = false;
    };
}

type DotsProps = { dots: Dot[] };

class Dots extends Batch<Dot> {
    constructor(props: DotsProps) {
        super({ scene: createFakeScene() as never, mesh: lite.createBox({} as never, {}) as never, items: props.dots });
    }
    update = () => this.sync();
}

const laid = () => (lite.setThinInstances as ReturnType<typeof vi.fn>).mock.calls.at(-1)![1] as Float32Array;

describe('Batch', () => {
    it('lays each one’s matrix at its place in the series, and settles them', () => {
        const [a, b] = [new Dot({ x: 3 }), new Dot({ x: 7 })];
        new Dots({ dots: [a, b] });

        expect([laid()[0], laid()[16]]).toEqual([3, 7]);
        expect([a.changed, b.changed]).toEqual([false, false]);
    });

    it('lays again only when one has changed', () => {
        const a = new Dot({ x: 1 });
        const dots = new Dots({ dots: [a] });
        vi.clearAllMocks();
        dots.update();
        expect(lite.setThinInstances).not.toHaveBeenCalled();
        a.changed = true;
        dots.update();
        expect(lite.setThinInstances).toHaveBeenCalledTimes(1);
    });

    it('takes and gives up members, and hides them all without losing them', () => {
        const [a, b] = [new Dot({ x: 1 }), new Dot({ x: 2 })];
        const dots = new Dots({ dots: [a] });
        dots.add(b);
        expect(dots.size).toBe(2);
        dots.setActive(false);
        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
        dots.remove(a);
        expect(dots.size).toBe(1);
        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
        dots.setActive(true);
        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 1);
    });
});
