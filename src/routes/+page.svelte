<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { directSound } from '$lib/audio/director';
	import { sound } from '$lib/audio/engine';
	import Blackout from '$lib/components/blackout/Blackout.svelte';
	import { blackout } from '$lib/components/blackout/game';
	import { collection } from '$lib/components/hunt/collection';
	import Collection from '$lib/components/hunt/Collection.svelte';
	import { directHunt } from '$lib/components/hunt/direct';
	import { hunt } from '$lib/components/hunt/hunt';
	import HuntPanel from '$lib/components/hunt/HuntPanel.svelte';
	import Boot from '$lib/components/boot/Boot.svelte';
	import { EventBus, type Events } from '$lib/components/events/bus';
	import Interactive from '$lib/components/interactive/Interactive.svelte';
	import IdentityScan from '$lib/components/identity/IdentityScan.svelte';
	import { scanRequest, verifyIdentity } from '$lib/components/identity/verify';
	import Terminal from '$lib/components/terminal/Terminal.svelte';
	import Comms from '$lib/components/story/Comms.svelte';
	import { directStory } from '$lib/components/story/direct';
	import { story } from '$lib/components/story/story';
	import Hud from '$lib/components/watcher/Hud.svelte';
	import WatcherOverlay from '$lib/components/watcher/WatcherOverlay.svelte';
	import { watcher } from '$lib/components/watcher/store';
	import Chooser from '$lib/components/chooser/Chooser.svelte';
	import { RESUME } from '$lib/world/resume';
	import { enterTerminal, grantAccess } from './actions';
	import { STATE_KEY, appState, entered } from './state';
	const appName = 'kernel://nexus/tk v9.77.105';
	const bus = new EventBus<Events>();
	// let go on leaving for the résumé page, so a return does not stack another
	$effect(() =>
		appState.subscribe((value) => sessionStorage.setItem(STATE_KEY, JSON.stringify(value)))
	);
	const openResume = () => goto(resolve('/resume'));

	// Sound belongs to the terminal version only: silent on the chooser, gone on leaving.
	$effect(() => {
		if (!inside) return;
		const off = directSound(sound, watcher, bus);
		return () => {
			off();
			sound.stop();
		};
	});
	const soundSettings = sound.settings;
	const hackIn = () => {
		// this click is what lets the browser play sound
		sound.start();
		if (enterTerminal()) {
			story.reset();
			hunt.abandon();
			blackout.close();
			collection.reset();
			watcher.restore();
		}
	};

	/** False until the visitor picks the terminal version on this load. */
	const inside = $derived($entered && $appState.status !== 'CHOOSE');

	// Logging in is an identity check: the scan assigns the alias used from here on.
	$effect(() => {
		if (inside && $appState.status === 'SCAN') verifyIdentity().then(grantAccess);
	});

	/** The arrival cinematic plays when asked for with `intro`. */
	let replay = $state(false);
	const arriving = $derived($appState.status === 'READY' && replay);
	$effect(() => {
		if (arriving) watcher.dismiss();
	});
	const endIntro = () => (replay = false);

	// The opening: seen, saved, briefed, led in. It waits for the world, or its failure.
	let worldReady = $state(false);
	$effect(() => {
		if (inside) return directStory(story, watcher, bus);
	});
	$effect(() => {
		if (inside) return directHunt(hunt, watcher, bus);
	});
	/** Where the visitor has landed; elsewhere while on the way. */
	let location = $state('hub');
	$effect(() => {
		const offTravel = bus.on('travel', () => (location = ''));
		const offArrived = bus.on('arrived', ({ to }) => (location = to));
		return () => {
			offTravel();
			offArrived();
		};
	});
	const run = (command: string) => bus.emit('say', { command });
	$effect(() => {
		if (inside && worldReady && $appState.status === 'READY') story.begin();
	});

	let mounted = $state(false);
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let Viewport = $state<any>(null);
	$effect(() => {
		// the 3D code is only fetched once someone has asked for it
		if (!inside) return;
		(async () => {
			const mod = await import('$lib/components/viewport/Viewport.svelte');
			Viewport = mod.default;
			mounted = true;
		})();
	});
