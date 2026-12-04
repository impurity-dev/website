<script lang="ts">
	import { untrack } from 'svelte';
	import type { Messaging } from '../messages';
	import { EntryController, type Visor as Sees } from './entry';
	import Visor from './Visor.svelte';
	import type { PlacedMarker, PlacedSign } from '$lib/engine/scene/realm';
	import { StreetSigns } from '$lib/features/opening/ui';
	import { Record } from '$lib/features/places/ui';
	import { WorldLabels } from '$lib/features/places/ui';
	import { createEngine, createSceneContext, disposeEngine } from '@babylonjs/lite';
	import { ViewportManager } from './manager';
	import { createLifecycle, type Lifecycle } from './lifecycle';
	import { ShaderManager } from '$lib/engine/shaders/manager';
	import { logger } from '$lib/core/logging';
	import { getLocation, locationPath, toHex } from '$lib/content/locations';
	import { VoxelWipe } from '$lib/engine/scene/wipe';
	import { watcher } from '$lib/features/watcher';
	import type { Atmosphere } from '../atmosphere';
	type Props = {
		messages: Messaging;
		/** Play the arrival cinematic. */
		intro?: boolean;
		onintroend?: () => void;
		/** Where on the approach the visitor stands; none = wherever the realm puts them. */
		station?: number | import('$lib/features/opening').Spot;
		/** Where the visitor stands inside the arcade, while they are in it. */
		inside?: string;
		/** What the opening has the head turned to. */
		look?: import('$lib/features/opening').LookId;
		/** Who on the crew channel is talking. */
		speaker?: string;
		/** The mood of the visit as the world is built; it hears every change after. */
		atmosphere?: Atmosphere;
	};
	let {
		messages,
		atmosphere = 'angry',
		intro = false,
		onintroend,
		station,
		inside,
		look,
		speaker
	}: Props = $props();
	const { events, commands } = $derived(messages);
	let canvas = $state<HTMLCanvasElement>(null!);
	let manager = $state<ViewportManager | undefined>(undefined);

	/** Longest the arrival waits for the world before giving up on it. */
	const LOAD_PATIENCE = 20_000;
	let controller: EntryController | undefined;
	let status = $state<Lifecycle>('loading');
	/** The veil and caption of the arrival in progress. */
	let staging = $state<{ veil: number; caption: string } | undefined>(undefined);

	$effect(() => {
		// up, or given up: either way nothing more is coming
		if (status === 'ready' || status === 'failed') untrack(() => events.emit('world.ready', {}));
	});
	$effect(() => {
		const who = speaker;
		if (status === 'ready') untrack(() => controller?.speak(who));
	});
	$effect(() => {
		const at = look;
		if (status === 'ready') untrack(() => controller?.direct(at));
	});
	$effect(() => {
		const spot = inside;
		if (status === 'ready' && spot) untrack(() => controller?.within(spot));
	});
	$effect(() => {
		const stand = station;
		if (status === 'ready') untrack(() => controller?.setStation(stand));
	});

	$effect(() => {
		if (!intro) return;
		if (status === 'failed') {
			onintroend?.();
			return;
		}
		if (status === 'loading') {
			// never leave the terminal locked out behind a world that will not load
			const patience = setTimeout(() => onintroend?.(), LOAD_PATIENCE);
			return () => clearTimeout(patience);
		}
		untrack(() =>
			controller?.playIntro({
				reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
				onEnd: () => onintroend?.()
			})
		);
	});

	// any key or tap skips; nothing underneath should see it
	const skip = (event: Event) => {
		// a trip through a door: a tap on the world, or Escape, takes you straight to the other side
		if (
			!intro &&
			routing &&
			(event instanceof PointerEvent || (event instanceof KeyboardEvent && event.key === 'Escape'))
		) {
			controller?.skipJump();
			return;
		}
		if (!intro || (event instanceof KeyboardEvent && event.repeat)) return;
		event.preventDefault();
		event.stopPropagation();
		if (status === 'ready') controller?.skipIntro();
		else onintroend?.();
	};

	/** Labels on the things in view, and the file open for reading. */
	let markers = $state<PlacedMarker[]>([]);
	/** The signs hung in the world, where they are on screen. */
	let signs = $state<PlacedSign[]>([]);
	let sees = $state<Sees>({ heading: 0, lock: undefined });
	let reading = $state<string | undefined>(undefined);
	/** The colour of the place being looked at. */
	let tone = $state('#ff2a3c');
	$effect(() => {
		const offView = events.on('shell.viewed', ({ file }) => (reading = file));
		const offLanded = events.on(
			'world.arrived',
			({ to }) => (tone = toHex(getLocation(to)?.accent ?? [1, 0.1, 0.1]))
		);
		const offTravel = events.on('world.travelling', () => (reading = undefined));
		return () => {
			offView();
			offTravel();
			offLanded();
		};
	});

	let wipeCanvas = $state<HTMLCanvasElement>(null!);
	let wipe: VoxelWipe | undefined;

	/** Destination of the jump in progress, for the routing readout. */
	let routing = $state<{ path: string; title: string; color: string } | undefined>(undefined);
	/** Title card shown briefly after landing in a realm. */
	let card = $state<{ title: string; tagline: string; color: string; key: number } | undefined>(
		undefined
	);
	let cardTimer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		const offTravel = events.on('world.travelling', ({ to }) => {
			const location = getLocation(to);
			card = undefined;
			routing = {
				path: locationPath(to),
				title: location?.title ?? to,
				color: toHex(location?.accent ?? [1, 0.1, 0.1])
			};
		});
		const offArrived = events.on('world.arrived', ({ to }) => {
			routing = undefined;
			const location = getLocation(to);
			if (!location) return;
			card = {
				title: location.title,
				tagline: location.tagline,
				color: toHex(location.accent),
				key: Date.now()
			};
			clearTimeout(cardTimer);
			cardTimer = setTimeout(() => (card = undefined), 3200);
		});
		return () => {
			offTravel();
			offArrived();
			clearTimeout(cardTimer);
		};
	});

	$effect(() => {
		if (!canvas) return;
		const life = createLifecycle();
		life.start();
		life.onChange(({ to }) => (status = to));

		createEngine(canvas, { msaaSamples: 4 })
			.then((engine) => {
				if (life.is('disposed')) {
					disposeEngine(engine);
					return;
				}
				// The rendering manager owns the frame graph, so skip Lite's default render task.
				const scene = createSceneContext(engine, { defaultRenderTask: false });
				const shaders = new ShaderManager();
				wipe = new VoxelWipe(wipeCanvas);
				controller = new EntryController({
					canvas,
					scene,
					shaders,
					events: messages.events,
					onCover: (cover, color) => wipe?.draw(cover, color),
					onIntro: (overlay) => (staging = overlay),
					onMarkers: (placed) => (markers = placed),
					onSigns: (placed) => (signs = placed),
					onVisor: (visor) => (sees = visor),
					watch: watcher.snapshot
				});
				manager = new ViewportManager({ engine, messages, scene, controller, atmosphere });
				return manager.run().then(() => {
					life.send({ type: 'loaded' });
				});
			})
			.catch((err) => {
				life.send({ type: 'failed' });
				logger.error('viewport failed to start', err);
			});

		const resize = () => manager?.resize();
		window.addEventListener('resize', resize);

		return () => {
			life.send({ type: 'dispose' });
			window.removeEventListener('resize', resize);
			manager?.dispose();
		};
	});
