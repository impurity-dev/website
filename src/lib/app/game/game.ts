/**
 * The machine of machines that runs the experience.
 *
 *   app: chooser → boot → scan → world
 *                                  └ stages: waiting · opening · explore ·
 *                                            blackout · cinematic
 *                                      opening ─ the story's machine (a state per beat)
 *                                                  └ cover ─ the eye's round
 *                                      blackout ─ the fight's machine
 *
 * Each stage's own machine is its child: entering the stage starts it, leaving stops it,
 * and the events the stage receives (`tick`, `leave`...) reach it first. Only
 * this starts and stops stages, so two can never run at once; when a child comes to its
 * end by itself it says so and the director follows. Others ask with commands and hear
 * what happened as events.
 */
import { MAX_STEP } from '#lib/core/data/time';
import type { GameLoop } from '#lib/core/machine/game-loop';
import { serveFight, type Blackout } from '#lib/visit/blackout';
import { MapView, serveMap } from '#lib/sims/topology';
import { serveCity, type Avatar } from '#lib/visit/city/metropolis/index';
import { Live } from '#lib/sims/system';
import { Hub, serveHub } from '#lib/visit/city/hub';
import { buildAlias, type Scans } from '#lib/kit/identity';

import { Intrusion, type Stage as BreakinStage } from '#lib/visit/breakin';
import { HIDEOUT, HUB_ID } from '#lib/content/locations';
import type { Target } from './jump';
import { AmbushDirector } from '#lib/visit/city/ambush';
import { FIGHT_FLOOR } from '#lib/visit/city/places';
import { serveRewards, REWARDS, type Inventory } from '#lib/kit/rewards';
import { BEATS, directStory, serveOpening, SPEAKERS, type Story } from '#lib/visit/story';
import { serveWatcher, type Watcher } from '#lib/kit/watcher';
import { designOf } from '#lib/kit/face';
import { serveWrist, WristDeck } from '#lib/player/wrist';
import type { Messages } from '#lib/app/stage/messages';
import { publish } from './publish';
import type { Mount } from '#lib/app/admin/graph';
import { partMachines } from '#lib/app/admin/admin-parts';
import { type AtmosphereMachine, whereOf } from '#lib/app/audio/atmosphere';
import type { AudioDirector } from '#lib/app/audio/audio-director';
import type { Stage } from '#lib/app/stage/stages';
import { StageMachine, type StageHooks } from '#lib/app/stage/stage-machine';
import { WorldLinkMachine } from './world-link';
import { AppMachine, type AppHooks, type AppStatus, type GameEvent, type WorldLoads } from '#lib/app/stage/app-machine';
import type { AppLoads } from './loading';
import type { LoadableMachine } from '#lib/core/machine/loadable';
import type { GpuStatus } from '#lib/app/screens/chooser/gpu/gpu';
import { writable } from 'svelte/store';
import { Settings } from '#lib/core/runtime/settings';

export type { AppStatus, GameEvent };

export type GameSnapshot = {
    app: AppStatus;
    /** The stage being played, once in the world. */
    stage: Stage | undefined;
    alias: string | undefined;
    /** Changes with every jump: whatever holds a visit's leftovers is made anew. */
    visit: number;
    /** Where the break-in begins. */
    breakin: BreakinStage;
};

export type GameProps = {
    /** The break-in shown as a stand-in on the admin map; a test hands in its own. */
    intrusion?: Intrusion;
    story: Story;
    blackout: Blackout;
    watcher: Watcher;
    inventory: Inventory;
    /** The deck on the visitor's arm. */
    wrist: WristDeck;
    /** The identity scans: while one is running it has the screen and all clocks stop. */
    scans: Pick<Scans, 'is'> & Partial<Pick<Scans, 'cancel'>>;
    /** What the visitor asked of the page; passed on to everything that needs it. */
    settings: Settings;
    /** The visit's clock: the page feeds it, the stage machine's `tick` is its fixed system. */
    loop: GameLoop;
    /** The visitor's body in the city. A visit of its own gets its own. */
    avatar: Avatar;
    /** The live system the city shows. */
    live: Live;
    /** The topology map's view. */
    mapView: MapView;
    /** The mood of the visit. */
    atmosphere: AtmosphereMachine;
    /** What the visit sounds like. */
    audioDirector: AudioDirector;
    /** The visit's buses. */
    messages: Messages;
    /** The city's journey (`Hub`). */
    hub: Hub;
    /** What can happen to a visitor on the way. */
    ambushes: AmbushDirector;
    /** What the app loads: its loading states wait on these. */
    loads: AppLoads;
};

