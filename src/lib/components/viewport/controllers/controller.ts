import type { SceneContext } from '@babylonjs/lite';
import type { EventBus, Events } from '../../events/bus';
import type { ShaderManager } from '../shaders/manager';
import { DisposableManager } from '../shared/disposable';

export type ControllerProps = {
	scene: SceneContext;
	canvas: HTMLCanvasElement;
	shaders: ShaderManager;
	bus: EventBus<Events>;
};

export abstract class Controller {
	protected readonly scene: SceneContext;
	protected readonly canvas: HTMLCanvasElement;
	protected readonly shaders: ShaderManager;
	protected readonly bus: EventBus<Events>;
	protected readonly disposable: DisposableManager;
	constructor(props: ControllerProps) {
		const { scene, canvas, shaders, bus } = props;
		this.scene = scene;
		this.canvas = canvas;
		this.shaders = shaders;
		this.bus = bus;
		this.disposable = new DisposableManager();
	}
	/** Build scene content. Runs before `registerScene`. */
	abstract onEnter(): Promise<void>;
	/** Runs once after the scene has been registered with the engine. */
	onRegistered(): void {}
	abstract onUpdate(delta: number): void;
	onExit = async (): Promise<void> => this.disposable.dispose();
}
