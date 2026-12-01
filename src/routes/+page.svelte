<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { directSound } from '$lib/audio/director';
	import { sound } from '$lib/audio/engine';
	import Blackout from '$lib/components/blackout/Blackout.svelte';
	import Collection from '$lib/components/hunt/Collection.svelte';
	import { hunt } from '$lib/components/hunt/hunt';
	import HuntPanel from '$lib/components/hunt/HuntPanel.svelte';
	import Boot from '$lib/components/boot/Boot.svelte';
	import Interactive from '$lib/components/interactive/Interactive.svelte';
	import IdentityScan from '$lib/components/identity/IdentityScan.svelte';
	import { scanRequest, verifyIdentity } from '$lib/components/identity/verify';
	import Terminal from '$lib/components/terminal/Terminal.svelte';
	import Comms from '$lib/components/story/Comms.svelte';
	import { story } from '$lib/components/story/story';
	import Hud from '$lib/components/watcher/Hud.svelte';
	import WatcherOverlay from '$lib/components/watcher/WatcherOverlay.svelte';
	import { watcher } from '$lib/components/watcher/store';
	import Chooser from '$lib/components/chooser/Chooser.svelte';
	import { RESUME } from '$lib/world/resume';
	import { experience } from '$lib/experience';
	import { startClock } from '$lib/experience/clock';
	import { SCENES } from '$lib/experience/scenes';
	const appName = 'kernel://nexus/tk v9.77.105';
	const { messages } = experience;
	const { events, commands } = messages;
	const openResume = () => goto(resolve('/resume'));

	/** False until the visitor picks the terminal version on this load. */
	const inside = $derived($experience.app !== 'chooser');
	const inWorld = $derived($experience.app === 'world');
	/** What is on screen is the scene's to say. */
	const scene = $derived($experience.scene ? SCENES[$experience.scene] : undefined);
	/** The arrival cinematic plays when asked for with `intro`. */
	const arriving = $derived($experience.scene === 'cinematic');

	// Sound belongs to the terminal version only: silent on the chooser, gone on leaving.
	$effect(() => {
		if (!inside) return;
		const off = directSound(sound, watcher, events);
		return () => {
			off();
			sound.stop();
		};
	});
	const soundSettings = sound.settings;
	const hackIn = () => {
		// this click is what lets the browser play sound
		sound.start();
		experience.choose();
	};

	// one clock for the whole game, only while the game is on the page
	$effect(() => {
		if (inside) return startClock(experience.tick);
	});

	// Logging in is an identity check: the scan assigns the alias used from here on.
	$effect(() => {
		if ($experience.app === 'scan') verifyIdentity().then(experience.grant);
	});

	/** Where the visitor has landed; elsewhere while on the way. */
	let location = $state('hub');
	$effect(() => {
		const offTravel = events.on('world.travelling', () => (location = ''));
		const offArrived = events.on('world.arrived', ({ to }) => (location = to));
		return () => {
			offTravel();
			offArrived();
		};
	});
	const run = (command: string) => commands.dispatch('shell.run', { command });
	const leaveScene = () => commands.dispatch('scene.leave', {});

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
{:else if $experience.app === 'boot'}
	<Boot {appName} ondone={experience.booted} />
{:else if mounted}
	<!-- the world loads behind the identity scan, ready for the arrival -->
	<Interactive terminalHidden={arriving}>
		{#snippet viewport()}
			<Viewport
				{messages}
				intro={arriving}
				onintroend={() => commands.dispatch('scene.endCinematic', {})}
				station={$story.station}
				speaker={$story.message?.who}
				search={$hunt.realm ? { realm: $hunt.realm, step: $hunt.step } : undefined}
			/>
			{#if scene}
				{#if scene.watched}
					<WatcherOverlay {events} />
				{/if}
				<!-- after the overlay, so it stays readable while you are being watched -->
				{#if scene.hud}
					<Hud {events} alias={$experience.alias!} />
				{/if}
				{#if scene.panel === 'blackout'}
					<Blackout onleave={leaveScene} />
				{:else if scene.panel === 'search'}
					<HuntPanel onrun={run} />
				{:else if scene.panel === 'comms'}
					<Comms onrun={run} />
				{/if}
				{#if scene.collection && $story.finished}
					<Collection {location} onrun={run} />
				{/if}
			{/if}
			{#if $experience.app === 'scan'}
				<div class="absolute inset-0 bg-black"></div>
			{/if}
		{/snippet}
		{#snippet terminal()}
			{#if inWorld}
				<Terminal
					{appName}
					{messages}
					username={$experience.alias!}
					onidentity={experience.grant}
					onresume={openResume}
				/>
			{/if}
		{/snippet}
	</Interactive>
{:else if $experience.app === 'scan'}
	<div class="h-screen bg-black"></div>
{:else}
	<div>loading...</div>
{/if}

<!-- a way out to the plain version, and the sound switch, from anywhere in this one -->
{#if $experience.app === 'boot' || (inWorld && !arriving)}
	<div class="corner-controls" class:busy={scene?.crowded}>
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