export { MAX_STEP };

/**
 * The director: the app's machine (chooser, boot, scan, world), the stages in the world, the
 * mood of the visit, and the buses everything talks over. Only it starts or stops a stage.
 */
export class Game {
    readonly messages: Messages;
    /** Whether the 3D world has come up (or given up): it loads behind the identity scan. */
    readonly world = new WorldLinkMachine();
    readonly stages: StageMachine;
    readonly app: AppMachine;
    /** The mood of the visit: started by a new visit, moved on by the dive and the opening's beats. */
    readonly atmosphere: AtmosphereMachine;
    /** What the app loads (`app/game/loading.ts`). */
    readonly loads: AppLoads;
    /** The GPU's answer, handed to the chooser by its loading state (a store). */
    readonly gpu = writable<LoadableMachine<GpuStatus> | undefined>(undefined);
    /** What the 3D world is made of, handed to the scan and the world by its loading state (a store). */
    readonly assets = writable<Partial<WorldLoads> | undefined>(undefined);
    /** What the visit sounds like (`app/ear.ts`): runs while the sound listens. */
    readonly audioDirector: AudioDirector;
    /** A store that changes every tick. */
    readonly frames: { subscribe: (run: (frame: number) => void) => () => void };

    private readonly story: Story;
    private readonly blackout: Blackout;
    private readonly watcher: Watcher;
    private readonly inventory: Inventory;
    private readonly scans: Pick<Scans, 'is'> & Partial<Pick<Scans, 'cancel'>>;
    private readonly wrist: WristDeck;
    /** The city's journey: one machine for where the visitor is and what is in the way. */
    private readonly hub: Hub;
    /** What can happen to a visitor on the way. */
    private readonly ambushes: AmbushDirector;
    private alias: string | undefined;
    private visit = 0;
    private breakin: BreakinStage = 'cold';
    /** A jump asked for while the 3D world was still on its way. */
    private pending: Target | undefined;
    /** What the next fight starts with. */
    private current: GameSnapshot;
    private readonly subscribers = new Set<(snapshot: GameSnapshot) => void>();
    /** Counts ticks, for meters that read a clock directly. */
    private count = 0;
    /** The visit's clock: its simulations step at a fixed rate, whatever the frame rate. */
    private readonly loop: GameLoop;
    /** The visitor's body, shared with the screens through the visit scope. */
    readonly avatar: Avatar;
    private readonly live: Live;
    private readonly mapView: MapView;
    private readonly watching = new Set<(frame: number) => void>();

    /** What the visitor asked of the page: the one copy, handed to the screens and the world. */
    readonly settings: Settings;

    private readonly intrusion: Intrusion | undefined;