</script>

<svelte:window onkeydowncapture={skip} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<!-- clip, not hidden: focusing a label near the edge must never scroll the world -->
<div class="relative h-full w-full overflow-clip" onpointerdown={skip}>
	<canvas class="block h-full w-full" bind:this={canvas}></canvas>

	{#if !intro}
		<StreetSigns {signs} />
		<Visor {sees} />
		<!-- on top of the world, under the wipe between places -->
		<WorldLabels
			{markers}
			{tone}
			onrun={(command) => commands.dispatch('shell.run', { command })}
		/>
		{#if reading}
			<Record path={reading} {tone} onclose={() => (reading = undefined)} />
		{/if}
	{/if}

	<!-- the wall of voxels that floods the screen between realms -->
	<canvas class="wipe" bind:this={wipeCanvas}></canvas>

	<!-- the arrival fades through black -->
	{#if intro || staging}
		<div class="veil" style:opacity={staging?.veil ?? 1}></div>
	{/if}

	<!-- cinematic letterbox while jumping, and for the arrival -->
	<div class="letterbox top" class:active={!!routing || intro}></div>
	<div class="letterbox bottom" class:active={!!routing || intro}></div>
	{#if intro}
		{#if staging?.caption}
			{#key staging.caption}
				<div class="caption" role="status">{staging.caption}</div>
			{/key}
		{/if}
		<div class="skip">press any key to skip</div>
	{/if}
	{#if routing && !$watcher.encounter}
		<div class="routing" style:--accent={routing.color}>
			<span class="label">ROUTING</span>
			<span class="path">{routing.path}</span>
			<span class="title">{routing.title}</span>
		</div>
	{/if}
	{#key card?.key}
		{#if card}
			<div class="card" style:--accent={card.color}>
				<span class="card-title">{card.title}</span>
				<span class="card-tagline">{card.tagline}</span>
			</div>
		{/if}
	{/key}
</div>

<style>
	.letterbox {
		position: absolute;
		left: 0;
		right: 0;
		height: 12%;
		background: #000;
		pointer-events: none;
		transition: transform 0.25s cubic-bezier(0.65, 0, 0.35, 1);
	}
	.letterbox.top {
		top: 0;
		transform: translateY(-100%);
	}
	.letterbox.bottom {
		bottom: 0;
		transform: translateY(100%);
	}
	.letterbox.active {
		transform: translateY(0);
	}

	.veil {
		position: absolute;
		inset: 0;
		background: #000;
		pointer-events: none;
	}
	.caption {
		position: absolute;
		left: 0;
		right: 0;
		bottom: calc(12% + 1.5rem);
		text-align: center;
		font-family: var(--font-mono);
		font-size: clamp(0.9rem, 2.2vw, 1.3rem);
		letter-spacing: 0.35em;
		color: #f0d4d7;
		text-shadow:
			0 0 12px #ff1020,
			0 0 3px #000;
		pointer-events: none;
		animation: caption 0.5s ease-out;
	}
	@keyframes caption {
		from {
			opacity: 0;
			filter: blur(5px);
		}
	}
	.skip {
		position: absolute;
		right: 1.5rem;
		bottom: 5%;
		font-family: var(--font-mono);
		font-size: 0.7rem;
		letter-spacing: 0.25em;
		color: #8a7b7e;
		pointer-events: none;
	}

	.wipe {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.card {
		position: absolute;
		top: 14%;
		left: 0;
		right: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
		font-family: var(--font-mono);
		pointer-events: none;
		animation: card 3.2s ease-out forwards;
	}
	.card-title {
		font-size: clamp(1.4rem, 4vw, 2.6rem);
		letter-spacing: 0.5em;
		color: var(--accent);
		text-shadow: 0 0 18px var(--accent);
	}
	.card-tagline {
		font-size: 0.8rem;
		letter-spacing: 0.3em;
		color: #d8d2d6;
		opacity: 0.8;
	}
	@keyframes card {
		0% {
			opacity: 0;
			transform: translateY(6px);
			filter: blur(4px);
		}
		12% {
			opacity: 1;
			transform: none;
			filter: none;
		}
		75% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}

	.routing {
		position: absolute;
		left: 2rem;
		bottom: calc(12% + 1rem);
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		font-family: var(--font-mono);
		color: var(--accent);
		text-shadow: 0 0 10px var(--accent);
		pointer-events: none;
		animation: flicker 2.4s infinite steps(1);
	}
	.routing .label {
		font-size: 0.7rem;
		letter-spacing: 0.4em;
		opacity: 0.7;
	}
	.routing .path {
		font-size: 1.6rem;
		letter-spacing: 0.08em;
	}
	.routing .title {
		font-size: 0.8rem;
		letter-spacing: 0.25em;
		color: #e8c9cc;
	}

	@keyframes flicker {
		0%,
		100% {
			opacity: 1;
		}
		41% {
			opacity: 0.4;
		}
		42% {
			opacity: 1;
		}
		77% {
			opacity: 0.7;
			transform: translateX(2px);
		}
		78% {
			opacity: 1;
			transform: none;
		}
	}
</style>
