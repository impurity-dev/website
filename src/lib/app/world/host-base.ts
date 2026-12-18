import { construct, type Make } from '#lib/core/make';
import type { SceneContext } from '@babylonjs/lite';
import type { Settings } from '#lib/core/settings';
import type { EventBus } from '#lib/core/messaging/bus';
import type { Events } from '#lib/app/messages';
import type { VoxelFactory } from '#lib/engine/voxels/factory';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { Lifecycle } from '#lib/core/lifecycle';

export type HostBaseProps = {
    /** What the visitor asked of the page. */
    settings: Settings;
    scene: SceneContext;
    canvas: HTMLCanvasElement;
    shaders: ShaderLibrary;
    voxels: VoxelFactory;
    /** Makes the parts the host builds; the default calls `new`. */
    make?: Make;
    events: EventBus<Events>;
};

export abstract class HostBase extends Lifecycle {
    protected readonly scene: SceneContext;
    protected readonly canvas: HTMLCanvasElement;
    protected readonly shaders: ShaderLibrary;
    protected readonly voxels: VoxelFactory;
    protected readonly make: Make;
    protected readonly events: EventBus<Events>;
    protected readonly settings: Settings;
    constructor(props: HostBaseProps) {
        super();
        const { scene, canvas, shaders, voxels, events, settings } = props;
        this.scene = scene;
        this.canvas = canvas;
        this.shaders = shaders;
        this.voxels = voxels;
        this.make = props.make ?? construct;
        this.events = events;
        this.settings = settings;
    }
    /** Build scene content. Runs before `registerScene`. */
    abstract onEnter(): Promise<void>;
    /** Runs once after the scene has been registered with the engine. */
    onRegistered(): void {}
    abstract onUpdate(delta: number): void;
    onExit = async (): Promise<void> => this.disposeOwned();
}