    constructor(props: GameProps) {
        this.intrusion = props.intrusion;
        const { story, blackout, watcher, inventory, wrist, scans, settings, loop, avatar, live, mapView, atmosphere, audioDirector, messages, hub, ambushes } = props;
        [this.messages, this.hub, this.ambushes, this.loads] = [messages, hub, ambushes, props.loads];
        [this.atmosphere, this.audioDirector] = [atmosphere, audioDirector];
        [this.loop, this.avatar, this.live, this.mapView] = [loop, avatar, live, mapView];
        this.wrist = wrist;
        this.settings = settings;
        [this.story, this.blackout, this.watcher, this.inventory] = [story, blackout, watcher, inventory];
        this.scans = scans;
        const { events, commands } = this.messages.as('stage');
        this.hub.start();
        // nothing in the opening runs against a clock for someone who asked for less motion
        story.motion(settings.reducedMotion);

        this.stages = new StageMachine({ hooks: this.stageHooks(), steps: story.steps, phases: blackout.phases });
        this.app = new AppMachine({ loads: this.loads, hooks: this.appHooks(), stages: this.stages });
        this.loop.fixed.add('visit', (dt) => void this.send({ type: 'tick', dt }));
        this.current = this.read();
        // a loading state moves on by itself: the page hears of it
        this.app.onChange(() => this.changed());
        this.frames = {
            subscribe: (run) => {
                this.watching.add(run);
                run(this.count);
                return () => void this.watching.delete(run);
            }
        };

        this.stages.onChange(({ from, to }) => {
            this.changed();
            events.emit('stage.changed', { from, to });
        });

        publish(this.messages.as('publish').events, { watcher, story });
        // what the features say to each other goes over the buses, each as itself
        const as = (name: string) => this.messages.as(name);
        serveWatcher(as('watcher').commands, watcher);
        serveOpening(as('opening').commands, story);
        serveFight(as('fight').commands, blackout);
        serveRewards(as('rewards').commands, as('rewards').events, this.inventory, () => story.active);
        serveMap(as('map').commands, mapView);
        serveCity(as('city').commands, as('city').events, live, avatar, this.hub);
        serveHub(as('hub').commands, as('hub').events, this.hub);
        directStory(story, as('story'));
        serveWrist(as('wrist').commands, as('wrist').events, wrist);
        // what is said over the channel is kept on the wrist too
        story.subscribe(({ message, serial }) => {
            if (!message) return;
            const { who, text } = message;
            wrist.hear({ serial, who, name: SPEAKERS[who].name, text, tone: designOf(who).accent });
        });

        // a stage's machine coming to its end sends the director back to free play
        story.on((event) => {
            if (event === 'finished') this.send({ type: 'storyOver' });
        });
        blackout.subscribe(({ phase }) => {
            if (phase === 'closed') this.stages.send({ type: 'fightOver' });
        });

        commands.handle('stage.jump', ({ to }) => this.jump(to));
        commands.handle('stage.blackout', ({ held }) => this.send({ type: 'blackout', held }));
        commands.handle('stage.leave', () => this.send({ type: 'leave' }));
        commands.handle('stage.depart', () => this.send({ type: 'depart' }));
        commands.handle('stage.cinematic', () => this.send({ type: 'cinematic' }));
        commands.handle('stage.endCinematic', () => this.send({ type: 'cinematicEnd' }));

        this.mood();
        // losing the end fight of a place costs signal, never below the floor, and never the place
        events.on('place.fought', ({ signal }) => {
            if (signal) commands.dispatch('watcher.scare', { damage: signal, floor: FIGHT_FLOOR });
        });
        events.on('world.ready', () => {
            this.world.send({ type: 'up' });
            if (this.pending) this.jump(this.pending);
            else this.send({ type: 'ready' });
        });

        this.app.start();
        this.world.start();
    }

    get ambush() {
        return this.ambushes.ambush;
    }

    snapshot = () => this.current;

    /** Svelte store contract. */
    subscribe = (run: (snapshot: GameSnapshot) => void) => {
        this.subscribers.add(run);
        run(this.current);
        return () => void this.subscribers.delete(run);
    };

    /** From here on the loading states may fetch (the page, once it is in a browser: a render on the server fetches nothing). */
    load = () => this.app.arm();

    /** The wait for what the first screen needs has gone on long enough: show it anyway. */
    patience = () => void this.send({ type: 'patience' });

    /** Choose the terminal version. True if that starts a visit from the top. */
    choose = () => this.send({ type: 'choose' });
    booted = () => void this.send({ type: 'booted' });
    grant = (name: string) => void this.send({ type: 'granted', alias: name });
    reset = () => void this.send({ type: 'reset' });

    /** The page's clock: a frame of `wall` seconds. The visit runs on in fixed steps of it. */
    tick = (wall: number) => {
        // (the menu on the wrist deck pauses the game behind it)
        if (this.scans.is('running') || this.wrist.state === 'menu') return;
        this.loop.advance(wall);
        this.count++;
        this.watching.forEach((run) => run(this.count));
    };

    /** What each stage does to the visit (`app/stage/stage-machine.ts`). */
    private stageHooks = (): StageHooks => ({
        passing: (dt) => {
            const { watcher } = this;
            this.hub.tick(dt);
            this.story.tick(dt);
            watcher.tick(dt);
            this.ambushes.tick(dt, () => !!watcher.snapshot().encounter);
        },
        welcome: () => this.hub.welcome(),
        dismiss: () => this.watcher.dismiss(),
        worldUp: () => this.world.is('up'),
        storyStarted: () => this.story.started,
        storyActive: () => this.story.active,
        fightOpen: () => this.blackout.open
    });

