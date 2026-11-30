<script lang="ts">
	import type { Events } from '../events/bus';
	import { EventBus } from '../events/bus';
	import { EntryController } from './controllers/entry';
	import { createEngine, createSceneContext, disposeEngine } from '@babylonjs/lite';
	import { ViewportManager } from './manager';
	import { ShaderManager } from './shaders/manager';
	import { logger } from '../core/logging';
	type Props = {
		bus: EventBus<Events>;
	};
	let { bus }: Props = $props();
	let canvas = $state<HTMLCanvasElement>(null!);
	let manager = $state<ViewportManager | undefined>(undefined);

	$effect(() => {
		if (!canvas) return;
		let disposed = false;

		createEngine(canvas, { msaaSamples: 4 })
			.then((engine) => {
				if (disposed) {
					disposeEngine(engine);
					return;
				}
				// The rendering manager owns the frame graph, so skip Lite's default render task.
				const scene = createSceneContext(engine, { defaultRenderTask: false });
				const shaders = new ShaderManager();
				const controller = new EntryController({ canvas, scene, shaders });
				manager = new ViewportManager({ engine, bus, scene, controller });
				return manager.run();
			})
			.catch((err) => logger.error('viewport failed to start', err));

		const resize = () => manager?.resize();
		window.addEventListener('resize', resize);

		return () => {
			disposed = true;
			window.removeEventListener('resize', resize);
			manager?.dispose();
		};
	});
</script>

<canvas class="block h-full w-full" bind:this={canvas}></canvas>
