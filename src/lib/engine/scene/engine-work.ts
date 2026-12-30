import { createEngine } from '@babylonjs/lite';
import { LoadWork } from '#lib/core/machine/loadable';

export type EngineWorkProps = { canvas: HTMLCanvasElement };

/** The 3D engine, made on the page's canvas: loaded here and not by a state's needs, since it needs the canvas. */
export class EngineWork extends LoadWork<Awaited<ReturnType<typeof createEngine>>> {
    readonly id = 'engine';
    private readonly canvas: HTMLCanvasElement;

    constructor(props: EngineWorkProps) {
        super();
        this.canvas = props.canvas;
    }

    run() {
        return createEngine(this.canvas, { msaaSamples: 4 });
    }
}