    /** What the app's states do to the visit. */
    private appHooks = (): AppHooks => ({
        // a new visit, from the very top
        beginVisit: (from) => {
            this.alias = undefined;
            // jumped here, the 3D world stays up behind the break-in
            if (from) {
                this.world.send({ type: 'down' });
                this.breakin = 'cold';
                this.pending = undefined;
            }
            this.fresh();
        },
        grant: (alias) => {
            this.alias = alias;
            this.story.call(alias);
        },
        assets: (loads) => this.assets.set(loads),
        chooser: (gpu) => this.gpu.set(gpu)
    });

    /**
     * Every machine the visit runs and the state that holds it, for the admin map: a machine
     * mounted under a state is a child of it.
     */
    machines = (): Mount[] => (this.mounts ??= this.mountAll());

    private mounts: Mount[] | undefined;

    /** The break-in lives in its screen: a fresh one, set down again, shows its moves. */
    private standInIntrusion = () => {
        const { machine } = this.intrusion ?? new Intrusion();
        machine.stop();
        return machine;
    };

    private mountAll = (): Mount[] => {
        const opening = 'app:world:stages:opening:story';
        const explore = 'app:world:stages:explore';
        return [
            { under: '', machine: this.app },
            ...(['fonts', 'gpu'] as const).map((name) => ({ under: 'app:loading', machine: this.loads[name] })),
            ...(['code', 'cubes', 'scenery', 'stone'] as const).map((name) => ({ under: 'app:loadingScan', machine: this.loads[name] })),
            { under: 'app:boot', machine: this.standInIntrusion(), standIn: true },
            { under: 'app:world', machine: this.stages },
            { under: 'app:world:stages:opening', machine: this.story.steps },
            { under: `${opening}:roam`, machine: this.story.street.machine },
            { under: `${opening}:arcade`, machine: this.story.arcade.room.machine },
            { under: `${opening}:arcade`, machine: this.story.arcade.lessons },
            { under: 'app:world:stages:blackout', machine: this.blackout.phases },
            { under: explore, machine: this.hub.machine },
            { under: `${explore}:hub:chapter`, machine: this.hub.chapter },
            { under: '', machine: this.world },
            { under: '', machine: this.watcher.phases },
            { under: 'watcher:locked', machine: this.watcher.trial },
            { under: '', machine: this.watcher.presence },
            { under: '', machine: this.wrist.machine },
            { under: '', machine: this.ambushes.ambush.machine },
            { under: '', machine: this.atmosphere },
            { under: 'atmosphere:calm', machine: this.atmosphere.where },
            { under: 'atmosphere:calm:where:arcade', machine: this.atmosphere.jukebox },
            { under: '', machine: this.audioDirector.machine },
            ...partMachines()
        ];
    };

    /** The mood follows the visit: its machine, and what is told of it. */
    private mood = () => {
        const { atmosphere } = this;
        const { events, commands } = this.messages.as('atmosphere');
        const where = () => (atmosphere.is('calm') ? atmosphere.where.state : undefined);
        atmosphere.onChange(({ from, to }) =>
            events.emit('atmosphere.changed', {
                from,
                to,
                where: where(),
                track: atmosphere.track()
            })
        );
        // in or out of the arcade while it is calm, or another track on its jukebox: the same mood
        const sameMood = () => {
            if (atmosphere.is('calm'))
                events.emit('atmosphere.changed', {
                    from: 'calm',
                    to: 'calm',
                    where: where(),
                    track: atmosphere.track()
                });
        };
        atmosphere.where.onChange(sameMood);
        atmosphere.jukebox.onChange(sameMood);
        // the jukebox asked for a track: the mood holds it, and the music follows the mood
        events.on('opening.acted', ({ deed }) => {
            if (deed?.thing === 'jukebox' && deed.detail) atmosphere.send({ type: 'track', n: deed.detail });
        });
        this.app.onChange(({ to }) => {
            if (to === 'boot') atmosphere.send({ type: 'hack' });
            if (to === 'world') atmosphere.send({ type: 'entered' });
        });
        commands.handle('stage.dive', () => atmosphere.send({ type: 'dive' }));
        events.on('story.beat', ({ beat }) => {
            atmosphere.send({ type: 'beat', beat });
            atmosphere.send({ type: 'where', where: whereOf(beat) });
        });
        atmosphere.start();
    };

