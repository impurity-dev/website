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
import { construct, type Make } from '#lib/core/make';
import { StateMachine, type StateDef } from '#lib/core/state-machine';
import { MAX_STEP } from '#lib/core/time';
import type { GameLoop } from '#lib/core/game-loop';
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
import { serveRewards, REWARDS, type Inventory, type RewardId } from '#lib/kit/rewards';
import { BEATS, directStory, serveOpening, SPEAKERS, type Story } from '#lib/visit/story';
import { serveWatcher, type Watcher } from '#lib/kit/watcher';
import { designOf } from '#lib/kit/face';
import { serveWrist, WristDeck } from '#lib/kit/wrist';
import type { Messaging } from './messages';
import { publish } from './publish';
import type { Mount } from './admin/graph';
import { partMachines } from './admin/parts';
import { type AtmosphereMachine, whereOf } from './atmosphere';
import type { AudioDirector } from './audio-director';
import type { Stage } from './stages';
import { Settings } from '#lib/core/settings';

export type AppStatus = 'chooser' | 'boot' | 'scan' | 'world';

export type GameEvent =
    | { type: 'tick'; dt: number }
    | { type: 'choose' }
    | { type: 'booted' }
    | { type: 'granted'; alias: string }
    | { type: 'reset' }
    | { type: 'ready' }
    | { type: 'blackout'; held: readonly RewardId[] }
    | { type: 'leave' }
    | { type: 'depart' }
    | { type: 'cinematic' }
    | { type: 'cinematicEnd' }
    // a stage's own machine saying it has come to its end
    | { type: 'storyOver' }
    | { type: 'fightOver' };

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
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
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
    messages: Messaging;
    /** The city's journey (`Hub`). */
    hub: Hub;
    /** What can happen to a visitor on the way. */
    ambushes: AmbushDirector;
};

export { MAX_STEP };

/** Where free play can be left for. */
const PLAY: readonly Stage[] = ['blackout', 'cinematic'];

/**
 * The director: the app's machine (chooser, boot, scan, world), the stages in the world, the
 * mood of the visit, and the buses everything talks over. Only it starts or stops a stage.
 */
export class Game {
    protected readonly make: Make;
    readonly messages: Messaging;
    /** Whether the 3D world has come up (or given up): it loads behind the identity scan. */
    readonly world = new StateMachine<'down' | 'up', { type: 'up' | 'down' }>({
        id: 'world-link',
        initial: 'down',
        states: {
            down: { to: ['up'], on: { up: () => 'up' } },
            up: { to: ['down'], on: { down: () => 'down' } }
        }
    });
    readonly stages: StateMachine<Stage, GameEvent>;
    readonly app: StateMachine<AppStatus, GameEvent>;
    /** The mood of the visit: started by a new visit, moved on by the dive and the opening's beats. */
    readonly atmosphere: AtmosphereMachine;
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
    private carried: readonly RewardId[] = [];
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

