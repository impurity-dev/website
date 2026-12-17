<script lang="ts">
	import { goto, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { directSound } from '#lib/app/sound';
	import { sound } from '#lib/kit/audio';
	import { Blackout } from '#lib/visit/blackout/ui';
	import { Collection } from '#lib/kit/rewards/ui';
	import { Breach, Dive } from '#lib/visit/breakin/ui';
	import Interactive from '#lib/app/screens/Interactive.svelte';
	import { IdentityScan } from '#lib/kit/identity/ui';
	import { scanRequest, verifyIdentity } from '#lib/kit/identity';
	import { CityMap } from '#lib/sims/topology/ui';
	import { live } from '#lib/sims/system';
	import { mapView } from '#lib/sims/topology';
	import Terminal from '#lib/app/Terminal.svelte';
	import { Meter } from '#lib/visit/city/ambush/ui';
	import { avatar, landmark, scenery } from '#lib/visit/city/metropolis';
	import { streetCubes } from '#lib/visit/street';
	import { Comms } from '#lib/visit/story/ui';
	import { Pocket, Vote } from '#lib/visit/arcade/ui';
	import { story } from '#lib/visit/story';
	import { Hud } from '#lib/kit/watcher/ui';
	import { WatcherOverlay } from '#lib/kit/watcher/ui';
	import { watcher } from '#lib/kit/watcher';
	import { wrist } from '#lib/kit/wrist';
	import { WristScreen } from '#lib/kit/wrist/ui';
	import Chooser from '#lib/app/screens/Chooser.svelte';
	import Menu from '#lib/app/screens/Menu.svelte';
	import { RESUME } from '#lib/content/resume';
	import { experience } from '#lib/app';
	import { startClock } from '#lib/app/clock';
	import { hackAddress } from '#lib/app/hack-url';
	import { STAGES } from '#lib/app/stages';
	import { ADMIN } from '#lib/core/admin';
	import { E2E } from '#lib/core/e2e';
	import { blackout } from '#lib/visit/blackout';
	import type { Stage } from '#lib/visit/breakin';
	import type { Destination } from '#lib/app/admin/destinations';
	import type { Mount } from '#lib/app/admin/graph';
	import { tick } from 'svelte';
	const appName = 'kernel://nexus/tk v9.77.105';
	const { messages } = experience;
	const { events, commands } = messages;
	const openResume = () => goto(resolve('/resume'));

	/** False until the visitor picks the terminal version on this load. */
	const inside = $derived($experience.app !== 'chooser');
	const inWorld = $derived($experience.app === 'world');
	/** What is on screen is the stage's to say. */
	const spec = $derived($experience.stage ? STAGES[$experience.stage] : undefined);
	/** The arrival cinematic plays when asked for with `intro`. */
	const arriving = $derived($experience.stage === 'cinematic');
	// each on its own, so an effect reading one is not run again by the rest of the snapshot
	const app = $derived($experience.app);
	const visit = $derived($experience.visit);

	// a test build hands the experience to the browser tests; stripped from every other build
	$effect(() => {
		if (!E2E) return;
		window.__experience = experience;
		void import('#lib/app/admin/destinations').then(({ ALL }) => (window.__destinations = ALL));
	});

	// the address follows the machine: `/` on the chooser, `/hack?state=<state>` while hacking
	$effect(() => {
		const { path, search } = hackAddress(app, $experience.stage);
		if (window.location.pathname === path && window.location.search === search) return;
		try {
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			replaceState(resolve(path) + search, {});
		} catch {
			// the router is not up yet; the next change of state sets it
		}
	});

	// Sound belongs to the terminal version only: silent on the chooser, gone on leaving.
	$effect(() => {
		if (!inside) return;
		const off = directSound(
			sound,
			watcher,
			events,
			experience.atmosphere.state,
			experience.ear
		);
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
	// then through the monitor's glass: the dive covers the screen, and ends in the world's voxel tunnel
	let diving = $state<{ alias: string; from: DOMRect | undefined } | undefined>();
	$effect(() => {
		void visit;
		if (app !== 'scan') return;
		verifyIdentity().then((alias) => {
			const from = document.querySelector('.breach .screen')?.getBoundingClientRect();
			// through the glass: the director moves the visit's mood on, and the sound follows
			commands.dispatch('stage.dive', {});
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
	/** Where the world has the glass of the wrist deck. */
	let deckAt = $state<string | undefined>();
	/** Whether the deck the world draws is dark, powering on, or on. */
	let deckPower = $state<'off' | 'booting' | 'on'>('off');
	const setVolume = (volume: number) => {
		sound.start();
		sound.configure(volume ? { volume, muted: false } : { muted: true });
	};
	const run = (command: string) => commands.dispatch('shell.run', { command });
	const leaveStage = () => commands.dispatch('stage.leave', {});

	// the admin map: its code is only fetched where it is offered
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let admin = $state<{ Map: any; here: any } | undefined>();
	let mapping = $state(false);
	/** The 3D world's own machines, once it is built. */
	let worldMachines = $state.raw<Mount[]>([]);
	/** The break-in's stage, for the map. */
	let stage = $state<Stage>('cold');
	/** To be typed once a jump has landed. */
	let landing = $state<string | undefined>();
	const openAdmin = async () => {
		const [map, places] = await Promise.all([
			import('#lib/app/admin/AdminMap.svelte'),
			import('#lib/app/admin/destinations')
		]);
		admin = { Map: map.default, here: places.here };
		mapping = true;
	};
	const jump = (destination: Destination) => {
		mapping = false;
		sound.start();
		diving = undefined;
		landing = destination.run;
		commands.dispatch('stage.jump', { to: destination.to });
	};
	$effect(() => {
		if (!landing || $experience.stage !== 'explore') return;
		const command = landing;
		landing = undefined;
		// once the new terminal is listening
		void tick().then(() => run(command));
	});
	const current = () =>
		admin?.here({
			app: $experience.app,
			stage: $experience.stage,
			breakin: stage,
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
			const mod = await import('#lib/app/world/Viewport.svelte');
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
	<Chooser settings={experience.settings} profile={RESUME.profile} onhack={hackIn} />
{:else if mounted}
	<!-- the world loads behind the boot and the identity scan, ready for the arrival -->
	<Interactive terminalHidden={arriving}>
		{#snippet viewport()}
			<Viewport
				{messages}
				settings={experience.settings}
				atmosphere={experience.atmosphere.state}
				intro={arriving}
				onintroend={() => commands.dispatch('stage.endCinematic', {})}
				speaker={$story.message?.who}
				quick={$story.quick}
				onmachines={(machines: Mount[]) => (worldMachines = machines)}
				onwrist={(at: string | undefined, power: typeof deckPower) => {
					deckAt = at;
					deckPower = power;
				}}
				{visit}
			/>
			{#if spec}
				{#if spec.watched}
					<WatcherOverlay {events} />
				{/if}
				<!-- after the overlay, so it stays readable while you are being watched -->
				{#if spec.hud}
					<Hud settings={experience.settings} {events} alias={$experience.alias!} />
				{/if}
				{#if $experience.stage === 'explore' && location === 'hub'}
					<Meter
						ambush={experience.ambush}
						bound={() => (avatar.bound ? landmark(avatar.bound).names[0] : undefined)}
						onrun={run}
					/>
				{/if}
				{#if spec.panel === 'blackout'}
					<Blackout onleave={leaveStage} {commands} />
				{:else if spec.panel === 'comms'}
					<Comms
						settings={experience.settings}
						{commands}
						onsound={({ kind, pitch }) => events.emit('comms.sounded', { kind, pitch })}
					/>
				{/if}
				{#if $story.arcade}
					<Pocket {...$story.arcade} />
					{#if $story.arcade.vote}
						<Vote vote={$story.arcade.vote} />
					{/if}
				{/if}
				{#if spec.collection && $story.finished}
					<Collection {location} onrun={run} />
				{/if}
			{/if}
			{#if inWorld && !arriving && !$mapShown}
				<WristScreen
					deck={$wrist}
					at={deckAt}
					power={deckPower}
					volume={$soundSettings.volume}
					muted={$soundSettings.muted}
					resume={resolve('/resume')}
					onvolume={setVolume}
					onmap={ADMIN ? openAdmin : undefined}
					onlook={(page) => commands.dispatch('wrist.look', { page })}
					onaway={() => commands.dispatch('wrist.away', {})}
				/>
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
						settings={experience.settings}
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
				settings={experience.settings}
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
						onsound={(name, alias) =>
							events.emit('identity.sounded', { sound: name, alias })}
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
		settings={experience.settings}
		from={diving.from}
		onwarp={() => {
			if (!diving) return;
			experience.grant(diving.alias);
			commands.dispatch('world.warpIn', {});
		}}
		ondone={() => (diving = undefined)}
	/>
{/if}

<!-- the volume and the way out to the plain version, from anywhere in this one -->
{#if $experience.app === 'boot' || (inWorld && !arriving) || (ADMIN && inside)}
	<Menu
		volume={$soundSettings.volume}
		muted={$soundSettings.muted}
		resume={resolve('/resume')}
		busy={spec?.crowded || !!$watcher.encounter}
		onmap={ADMIN ? openAdmin : undefined}
		onvolume={setVolume}
	/>
{/if}
{#if mapping && admin}
	<admin.Map
		machines={[...experience.machines(), ...worldMachines]}
		current={current()}
		onjump={jump}
		onclose={() => (mapping = false)}
	/>
{/if}

<!-- shared by login and every later "verify identity" -->
{#if inside && $scanRequest && $experience.app !== 'scan'}
	<IdentityScan
		request={$scanRequest}
		onsound={(name, alias) => events.emit('identity.sounded', { sound: name, alias })}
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
</style>
