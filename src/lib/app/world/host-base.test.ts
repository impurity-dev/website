import { describe, expect, it, vi } from 'vitest';
import { Settings } from '#lib/core/settings';
import { HostBase, type HostBaseProps } from './host-base';

class Probe extends HostBase {
    freed = vi.fn();
    constructor(props: HostBaseProps) {
        super(props);
        this.own({ dispose: this.freed });
    }
    async onEnter() {}
    onUpdate() {}
    get made() {
        return this.make;
    }
    get seen() {
        return { scene: this.scene, canvas: this.canvas, settings: this.settings, events: this.events };
    }
}

const props = (extra: Partial<HostBaseProps> = {}) =>
    ({ settings: new Settings({ matches: () => false }), scene: {}, canvas: {}, shaders: {}, voxels: {}, events: {}, ...extra }) as unknown as HostBaseProps;

describe('HostBase', () => {
    it('keeps what it is given for the parts it builds', () => {
        const p = props();
        const host = new Probe(p);

        expect(host.seen).toEqual({ scene: p.scene, canvas: p.canvas, settings: p.settings, events: p.events });
    });

    it('makes parts with `new` unless it is handed something else', () => {
        class Thing {
            constructor(readonly n: number) {}
        }
        const make = vi.fn();
        expect(new Probe(props({ make })).made).toBe(make);
        const made = new Probe(props()).made;

        expect(made(Thing, 3)).toBeInstanceOf(Thing);
    });

    it('lets go of what it owns on exit, and has nothing to do once registered', async () => {
        const host = new Probe(props());
        host.onRegistered();
        await host.onExit();

        expect(host.freed).toHaveBeenCalledOnce();
    });
});