    /** Everything a visit has done is forgotten. */
    private fresh = () => {
        this.story.reset();
        this.blackout.close();
        this.inventory.reset();
        this.mapView.close();
        this.avatar.reset();
        this.hub.reset();
        this.ambushes.ambush.reset();
        this.watcher.restore();
        this.wrist.reset();
    };

    private read = (): GameSnapshot => ({
        app: this.app.state,
        stage: this.stages.running ? this.stages.state : undefined,
        alias: this.alias,
        visit: this.visit,
        breakin: this.breakin
    });

    private changed = () => {
        const next = this.read();
        const current = this.current;
        if (next.app === current.app && next.stage === current.stage && next.alias === current.alias && next.visit === current.visit) return;
        this.current = next;
        this.subscribers.forEach((run) => run(next));
    };

    private send = (event: GameEvent) => {
        const handled = this.app.send(event);
        this.changed();
        return handled;
    };

    /** What must already be so at `target`, and the stage it is played in. */
    private prime = (target: Exclude<Target, { at: 'breakin' | 'scan' }>): Stage => {
        if (target.at === 'beat') {
            this.story.jump(target.beat, target);
            return 'opening';
        }
        this.story.jump('over');
        if (target.at === 'city') {
            this.avatar.place(target.node);
            this.hub.jump(target.node);
        }
        if (target.at === 'cinematic') return 'cinematic';
        if (target.at !== 'blackout') return 'explore';
        // armed with everything there is to collect
        for (const { realm } of REWARDS) this.inventory.skip(realm);
        return 'blackout';
    };

    private realmOfTarget = (target: Target) => {
        if (target.at === 'section') return target.section;
        const safehouse = target.at === 'beat' && BEATS.find((b) => b.id === target.beat)?.place === 'safehouse';
        return safehouse ? HIDEOUT.id : HUB_ID;
    };

    /** What the world is made of, once it has all loaded. */
    private worldLoads = (): WorldLoads | undefined => {
        const { code, cubes, scenery, stone } = this.loads;
        return [code, cubes, scenery, stone].every((one) => one.is('ready')) ? { code: code.value! } : undefined;
    };

    private jump = (target: Target): void => {
        const loads = this.worldLoads();
        if (!loads && target.at !== 'breakin') {
            // the world is not all loaded yet: jump once it is (the page may have been quick)
            const { code, cubes, scenery, stone } = this.loads;
            void Promise.allSettled([code, cubes, scenery, stone].map((one) => one.load())).then(() => this.jump(target));
            return;
        }
        const name = this.alias ?? buildAlias();
        this.scans.cancel?.();
        this.pending = undefined;
        this.app.stop();
        this.visit++;
        this.messages.as('stage').commands.dispatch('world.reset', { realm: this.realmOfTarget(target) });
        this.fresh();
        this.atmosphere.send({ type: 'hack' });
        if (target.at === 'breakin' || target.at === 'scan') {
            this.breakin = target.at === 'scan' ? 'biometric' : target.stage;
            if (target.at === 'scan') this.app.startAt('scan', loads);
            else this.app.startAt('boot');
        } else {
            this.breakin = 'cold';
            this.alias = name;
            this.story.call(name);
            if (this.world.is('up')) {
                const stage = this.prime(target);
                if (target.at !== 'beat') this.atmosphere.send({ type: 'entered' });
                if (stage === 'blackout') this.stages.startAt('blackout', { held: this.inventory.held() });
                else this.stages.startAt(stage);
                this.app.startAt('world', loads);
                if (target.at === 'blackout' && target.wave !== undefined) this.blackout.jump(target.wave);
                this.messages.as('stage').events.emit('stage.changed', { from: 'waiting', to: stage });
            } else {
                // the world is still on its way: wait for it, then jump
                this.pending = target;
                this.app.startAt('world', loads);
            }
        }
        this.changed();
    };
}
