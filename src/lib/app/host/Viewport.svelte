<script lang="ts">
    import { getBrowser } from '#lib/core/runtime/browser-context';
    import type { Settings } from '#lib/core/runtime/settings';
    import { untrack } from 'svelte';
    import type { Messaging } from '#lib/app/stage/messages';
    import type { Mount } from '#lib/app/admin/graph';
    import { WorldHost, type Visor as Sees, type WorldApp, type WristListener } from './host';
    import { LoadableMachine } from '#lib/core/machine/loadable';
    import Visor from '#lib/app/host/visor/Visor.svelte';
    import PerfOverlay from './PerfOverlay.svelte';
    import { ADMIN } from '#lib/core/runtime/admin';
    import type { FramePerf } from '#lib/engine/perf/frame-perf';
    import { clockOf } from '#lib/app/host/visor/gauge';
    import type { PlacedMarker } from '#lib/engine/scene/realm';
    import { Record } from '#lib/visit/city/places/ui';
    import { PlaceLabels } from '#lib/visit/city/places/ui';
    import { createSceneContext, disposeEngine } from '@babylonjs/lite';
    import { EngineWork } from '#lib/engine/scene/engine-work';
    import { WorldRunner } from './runner';
    import { ViewportMachine, type Lifecycle } from './host-lifecycle';
    import { SHADER_LIBRARY } from '#lib/engine/shaders/library';
    import { VOXELS } from '#lib/engine/voxels/lattice/factory';
    import { logger } from '#lib/core/runtime/logging';
    import { getLocation, locationPath, toHex } from '#lib/content/locations';
    import { VoxelWipe } from '#lib/engine/scene/wipe';
    import { FLEET, hudStatus, RULES, SERVICE_OUTAGES, WATCHER } from '#lib/kit/watcher';
    import { WRIST } from '#lib/player/wrist';
    import { RENDER_LOOP } from '#lib/core/machine/game-loop';
    import { getScope } from '#lib/core/lifecycle/scope-context';
    import { AVATAR } from '#lib/visit/city/metropolis/index';
    import { LIVE } from '#lib/sims/system';
    import { WORLD_PARTS } from './host-parts';
    import { createSceneScope, createWorldScope } from '#lib/app/game/services';
    import type { Atmosphere } from '#lib/app/audio/atmosphere';
    type Props = {
        messages: Messaging;
        /** What the visitor asked of the page. */
        settings: Settings;
        /** Play the arrival cinematic. */
        intro?: boolean;
        onintroend?: () => void;
        /** Where the wrist deck's screen is on the view, as it moves, and whether it is on. */
        onwrist?: WristListener;
        /** Told of the world's machines once it is built (the admin map shows them). */
        onmachines?: (machines: Mount[]) => void;
        /** Changes with a jump, so a cinematic jumped to again plays from the top. */
        visit?: number;
        /** Who on the crew channel is talking. */
        speaker?: string;
        /** The quick-time event open now, whose time shows on the visor's cursor. */
        quick?: { left: number; seconds: number };
        /** The mood of the visit as the world is built; it hears every change after. */
        atmosphere?: Atmosphere;
        /** What the street and the city are made from, loaded by the state's needs before this is shown. */
        /** Where the world asks for what it is built from. */
        app: WorldApp;
    };
    let { messages, settings, atmosphere = 'angry', intro = false, onintroend, onwrist, onmachines, speaker, quick, visit = 0, app }: Props = $props();
    const { events, commands } = $derived(messages);
    let canvas = $state<HTMLCanvasElement>(null!);
    let runner = $state<WorldRunner | undefined>(undefined);

    /** Longest the arrival waits for the world before giving up on it. */
    const LOAD_PATIENCE = 20_000;
    /** How closely it watches you, for the visor to hold itself by. */
    const WATCHED = { secure: 0, ghost: 0, noticed: 1, scanning: 2, exposed: 3, traced: 3 } as const;
    const scope = getScope();
    const browserService = getBrowser();
    const watcher = scope.get(WATCHER);
    const wrist = scope.get(WRIST);
    let host: WorldHost | undefined;
    /** The world's own scope: its per-frame loop lives and goes with the 3D world. */
    const world = createWorldScope(scope);
    let status = $state<Lifecycle>('loading');
    /** The veil and caption of the arrival in progress. */
    let staging = $state<{ veil: number; caption: string } | undefined>(undefined);

    $effect(() => {
        // up, or given up: either way nothing more is coming
        if (status === 'ready' || status === 'failed') untrack(() => events.emit('world.ready', {}));
    });
    $effect(() => {
        const who = speaker;
        if (status === 'ready') untrack(() => host?.speak(who));
    });

    $effect(() => {
        void visit;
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
            host?.playIntro({
                reduced: settings.reducedMotion,
                onEnd: () => onintroend?.()
            })
        );
    });

    /** The frame cost readout is up (Ctrl+Alt+P, only where the admin map is on). */
    let measuring = $state<FramePerf | undefined>(undefined);
    const measure = (event: KeyboardEvent) => {
        if (!ADMIN || !(event.ctrlKey && event.altKey && event.code === 'KeyP') || !host) return;
        event.preventDefault();
        host.perf.toggle();
        measuring = host.perf.on ? host.perf : undefined;
    };

    // any key or tap skips; nothing underneath should see it
    const skip = (event: Event) => {
        // a trip through a door: a tap on the world, or Escape, takes you straight to the other side
        if (!intro && routing && (event instanceof PointerEvent || (event instanceof KeyboardEvent && event.key === 'Escape'))) {
            host?.skipJump();
            return;
        }
        if (!intro || (event instanceof KeyboardEvent && event.repeat)) return;
        event.preventDefault();
        event.stopPropagation();
        if (status === 'ready') host?.skipIntro();
        else onintroend?.();
    };

    /** Labels on the things in view, and the file open for reading. */
    let markers = $state<PlacedMarker[]>([]);
    let sees = $state<Sees>({
        heading: 0,
        pitch: 0,
        zoom: 1,
        lock: undefined,
        aims: [],
        tags: [],
        beams: [],
        shot: undefined,
        locks: [],
        threats: [],
        alerts: [],
        glitch: 0,
        chased: false,
        radar: [],
        cursor: { x: 50, y: 50 },
        tracking: undefined
    });
    let reading = $state<string | undefined>(undefined);
    /** The world is running slow (choosing a way in the chase). */
    let slowed = $state(false);
    /** The colour of the place being looked at. */
    let tone = $state('#ff2a3c');
    $effect(() => {
        const offView = events.on('shell.viewed', ({ file }) => (reading = file));
        const offLanded = events.on('world.arrived', ({ to }) => (tone = toHex(getLocation(to)?.accent ?? [1, 0.1, 0.1])));
        const offTravel = events.on('world.travelling', () => (reading = undefined));
        const offPace = events.on('opening.paced', ({ rate }) => (slowed = rate < 1));
        return () => {
            offPace?.();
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
    let card = $state<{ title: string; tagline: string; color: string; key: number } | undefined>(undefined);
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
            // during the opening the street is only a street: no city's name over it
            if (!location || commands.ask('opening.where', {})?.beat) return;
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
        const life = new ViewportMachine();
        life.start();
        life.onChange(({ to }) => (status = to));

        // the engine needs this canvas, so it is loaded here and not by a state's needs

        new LoadableMachine({ work: new EngineWork({ canvas }) })
            .load()
            .then((engine) => {
                if (life.is('disposed')) {
                    disposeEngine(engine);
                    return;
                }
                // The rendering manager owns the frame graph, so skip Lite's default render task.
                const scene = createSceneContext(engine, { defaultRenderTask: false });
                const gpu = createSceneScope(world, engine);
                const shaders = gpu.get(SHADER_LIBRARY);
                const voxels = gpu.get(VOXELS);
                wipe = new VoxelWipe({ canvas: wipeCanvas, browser: browserService });
                host = new WorldHost({
                    canvas,
                    scene,
                    shaders,
                    voxels,
                    parts: world.get(WORLD_PARTS),
                    events: messages.events,
                    settings,
                    app,
                    onCover: (cover, color) => wipe?.draw(cover, color),
                    onIntro: (overlay) => (staging = overlay),
                    onMarkers: (placed) => (markers = placed),
                    onVisor: (visor) => (sees = visor),
                    onWrist: (at, power) => onwrist?.(at, power),
                    watcher,
                    loop: world.get(RENDER_LOOP),
                    avatar: scope.get(AVATAR),
                    live: scope.get(LIVE),
                    services: scope.get(SERVICE_OUTAGES),
                    fleet: scope.get(FLEET)
                });
                onmachines?.([...host.machines(), { under: '', machine: life }]);
                runner = new WorldRunner({ engine, messages: { events: messages.events.as('runner'), commands: messages.commands.as('runner') }, scene, host, atmosphere });
                return runner.run().then(() => {
                    life.send({ type: 'loaded' });
                });
            })
            .catch((err) => {
                life.send({ type: 'failed' });
                logger.error('viewport failed to start', err);
            });

        const resize = () => runner?.resize();
        const offResize = browserService.events.on('browser.resized', resize, 'Viewport');

        return () => {
            life.send({ type: 'dispose' });
            offResize();
            runner?.dispose();
            world.dispose();
        };
    });
</script>

<svelte:window onkeydowncapture={skip} onkeydown={measure} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<!-- clip, not hidden: focusing a label near the edge must never scroll the world -->
<div class="relative h-full w-full overflow-clip" onpointerdown={skip}>
    <canvas class="block h-full w-full" bind:this={canvas}></canvas>
    {#if measuring}
        <PerfOverlay perf={measuring} />
    {/if}

    {#if !intro}
        <Visor
            {sees}
            {slowed}
            reduced={settings.reducedMotion}
            signal={$watcher.integrity}
            max={RULES.maxIntegrity}
            ghost={$watcher.ghost}
            clock={clockOf(quick, $watcher.encounter)}
            menuUp={$wrist.state === 'menu'}
            watched={WATCHED[hudStatus($watcher).state]}
            onmenu={() => commands.dispatch($wrist.state === 'menu' ? 'wrist.away' : 'wrist.look', $wrist.state === 'menu' ? {} : { page: 'menu' })}
            onkill={(pid) => commands.dispatch('shell.run', { command: `sudo kill ${pid}` })}
        />
        <!-- on top of the world, under the wipe between places -->
        <PlaceLabels {markers} {tone} onrun={(command) => commands.dispatch('shell.run', { command })} />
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