    constructor(props: GameProps) {
        this.make = props.make ?? construct;
        const { story, blackout, watcher, inventory, wrist, scans, settings, loop, avatar, live, mapView, atmosphere, audioDirector, messages, hub, ambushes } = props;
        [this.messages, this.hub, this.ambushes] = [messages, hub, ambushes];
        [this.atmosphere, this.audioDirector] = [atmosphere, audioDirector];
        [this.loop, this.avatar, this.live, this.mapView] = [loop, avatar, live, mapView];
        this.wrist = wrist;
        this.settings = settings;
        [this.story, this.blackout, this.watcher, this.inventory] = [story, blackout, watcher, inventory];
        this.scans = scans;
        const { events, commands } = this.messages;
        this.hub.start();
        // nothing in the opening runs against a clock for someone who asked for less motion
        story.motion(settings.reducedMotion);

        this.stages = new StateMachine<Stage, GameEvent>({
            id: 'stages',
            initial: 'waiting',
            states: this.stageStates()
        });
        this.app = new StateMachine<AppStatus, GameEvent>({
            id: 'app',
            initial: 'chooser',
            states: this.appStates()
        });
        this.loop.fixed.add('visit', (dt) => void this.send({ type: 'tick', dt }));
        this.current = this.read();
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

        publish(events, { watcher, story });
        // what the features say to each other goes over the buses
        serveWatcher(commands, watcher);
        serveOpening(commands, story);
        serveFight(commands, blackout);
        serveRewards(commands, events, this.inventory, () => story.active);
        serveMap(commands, mapView);
        serveCity(commands, events, live, avatar, this.hub);
        serveHub(commands, events, this.hub);
        directStory(story, this.messages);
        serveWrist(commands, events, wrist);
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

    /** Choose the terminal version. True if that starts a visit from the top. */
    choose = () => this.send({ type: 'choose' });
    booted = () => void this.send({ type: 'booted' });
    grant = (name: string) => void this.send({ type: 'granted', alias: name });
    reset = () => void this.send({ type: 'reset' });

    /** The page's clock: a frame of `wall` seconds. The visit runs on in fixed steps of it. */
    tick = (wall: number) => {
        if (this.scans.is('running')) return;
        this.loop.advance(wall);
        this.count++;
        this.watching.forEach((run) => run(this.count));
    };

    private fight = ({ held }: { held: readonly RewardId[] }): Stage => {
        this.carried = held;
        return 'blackout';
    };

    /** Free play: nothing runs but the crew's tips and the Watcher. */
    private passing = ({ dt }: { dt: number }) => {
        const { watcher } = this;
        this.hub.tick(dt);
        this.story.tick(dt);
        watcher.tick(dt);
        this.ambushes.tick(dt, () => !!watcher.snapshot().encounter);
    };

    private stageStates = (): Record<Stage, StateDef<Stage, GameEvent>> => {
        const cinematic = (): Stage => 'cinematic';
        const { story, blackout, watcher, hub } = this;
        return {
            waiting: {
                to: ['opening', 'explore', ...PLAY],
                // the world may have come up while the identity scan still had the screen
                enter: () => {
                    if (this.world.is('up')) this.stages.send({ type: 'ready' });
                },
                on: {
                    tick: this.passing,
                    ready: () => (story.started && !story.active ? 'explore' : 'opening'),
                    blackout: this.fight,
                    cinematic
                }
            },
            opening: {
                to: ['explore'],
                child: story.steps,
                // nothing else is allowed to start: `skip` is the way out
                on: { storyOver: () => (story.active ? undefined : 'explore') }
            },
            explore: {
                to: ['opening', ...PLAY],
                // the crew says what is in the way, once a visit
                enter: () => hub.welcome(),
                on: {
                    tick: this.passing,
                    ready: () => (story.started ? undefined : 'opening'),
                    blackout: this.fight,
                    cinematic,
                    depart: () => {}
                }
            },
            blackout: {
                to: ['explore', 'cinematic'],
                child: blackout.phases,
                enter: () => void this.stages.send({ type: 'blackout', held: this.carried }),
                on: {
                    cinematic,
                    fightOver: () => (blackout.open ? undefined : 'explore')
                }
            },
            cinematic: {
                to: ['explore', 'blackout'],
                enter: () => watcher.dismiss(),
                on: {
                    cinematicEnd: () => 'explore',
                    blackout: this.fight,
                    depart: () => 'explore'
                }
            }
        };
    };

    private appStates = (): Record<AppStatus, StateDef<AppStatus, GameEvent>> => ({
        chooser: { to: ['boot'], on: { choose: () => 'boot' } },
        boot: {
            to: ['scan', 'chooser'],
            // a new visit, from the very top
            enter: (from) => {
                this.alias = undefined;
                // jumped here, the 3D world stays up behind the break-in
                if (from) {
                    this.world.send({ type: 'down' });
                    this.breakin = 'cold';
                    this.pending = undefined;
                }
                this.fresh();
            },
            on: { booted: () => 'scan', reset: () => 'chooser' }
        },
        scan: {
            to: ['world', 'chooser'],
            on: {
                granted: (event) => {
                    this.alias = event.alias;
                    this.story.call(event.alias);
                    return 'world';
                },
                reset: () => 'chooser'
            }
        },
        world: {
            to: ['chooser'],
            child: this.stages,
            on: {
                // a burned alias has been replaced
                granted: (event) => {
                    this.alias = event.alias;
                    this.story.call(event.alias);
                },
                reset: () => 'chooser'
            }
        }
    });

    /**
     * Every machine the visit runs and the state that holds it, for the admin map: a machine
     * mounted under a state is a child of it.
     */
    machines = (): Mount[] => (this.mounts ??= this.mountAll());

    private mounts: Mount[] | undefined;

    /** The break-in lives in its screen: a fresh one, set down again, shows its moves. */
    private standInIntrusion = () => {
        const { machine } = this.make(Intrusion);
        machine.stop();
        return machine;
    };

    private mountAll = (): Mount[] => {
        const opening = 'app:world:stages:opening:story';
        const explore = 'app:world:stages:explore';
        return [
            { under: '', machine: this.app },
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
        const { events, commands } = this.messages;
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
        this.carried = this.inventory.held();
        return 'blackout';
    };

    private realmOfTarget = (target: Target) => {
        if (target.at === 'section') return target.section;
        const safehouse = target.at === 'beat' && BEATS.find((b) => b.id === target.beat)?.place === 'safehouse';
        return safehouse ? HIDEOUT.id : HUB_ID;
    };

    private jump = (target: Target) => {
        const name = this.alias ?? buildAlias();
        this.scans.cancel?.();
        this.pending = undefined;
        this.app.stop();
        this.visit++;
        this.messages.commands.dispatch('world.reset', { realm: this.realmOfTarget(target) });
        this.fresh();
        this.atmosphere.send({ type: 'hack' });
        if (target.at === 'breakin' || target.at === 'scan') {
            this.breakin = target.at === 'scan' ? 'biometric' : target.stage;
            this.app.startAt(target.at === 'scan' ? 'scan' : 'boot');
        } else {
            this.breakin = 'cold';
            this.alias = name;
            this.story.call(name);
            if (this.world.is('up')) {
                const stage = this.prime(target);
                if (target.at !== 'beat') this.atmosphere.send({ type: 'entered' });
                this.stages.startAt(stage);
                this.app.startAt('world');
                if (target.at === 'blackout' && target.wave !== undefined) this.blackout.jump(target.wave);
                this.messages.events.emit('stage.changed', { from: 'waiting', to: stage });
            } else {
                // the world is still on its way: wait for it, then jump
                this.pending = target;
                this.app.startAt('world');
            }
        }
        this.changed();
    };
}
