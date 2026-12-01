import type { SceneContext } from '@babylonjs/lite';
import type { EventBus } from '$lib/core/messaging/bus';
import type { Events } from '../messages';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { DisposableManager } from '$lib/engine/shared/disposable';

export type ControllerProps = {
	scene: SceneContext;
	canvas: HTMLCanvasElement;
	shaders: ShaderManager;
	events: EventBus<Events>;
};

export abstract class Controller {
	protected readonly scene: SceneContext;
	protected readonly canvas: HTMLCanvasElement;
	protected readonly shaders: ShaderManager;
	protected readonly events: EventBus<Events>;
	protected readonly disposable: DisposableManager;
	constructor(props: ControllerProps) {
		const { scene, canvas, shaders, events } = props;
		this.scene = scene;
		this.canvas = canvas;
		this.shaders = shaders;
		this.events = events;
		this.disposable = new DisposableManager();
	}
	/** Build scene content. Runs before `registerScene`. */
	abstract onEnter(): Promise<void>;
	/** Runs once after the scene has been registered with the engine. */
	onRegistered(): void {}
	abstract onUpdate(delta: number): void;
	onExit = async (): Promise<void> => this.disposable.dispose();
}
