<script lang="ts">
	import type { Events } from '../events/bus';
	import { EventBus } from '../events/bus';
	import { EntryController } from './controllers/entry';
	import { EngineFactory, Scene } from '@babylonjs/core';
	import { ViewportManager } from './manager';
	import { ShaderManager } from './shaders/manager';
	type Props = {
		bus: EventBus<Events>;
	};
	let { bus }: Props = $props();
	let canvas = $state<HTMLCanvasElement>(null!);
	let manager = $state<ViewportManager | undefined>(undefined);

	$effect(() => {
		if (!canvas) return;
		let disposed = false;

		EngineFactory.CreateAsync(canvas, {
			adaptToDeviceRatio: true,
			antialias: true
		}).then((engine) => {
			if (disposed) {
				engine.dispose();
				return;
			}
			const scene = new Scene(engine);
			const shaders = new ShaderManager();
			const controller = new EntryController({ canvas, scene });
			manager = new ViewportManager({ canvas, engine, bus, scene, controller, shaders });
			manager.run();
		});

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
