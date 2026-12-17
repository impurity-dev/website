import type { SceneContext } from '@babylonjs/lite';
import type { Settings } from '#lib/core/settings';
import type { EventBus } from '#lib/core/messaging/bus';
import type { Events } from '#lib/app/messages';
import type { ShaderManager } from '#lib/engine/shaders/manager';
import { DisposableManager } from '#lib/engine/shared/disposable';

export type ControllerProps = {
	/** What the visitor asked of the page. */
	settings: Settings;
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
	protected readonly settings: Settings;
	protected readonly disposable: DisposableManager;
	constructor(props: ControllerProps) {
		const { scene, canvas, shaders, events, settings } = props;
		this.scene = scene;
		this.canvas = canvas;
		this.shaders = shaders;
		this.events = events;
		this.settings = settings;
		this.disposable = new DisposableManager();
	}
	/** Build scene content. Runs before `registerScene`. */
	abstract onEnter(): Promise<void>;
	/** Runs once after the scene has been registered with the engine. */
	onRegistered(): void {}
	abstract onUpdate(delta: number): void;
	onExit = async (): Promise<void> => this.disposable.dispose();
}