</script>

<svelte:head><title>{RESUME.profile.name} · {RESUME.profile.headline}</title></svelte:head>

{#if !inside}
	<Chooser profile={RESUME.profile} onhack={hackIn} />
{:else if $appState.status === 'BOOT'}
	<Boot {appName} />
{:else if mounted}
	<!-- the world loads behind the identity scan, ready for the arrival -->
	<Interactive terminalHidden={arriving}>
		{#snippet viewport()}
			<Viewport
				{bus}
				intro={arriving}
				onintroend={endIntro}
				onready={() => (worldReady = true)}
				station={$story.station}
				speaker={$story.message?.who}
				search={$hunt.realm ? { realm: $hunt.realm, step: $hunt.step } : undefined}
			/>
			{#if $appState.status === 'READY' && !arriving}
				{@const fighting = $blackout.phase !== 'closed'}
				<WatcherOverlay paused={!!$story.beat || !!$hunt.realm || fighting} />
				{#if fighting}
					<Blackout />
				{:else}
					<!-- after the overlay, so it stays readable while you are being watched -->
					<Hud alias={$appState.username!} />
					{#if $hunt.realm}
						<HuntPanel onrun={run} />
					{:else}
						<Comms onrun={run} />
						{#if $story.finished}
							<Collection {location} onrun={run} />
						{/if}
					{/if}
				{/if}
			{/if}
			{#if $appState.status === 'SCAN'}
				<div class="absolute inset-0 bg-black"></div>
			{/if}
		{/snippet}
		{#snippet terminal()}
			{#if $appState.status === 'READY'}
				<Terminal
					{appName}
					{bus}
					username={$appState.username!}
					onidentity={grantAccess}
					onintro={() => (replay = true)}
					onresume={openResume}
				/>
			{/if}
		{/snippet}
	</Interactive>
{:else if $appState.status === 'SCAN'}
	<div class="h-screen bg-black"></div>
{:else}
	<div>loading...</div>
{/if}

<!-- a way out to the plain version, and the sound switch, from anywhere in this one -->
{#if inside && ($appState.status === 'BOOT' || ($appState.status === 'READY' && !arriving))}
	<div class="corner-controls" class:busy={$blackout.phase !== 'closed' || !!$hunt.realm}>
		<a href={resolve('/resume')}>View plain résumé ↗</a>
		<button
			type="button"
			aria-pressed={!$soundSettings.muted}
			onclick={() => {
				sound.start();
				sound.configure({ muted: !$soundSettings.muted });
			}}
		>
			sound: {$soundSettings.muted ? 'off' : 'on'}
		</button>
	</div>
{/if}

<!-- shared by login and every later "verify identity" -->
{#if inside && $scanRequest}
	<IdentityScan request={$scanRequest} />
{/if}

<style>
	.corner-controls {
		position: fixed;
		top: 0.75rem;
		left: 0.75rem;
		z-index: 30;
		display: flex;
		gap: 0.4rem;
		font-family: var(--font-mono);
		font-size: 0.7rem;
		letter-spacing: 0.08em;
	}
	.corner-controls > * {
		padding: 0.4rem 0.75rem;
		border: 1px solid rgb(255 255 255 / 0.22);
		background: rgb(6 4 10 / 0.78);
		color: #e9e2e6;
		font: inherit;
		cursor: pointer;
	}
	.corner-controls > *:hover,
	.corner-controls > *:focus-visible {
		border-color: #fff;
		color: #fff;
	}
	/* the HUD needs the whole top edge of a narrow screen */
	@media (max-width: 640px) {
		.corner-controls {
			top: auto;
			bottom: 5.25rem;
		}
		.corner-controls.busy {
			display: none;
		}
	}
</style>
