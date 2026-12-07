<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { directSound } from '$lib/app/sound';
	import { sound } from '$lib/kit/audio';
	import { Blackout } from '$lib/visit/blackout/ui';
	import { Collection } from '$lib/kit/rewards/ui';
	import { Breach, Dive } from '$lib/visit/breakin/ui';
	import Interactive from '$lib/app/screens/Interactive.svelte';
	import { IdentityScan } from '$lib/kit/identity/ui';
	import { scanRequest, verifyIdentity } from '$lib/kit/identity';
	import { CityMap } from '$lib/sims/topology/ui';
	import { live } from '$lib/sims/system';
	import { mapView } from '$lib/sims/topology';
	import Terminal from '$lib/app/Terminal.svelte';
	import { Meter } from '$lib/visit/city/ambush/ui';
	import { avatar, landmark, scenery } from '$lib/visit/city/realm';
	import { streetCubes } from '$lib/visit/street';
	import { Comms } from '$lib/visit/story/ui';
	import { Pocket, Vote } from '$lib/visit/arcade/ui';
	import { story } from '$lib/visit/story';
	import { Hud } from '$lib/kit/watcher/ui';
	import { WatcherOverlay } from '$lib/kit/watcher/ui';
	import { watcher } from '$lib/kit/watcher';
	import Chooser from '$lib/app/screens/Chooser.svelte';
	import { RESUME } from '$lib/content/resume';
	import { experience } from '$lib/app';
	import { startClock } from '$lib/app/clock';
	import { SCENES } from '$lib/app/scenes';
	import { ADMIN } from '$lib/core/admin';
	import { blackout } from '$lib/visit/blackout';
	import type { Stage } from '$lib/visit/breakin';
	import type { Destination } from '$lib/app/admin/destinations';
	import { tick } from 'svelte';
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
	// each on its own, so an effect reading one is not run again by the rest of the snapshot
	const app = $derived($experience.app);
	const visit = $derived($experience.visit);

	// Sound belongs to the terminal version only: silent on the chooser, gone on leaving.
	$effect(() => {
		if (!inside) return;
		const off = directSound(sound, watcher, events, experience.atmosphere.state);
		return () => {
			off();
			sound.stop();
		};
	});
	const soundSettings = sound.settings;
	const hackIn = () => {
		// this click is what lets the browser play sound; it starts on the break-in's groove
		sound.start();
		// the heaviest of the city, and the street's cubes, start building at once, off the page
		void scenery();
		void streetCubes();
		experience.choose();
	};

	// one clock for the whole game, only while the game is on the page
	$effect(() => {
		if (inside) return startClock(experience.tick);
	});

	// Logging in is an identity check: the scan assigns the alias used from here on.
	// then through the monitor's glass: the dive covers the screen, and the world is let in behind it
	let diving = $state<{ alias: string; from: DOMRect | undefined } | undefined>();
	$effect(() => {
		void visit;
		if (app !== 'scan') return;
		verifyIdentity().then((alias) => {
			const from = document.querySelector('.breach .screen')?.getBoundingClientRect();
			// through the glass: the director moves the visit's mood on, and the sound follows
			commands.dispatch('scene.dive', {});
			diving = { alias, from };
		});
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
	const mapShown = mapView.shown;
	const run = (command: string) => commands.dispatch('shell.run', { command });
	const leaveScene = () => commands.dispatch('scene.leave', {});

	// the admin map: its code is only fetched where it is offered
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let admin = $state<{ Map: any; here: any } | undefined>();
	let mapping = $state(false);
	/** The break-in's stage, for the map. */
	let stage = $state<Stage>('cold');
	/** To be typed once a jump has landed. */
	let landing = $state<string | undefined>();
	const openAdmin = async () => {
		const [map, places] = await Promise.all([
			import('$lib/app/admin/AdminMap.svelte'),
			import('$lib/app/admin/destinations')
		]);
		admin = { Map: map.default, here: places.here };
		mapping = true;
	};
	const jump = (destination: Destination) => {
		mapping = false;
		sound.start();
		diving = undefined;
		landing = destination.run;
		commands.dispatch('scene.jump', { to: destination.to });
	};
	$effect(() => {
		if (!landing || $experience.scene !== 'explore') return;
		const command = landing;
		landing = undefined;
		// once the new terminal is listening
		void tick().then(() => run(command));
	});
	const current = () =>
		admin?.here({
			app: $experience.app,
			scene: $experience.scene,
			stage,
			beat: $story.beat,
			cwd: $story.cwd,
			realm: location,
			node: avatar.node,
			fight: blackout.snapshot()
		});

	let mounted = $state(false);
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let Viewport = $state<any>(null);
	$effect(() => {
		// the 3D code is only fetched once someone has asked for it
		if (!inside) return;
		(async () => {
			const mod = await import('$lib/app/world/Viewport.svelte');
			Viewport = mod.default;
		})();
	});
	// and the world is only built once the break-in is over: building it is heavy, and the
	// break-in is typed into; the identity scan only plays, and covers it
	// so it is built behind the identity scan's photo, the one moment nothing on screen moves
	let captured = $state(false);
	let worldReady = $state(false);
	$effect(() => {
		const off = [
			events.on('identity.captured', () => (captured = true)),
			events.on('world.ready', () => (worldReady = true))
		];
		return () => off.forEach((release) => release());
	});
	$effect(() => {
		if (Viewport && (captured || $experience.app === 'world')) mounted = true;
	});
</script>

<svelte:head><title>{RESUME.profile.name} · {RESUME.profile.headline}</title></svelte:head>

{#if !inside}
	<Chooser profile={RESUME.profile} onhack={hackIn} />
{:else if mounted}
	<!-- the world loads behind the boot and the identity scan, ready for the arrival -->
	<Interactive terminalHidden={arriving}>
		{#snippet viewport()}
			<Viewport
				{messages}
				atmosphere={experience.atmosphere.state}
				intro={arriving}
				onintroend={() => commands.dispatch('scene.endCinematic', {})}
				speaker={$story.message?.who}
				{visit}
			/>
			{#if scene}
				{#if scene.watched}
					<WatcherOverlay {events} />
				{/if}
				<!-- after the overlay, so it stays readable while you are being watched -->
				{#if scene.hud}
					<Hud {events} alias={$experience.alias!} />
				{/if}
				{#if $experience.scene === 'explore' && location === 'hub'}
					<Meter
						ambush={experience.ambush}
						bound={() => (avatar.bound ? landmark(avatar.bound).names[0] : undefined)}
						onrun={run}
					/>
				{/if}
				{#if scene.panel === 'blackout'}
					<Blackout onleave={leaveScene} {commands} />
				{:else if scene.panel === 'comms'}
					<Comms onrun={run} {commands} />
				{/if}
				{#if $story.arcade}
					<Pocket {...$story.arcade} />
					{#if $story.arcade.vote}
						<Vote vote={$story.arcade.vote} onrun={run} />
					{/if}
				{/if}
				{#if scene.collection && $story.finished}
					<Collection {location} onrun={run} />
				{/if}
			{/if}
			{#if $mapShown}
				<CityMap
					place={location}
					onclose={() => commands.dispatch('map.close', {})}
					onrun={run}
					health={() => live.health()}
				/>
			{/if}
			{#if $experience.app === 'scan'}
				<div class="absolute inset-0 bg-black"></div>
			{/if}
		{/snippet}
		{#snippet terminal()}
			{#if inWorld}
				{#key visit}
					<Terminal
						{appName}
						{messages}
						username={$experience.alias!}
						onidentity={experience.grant}
						onresume={openResume}
					/>
				{/key}
			{/if}
		{/snippet}
	</Interactive>
{:else if $experience.app === 'scan' || $experience.app === 'boot'}
	<div class="h-screen bg-black"></div>
{:else}
	<div>loading...</div>
{/if}

<!-- one boot screen, over whatever is loading beneath it (mounting it twice would restart it) -->
{#if $experience.app === 'boot' || $experience.app === 'scan'}
	{#key visit}
		<div class="boot-cover">
			<Breach
				at={$experience.breakin}
				onstage={(now) => (stage = now)}
				{appName}
				ondone={experience.booted}
				capturing={$experience.app === 'scan'}
				onkey={() => events.emit('intrusion.struck', { sound: 'key' })}
				onprint={() => events.emit('intrusion.struck', { sound: 'print' })}
			>
				{#if $experience.app === 'scan' && $scanRequest}
					<IdentityScan
						request={$scanRequest}
						framed
						onsound={(name) => events.emit('identity.sounded', { sound: name })}
						oncaptured={() => events.emit('identity.captured', {})}
						hold={!worldReady}
					/>
				{/if}
			</Breach>
		</div>
	{/key}
{/if}
{#if diving}
	<Dive
		from={diving.from}
		oncovered={() => diving && experience.grant(diving.alias)}
		onlight={() => commands.dispatch('world.materialise', {})}
		ondone={() => (diving = undefined)}
	/>
{/if}

<!-- a way out to the plain version, and the sound switch, from anywhere in this one -->
{#if $experience.app === 'boot' || (inWorld && !arriving) || (ADMIN && inside)}
	<div
		class="corner-controls"
		class:busy={scene?.crowded || !!$watcher.encounter}
		class:admin={ADMIN}
	>
		{#if ADMIN}
			<button type="button" aria-haspopup="dialog" onclick={openAdmin}>☰ map</button>
		{/if}
		{#if $experience.app === 'boot' || (inWorld && !arriving)}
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
		{/if}
	</div>
{/if}
{#if mapping && admin}
	<admin.Map current={current()} onjump={jump} onclose={() => (mapping = false)} />
{/if}

<!-- shared by login and every later "verify identity" -->
{#if inside && $scanRequest && $experience.app !== 'scan'}
	<IdentityScan
		request={$scanRequest}
		onsound={(name) => events.emit('identity.sounded', { sound: name })}
	/>
{/if}

<style>
	/* the boot sits over the world while it builds underneath */
	.boot-cover {
		position: fixed;
		inset: 0;
		z-index: 29;
		overflow: auto;
		background: #000;
	}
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
		/* just above the terminal, however much of its log is showing */
		.corner-controls {
			top: auto;
			bottom: calc(var(--dock-height, 4.5rem) + 0.5rem);
			transition: bottom 0.25s ease;
		}
		.corner-controls.busy {
			display: none;
		}
		/* the map stays within reach even then */
		.corner-controls.busy.admin {
			display: flex;
		}
	}
</style>
