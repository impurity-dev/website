<script lang="ts">
    import { getBrowser } from '#lib/core/runtime/browser-context';
    import { goto } from '$app/navigation';
    import { resolve } from '$app/paths';
    import { directSound } from '#lib/app/audio/sound';
    import { SOUND } from '#lib/kit/audio';
    import { Blackout } from '#lib/visit/blackout/ui';
    import { Inventory } from '#lib/kit/rewards/ui';
    import { Breach, Dive } from '#lib/visit/breakin/ui';
    import Interactive from '#lib/app/screens/Interactive.svelte';
    import { IdentityScan } from '#lib/kit/identity/ui';
    import { SCANS } from '#lib/kit/identity';
    import { CityMap } from '#lib/sims/topology/ui';
    import { LIVE } from '#lib/sims/system';
    import { MAP_VIEW } from '#lib/sims/topology';
    import Terminal from '#lib/app/screens/Terminal.svelte';
    import { Meter } from '#lib/visit/city/ambush/ui';
    import { AVATAR, landmark } from '#lib/visit/city/metropolis';
    import { Comms } from '#lib/visit/story/ui';
    import { Pocket, Vote } from '#lib/visit/arcade/ui';
    import { STORY } from '#lib/visit/story';
    import { inChase } from '#lib/content/beats';
    import { Hud } from '#lib/kit/watcher/ui';
    import { WatcherOverlay } from '#lib/kit/watcher/ui';
    import { WATCHER } from '#lib/kit/watcher';
    import { WRIST } from '#lib/player/wrist';
    import { WristScreen } from '#lib/player/wrist/ui';
    import Chooser from '#lib/app/screens/Chooser.svelte';
    import Menu from '#lib/app/screens/Menu.svelte';
    import { RESUME } from '#lib/content/resume';
    import { visitOf } from '#lib/app';
    import { getSettings } from '#lib/core/runtime/settings-context';
    import { setScope } from '#lib/core/lifecycle/scope-context';
    import { startClock } from '#lib/app/game/game-clock';
    import { hackAddress } from '#lib/app/game/hack-url';
    import { STAGES } from '#lib/app/stage/stages';
    import { ADMIN } from '#lib/core/runtime/admin';
    import { E2E } from '#lib/core/runtime/e2e';
    import { BLACKOUT } from '#lib/visit/blackout';
    import type { Stage } from '#lib/visit/breakin';
    import type { Destination } from '#lib/app/admin/destinations';
    import type { Mount } from '#lib/app/admin/graph';
    import { tick } from 'svelte';
    import { APP_MESSAGES } from '#lib/app/game/loading';
    /** The longest the chooser waits for its needs before showing anyway. */
    const CHOOSER_PATIENCE_MS = 600;
    const appName = 'kernel://nexus/tk v9.77.105';
    const { game, scope } = visitOf(getBrowser(), getSettings());
    setScope(scope);
    const browserService = getBrowser();
    const audio = scope.get(SOUND);
    const scans = scope.get(SCANS);
    const scanRequest = scans.request;
    const live = scope.get(LIVE);
    const mapView = scope.get(MAP_VIEW);
    // asked for only where it is used: making it builds the city's whole way-finding mesh, which the chooser must not wait on
    const avatar = () => scope.get(AVATAR);
    const story = scope.get(STORY);
    const watcher = scope.get(WATCHER);
    const wrist = scope.get(WRIST);
    const blackout = scope.get(BLACKOUT);
    /** What the loading states handed on: the GPU's answer for the chooser, the world's code for the scan. */
    const gpu = game.gpu;
    const worldLoads = game.assets;
    const { messages } = game;
    const { events, commands } = messages.as('page');
    // `?stack=street.` keeps the stack of every message named so, in the admin log (where admin is offered)
    if (ADMIN) messages.log.stacks = new URLSearchParams(browserService.location.search).get('stack') ?? '';
    const openResume = () => goto(resolve('/resume'));

    /** The chooser's loading state is over (the page font is in, or patience is out): its parts come on. */
    const chooserReady = $derived($game.app !== 'loading');
    /** False until the visitor picks the terminal version on this load (the chooser shows while it loads). */
    const inside = $derived($game.app !== 'chooser' && $game.app !== 'loading');
    /** The break-in's screen: through the wait for the world's loads and the scan. */
    const breaching = $derived($game.app === 'boot' || $game.app === 'loadingScan' || $game.app === 'scan');
    const inWorld = $derived($game.app === 'world');
    /** What is on screen is the stage's to say. */
    const spec = $derived($game.stage ? STAGES[$game.stage] : undefined);
    /** The arrival cinematic plays when asked for with `intro`. */
    const arriving = $derived($game.stage === 'cinematic');
    // each on its own, so an effect reading one is not run again by the rest of the snapshot
    const app = $derived($game.app);
    const visit = $derived($game.visit);

    // loading starts once the page is in a browser (a render on the server fetches nothing), and
    // the chooser shows its skeleton for a moment at most while its needs come in
    $effect(() => game.load());
    $effect(() => {
        if (app !== 'loading') return;
        const timer = setTimeout(game.patience, CHOOSER_PATIENCE_MS);
        return () => clearTimeout(timer);
    });

    // a test build hands the game to the browser tests; stripped from every other build
    $effect(() => {
        if (!E2E) return;
        browserService.expose('__game', game);
        void import('#lib/app/admin/destinations').then(({ ALL }) => browserService.expose('__destinations', ALL));
    });

    // the address follows the machine: `/` on the chooser, `/hack?state=<state>` while hacking
    $effect(() => {
        const { path, search, route } = hackAddress(app, $game.stage);
        const here = browserService.location;
        if (here.pathname === path && here.search === search) return;
        goto(resolve(route), { state: {}, shallow: true, replace: true }).catch(() => {
            // the router is not up yet; the next change of state sets it
        });
    });

    // Sound belongs to the terminal version only: silent on the chooser, gone on leaving.
    $effect(() => {
        if (!inside) return;
        const off = directSound(audio, watcher, events, game.atmosphere.state, game.audioDirector, browserService);
        return () => {
            off();
            audio.stop();
        };
    });
    const soundSettings = audio.settings;
    const hackIn = () => {
        // this click is what lets the browser play sound; it starts on the break-in's groove
        audio.start();
        game.choose();
    };

    // one clock for the whole game, only while the game is on the page
    $effect(() => {
        if (inside) return startClock(game.tick);
    });

    // Logging in is an identity check: the scan assigns the alias used from here on.
    // then through the monitor's glass: the dive covers the screen, and ends in the world's voxel tunnel
    let diving = $state<{ alias: string; from: DOMRect | undefined } | undefined>();
    $effect(() => {
        void visit;
        if (app !== 'scan') return;
        scans.verify().then((alias) => {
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
        audio.start();
        audio.configure(volume ? { volume, muted: false } : { muted: true });
    };
    const run = (command: string) => commands.dispatch('shell.run', { command });
    const leaveStage = () => commands.dispatch('stage.leave', {});

    // the admin map: its code is only fetched where it is offered
    let admin = $state.raw<
        | {
              Map: typeof import('#lib/app/admin/AdminMap.svelte').default;
              here: typeof import('#lib/app/admin/destinations').here;
          }
        | undefined
    >();
    let mapping = $state(false);
    let Messages = $state.raw<typeof import('#lib/app/admin/AdminMessages.svelte').default | undefined>();
    let reading = $state(false);
    const openMessages = async () => {
        Messages = (await import('#lib/app/admin/AdminMessages.svelte')).default;
        reading = true;
    };
    /** The 3D world's own machines, once it is built. */
    let worldMachines = $state.raw<Mount[]>([]);
    /** The break-in's stage, for the map. */
    let stage = $state<Stage>('cold');
    /** To be typed once a jump has landed. */
    let landing = $state<string | undefined>();
    const openAdmin = async () => {
        const [map, places] = await Promise.all([import('#lib/app/admin/AdminMap.svelte'), import('#lib/app/admin/destinations')]);
        admin = { Map: map.default, here: places.here };
        mapping = true;
    };
    const jump = (destination: Destination) => {
        mapping = false;
        audio.start();
        diving = undefined;
        landing = destination.run;
        commands.dispatch('stage.jump', { to: destination.to });
    };
    $effect(() => {
        if (!landing || $game.stage !== 'explore') return;
        const command = landing;
        landing = undefined;
        // once the new terminal is listening
        void tick().then(() => run(command));
    });
    const current = () =>
        admin?.here({
            app: $game.app,
            stage: $game.stage,
            breakin: stage,
            beat: $story.beat,
            cwd: $story.cwd,
            realm: location,
            node: avatar().node,
            fight: blackout.snapshot()
        });

    let mounted = $state(false);
    let Viewport = $state.raw<typeof import('#lib/app/host/Viewport.svelte').default | null>(null);
    // what the loading state handed on: the 3D code (the world asks the app for what it is built from)
    $effect(() => {
        const loaded = $worldLoads;
        if (!loaded?.code) return;
        Viewport = loaded.code.default;
    });
    // and the world is only built once the break-in is over: building it is heavy, and the
    // break-in is typed into; the identity scan only plays, and covers it
    // so it is built behind the identity scan's photo, the one moment nothing on screen moves
    let captured = $state(false);
    let worldReady = $state(false);
    $effect(() => {
        const off = [events.on('identity.captured', () => (captured = true)), events.on('world.ready', () => (worldReady = true))];
        return () => off.forEach((release) => release());
    });
    $effect(() => {
        if (Viewport && (captured || $game.app === 'world')) mounted = true;
    });
</script>

<svelte:head><title>{RESUME.profile.name} · {RESUME.profile.headline}</title></svelte:head>

{#if !inside}
    <Chooser settings={game.settings} profile={RESUME.profile} onhack={hackIn} gpu={$gpu} ready={chooserReady} />
{:else if mounted}
    <!-- the world loads behind the boot and the identity scan, ready for the arrival -->
    <Interactive terminalHidden={arriving}>
        {#snippet viewport()}
            <Viewport
                messages={messages.as('world')}
                settings={game.settings}
                atmosphere={game.atmosphere.state}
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
                app={scope.get(APP_MESSAGES).as('world')}
            />
            {#if spec}
                {#if spec.watched && !inChase($story.beat)}
                    <WatcherOverlay {events} />
                {/if}
                <!-- after the overlay, so it stays readable while you are being watched -->
                {#if spec.hud}
                    <Hud settings={game.settings} {events} alias={$game.alias!} />
                {/if}
                {#if $game.stage === 'explore' && location === 'hub'}
                    <Meter ambush={game.ambush} bound={() => (avatar().bound ? landmark(avatar().bound!).names[0] : undefined)} onrun={run} />
                {/if}
                {#if spec.panel === 'blackout'}
                    <Blackout onleave={leaveStage} commands={messages.as('blackout').commands} />
                {:else if spec.panel === 'comms'}
                    <Comms settings={game.settings} commands={messages.as('comms').commands} onsound={({ kind, pitch }) => events.emit('comms.sounded', { kind, pitch })} />
                {/if}
                {#if $story.arcade}
                    <Pocket {...$story.arcade} />
                    {#if $story.arcade.vote}
                        <Vote vote={$story.arcade.vote} />
                    {/if}
                {/if}
                {#if spec.inventory && $story.finished}
                    <Inventory {location} onrun={run} />
                {/if}
            {/if}
            {#if inWorld && !arriving && !$mapShown}
                <WristScreen
                    deck={$wrist}
                    at={deckAt}
                    power={deckPower}
                    volume={$soundSettings.volume}
                    muted={$soundSettings.muted}
                    onvolume={setVolume}
                    onmap={ADMIN ? openAdmin : undefined}
                    onlook={(page) => commands.dispatch('wrist.look', { page })}
                    onaway={() => commands.dispatch('wrist.away', {})}
                />
            {/if}
            {#if $mapShown}
                <CityMap place={location} onclose={() => commands.dispatch('map.close', {})} onrun={run} health={() => live.health()} />
            {/if}
            {#if $game.app === 'scan'}
                <div class="absolute inset-0 bg-black"></div>
            {/if}
        {/snippet}
        {#snippet terminal()}
            {#if inWorld}
                {#key visit}
                    <Terminal settings={game.settings} {appName} messages={messages.as('terminal')} username={$game.alias!} onidentity={game.grant} onresume={openResume} />
                {/key}
            {/if}
        {/snippet}
    </Interactive>
{:else if breaching}
    <div class="h-screen bg-black"></div>
{:else}
    <div>loading...</div>
{/if}

<!-- one boot screen, over whatever is loading beneath it (mounting it twice would restart it) -->
{#if breaching}
    {#key visit}
        <div class="boot-cover">
            <Breach
                settings={game.settings}
                at={$game.breakin}
                onstage={(now) => (stage = now)}
                {appName}
                ondone={game.booted}
                capturing={$game.app === 'scan'}
                onkey={() => events.emit('intrusion.struck', { sound: 'key' })}
                onprint={() => events.emit('intrusion.struck', { sound: 'print' })}
            >
                {#if $game.app === 'scan' && $scanRequest}
                    <IdentityScan
                        request={$scanRequest}
                        framed
                        onsound={(name, alias) => events.emit('identity.sounded', { sound: name, alias })}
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
        settings={game.settings}
        from={diving.from}
        onwarp={() => {
            if (!diving) return;
            game.grant(diving.alias);
            commands.dispatch('world.warpIn', {});
        }}
        ondone={() => (diving = undefined)}
    />
{/if}

<!-- the volume and the way out to the plain version, before the hack: once in, the visor's own menu button pulls up the arm to the same menu -->
{#if $game.app === 'boot' || $game.app === 'loadingScan' || (ADMIN && inside && !(inWorld && !arriving))}
    <Menu
        volume={$soundSettings.volume}
        muted={$soundSettings.muted}
        busy={spec?.crowded || !!$watcher.encounter}
        onmap={ADMIN ? openAdmin : undefined}
        onmessages={ADMIN ? openMessages : undefined}
        onvolume={setVolume}
    />
{/if}
{#if reading && Messages}
    <Messages log={messages.log} onclose={() => (reading = false)} />
{/if}
{#if mapping && admin}
    <admin.Map machines={[...game.machines(), ...worldMachines]} current={current()} onjump={jump} onclose={() => (mapping = false)} />
{/if}

<!-- shared by login and every later "verify identity" -->
{#if inside && $scanRequest && $game.app !== 'scan'}
    <IdentityScan request={$scanRequest} onsound={(name, alias) => events.emit('identity.sounded', { sound: name, alias })} />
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
