/**
 * The street as it is drawn: its cubes (one skin, the `town` shader), the train over the rail,
 * the steam off the stall and the
 * espresso bar, and the signs. It stands in the city's world and turns with it, but
 * the city knows it only as a district it was handed (`District` in `visit/city/metropolis`): it is
 * made here and given to the city by whoever builds the world.
 */
import type { Deed } from '#lib/kit/explore';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import type { SceneContext } from '@babylonjs/lite';
import { BUILD, builtAt } from '#lib/engine/effects/build';
import type { Mood, Turn } from '#lib/engine/effects/turn';
import type { HungSign } from '#lib/engine/scene/realm';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { LatticeSkin } from '#lib/engine/voxels/lattice/lattice-skin';
import type { VoxelFactory } from '#lib/engine/voxels/lattice/factory';
import { streetCubes, type StreetCubes } from './cubes';
import { bendAt } from '#lib/visit/street/ways/line';
import type { CrewWho } from '#lib/visit/street/crew/crew';
import { arcadeDoors, glassShards, paneMatrices, trainPanes } from '#lib/visit/street/fx/street-glass';
import { passengerStances } from '#lib/visit/street/folk/passengers';
import { Crowd } from '#lib/visit/street/folk/crowd';
import { Pack } from '#lib/visit/street/plunge/pack';
import { StreetPeople } from './street-people';
import { attacksAt, behindGone, carriedAlong, fallenAt, trainRoofAt } from './street-motion';
import { buildStreetParts, type StreetParts } from './street-parts';
import { focusOf, SPECTACLES, spectacleAt, spectacleMovers } from '#lib/visit/street/fx/spectacle';
import { Thrown } from '#lib/visit/street/fx/hurl-flight';
import { CHASED, WATCHING } from '#lib/visit/street/folk/turned';
import { Whiff, WHIFF_BELOW } from '#lib/visit/street/fx/whiff';
import { drones, flyingLights, hoverCars } from '#lib/visit/street/town/sky';
import { screenState, streetHolograms, streetScreens } from '#lib/visit/street/signage/ads';
import { LURK, lurks } from '#lib/visit/street/buildings/side-alleys';
import { WALK_NOT_BEGUN, WALK_SEED, type WalkSeen } from '#lib/visit/street/folk/walk';
import { AlleyRats } from '#lib/visit/street/folk/rats';
import { Looks, lookersAt, looksAllowed } from '#lib/visit/street/folk/looks';
import { sinceLaid, townHolograms } from '#lib/visit/street/signage/street-holograms';
import { ignite } from '#lib/engine/effects/light/ignite';
import { neonState } from '#lib/visit/street/signage/street-neon';
import { FightFx } from '#lib/visit/street/fx/fight-fx';
import { RIDE_BANKS, rideAir, rideStaging } from '#lib/visit/street/ways/ride';
import { RAIL, STREET_FRAME, gridOf } from './layout';
import { doorsShut, lightOf, marksAt, type Marks } from '#lib/visit/street/ways/marks';
import { LONG_AGO, hole, landedOnSecond, quietAt, since, SHUTTER, SPAN, streetLine, STRETCHES, tearOf } from '#lib/visit/street/town/alive';
import { type Husk } from '#lib/visit/street/town/processes';
import { burstAt, mouthSeen } from '#lib/visit/street/plunge/mouth';
import { QUARTER, shotengaiRoof, inRow, rowRoof } from '#lib/visit/street/town/quarter';
import { CARRIAGE, ROCK, rockAt, trainBuiltAt, tunnelLightAt, YOUR_DOOR, RIDERS, type AisleStage } from '#lib/visit/street/ways/train';
import { attackCompanions, fallingBodies, fallingDebris, legAt, riftAt, type Outcome } from '#lib/visit/street/fx/fall';
import { friendlyAt } from '#lib/visit/street/plunge/plunge';
import { stages } from '#lib/visit/street/plunge/plunge-stages';
import { riftForm, riftOpen } from '#lib/visit/street/fx/rift';
import { onFallingCar, standAt } from '#lib/visit/street/buildings/stands';
import { ARCADE, FLOOR, HALF, SIGNS, STALL_STEAM, CAFE_STEAM, CUP_STEAM, STOP, streetPoint, TRAIN_FLOOR, TrainRun, WRECK } from './street';
import type { Settings } from '#lib/core/runtime/settings';
import { Ease } from '#lib/visit/street/entity/timers';

/** The legs of the chase where the head stays on the way ahead, whatever happens beside it. */
const STEADY_LEGS: readonly string[] = ['chase1', 'chase2'];

/** How far from the station the train is when the street comes into sight: your door at its wall. */
const SIGHTED = HALF - 4;
/** The legs of the chase played behind the street (the roofs, the wreck): none of its signs are in sight. */
const BEHIND: ReadonlySet<string> = new Set(['chase4', 'chase5', 'chase6']);
/** Seconds for the doors to slide shut, and for the camera to come round. */
const MARKING = 0.8;

/** The beats the way in is drawn for: from the ride to stepping off. */
const ON_THE_WAY: readonly (string | undefined)[] = ['ride', 'platform'];

/** Under this a mover is on the ground, not in the air. */
const LOW = FLOOR + 12;

export { RIDE_AIR, RIDE_BANKS, RIDE_STAGE, BRIDGE_AT, sinceBridge } from '#lib/visit/street/ways/ride';

/** What the street is made from. */
export type StreetSetProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** The voxel mesh maker of this engine. */
    voxels: VoxelFactory;
    /** What the visitor asked of the page. */
    settings: Settings;
    /** The street, packed into cubes (`streetCubes`, made off the page); a test hands in its own. */
    cubes: StreetCubes;
};

export class StreetSet extends Lifecycle {
    /** The ward it lies beside: drawn only while that ward is near. */
    readonly ward = 'harbour';
    /** Where its air is judged: the fog is the street's, calm or turned, as it is here. */
    readonly airAt: Vec3Tuple = standAt('mouth').position;
    /** Who is out in the street, people and dogs: where they are, and how they are drawn. */
    readonly parts: StreetParts;
    readonly people: StreetPeople;
    readonly folk: InstanceType<typeof Crowd>;
    private readonly flyers = [...hoverCars(), ...drones()];
    /** The chase's cinematic moments (`spectacle.ts`): their movers, and the one playing now. */
    private readonly momentMovers = spectacleMovers();
    /** What may be thrown at you on the runs, and the one in the air now (on the wall's clock from when it was told). */
    /** The thing thrown at you on a run, in the air now (`RUN-HURL`). */
    readonly thrown: Thrown;
    /** The platforms you land on in the fall and the portals you leap for (`stages.ts`). */
    private readonly stageList = stages();
    /** Seconds into this leg on the wall's clock, and the beat it is counted for. */
    private momentClock = { beat: undefined as string | undefined, seconds: 0 };
    private moment: ReturnType<typeof spectacleAt>;
    private readonly wallScreens = streetScreens();
    private onYou: number | undefined;
    private readonly doorData = new Float32Array(2 * 16);
    private readonly townAds = townHolograms();
    private readonly streetAds = streetHolograms();
    private readonly panes = trainPanes();
    private readonly paneData = new Float32Array(this.panes.length * 16);
    /** The puff off the bowl or cup you eat or drink from, rising past your eyes. */
    readonly whiff: InstanceType<typeof Whiff>;
    /** How long it has stood: what its train runs to. */
    time = 0;
    /** What the first walk asks of the street this frame (`Walk.view`): who is seen and how torn, for the people. */
    walk: WalkSeen = WALK_NOT_BEGUN;
    /** The rats of the two long alleys, and the bin one of them knocks over. */
    private readonly rats = new AlleyRats();
    /** Whether a line is being typed: nothing is said over it. */
    private typing = false;
    /** The arcade people who now and then look at you with yellow eyes, and glitch back (`folk/looks.ts`). */
    readonly looks: Looks;
    /** What has happened to it in the opening, and how far each has got on screen (0..1). */
    private marks: Marks = marksAt(undefined);
    private readonly shut = new Ease({ seconds: MARKING });
    private readonly watched = new Ease({ seconds: MARKING });
    /** Where the opening is, and how the world looks: what the city coming alive follows. */
    at: string | undefined;
    private turned: Mood = 'angry';
    /**
     * Seconds since each began (undefined: not yet): the city coming alive, each stretch of the
     * street falling away, the shutter giving way, and
     */
    alive: number | undefined;
    private falls: (number | undefined)[] = STRETCHES.map(() => undefined);
    private shutter: number | undefined;
    /** Seconds since the train came out over the arches behind the street (they give way under it). */
    private span: number | undefined;
    /**
     * Seconds since you landed on the second roof, when the quarter under the roofs begins to go into its pit and the mouths
     * burst (`ROOF2`: nothing moves because of the mouth before it, owner 2026-12-21), and since the ledge along the arches did.
     */
    private pit: number | undefined;
    private ledge: number | undefined;
    /** Seconds since everyone stopped to stare at you, and since they began to change. */
    stared: number | undefined;
    turning: number | undefined;
    /** Those who come after you, and how their legs go. */
    readonly pack: InstanceType<typeof Pack>;
    /** What a kill and a fight look like: the turned as processes, the deck's shots. */
    readonly fightFx: FightFx;
    /** How many fights are on (a spectacle waits for none). */
    engaged = 0;
    /** Where your eyes are, in the world, and what they rest on. */
    eye: Vec3Tuple = [0, 0, 0];
    private gaze: Vec3Tuple | undefined;
    /** Seconds into the fall, and since the portal began to open under you; how each attack went. */
    falling: number | undefined;
    private opened: number | undefined;
    outcomes: (Outcome | undefined)[] = [];
    /** How far left or right of the street's middle the eyes are. */
    aside = 0;
    /** How far along the street the eyes are: the arcade's doors open to them. */
    along = 0;
    shown = true;
    /** Less motion asked for: its lights hold steady. */
    readonly steadyLight: boolean;
    /** Whether the clocks were last set by a beat of the opening (else by the mood alone). */
    private paced = false;
    private readonly line = streetLine();
    /** The train: bringing you in, at the platform, pulling out, then by the timetable. */
    readonly train: InstanceType<typeof TrainRun>;

    /** Its cubes, for how low something flying over it may go. */
    private readonly cubes: StreetCubes;

    /** Made once its cubes are packed (off the page, in `cubes.ts`). */
    static readonly create = async (parts: Omit<StreetSetProps, 'cubes'>) => new StreetSet({ ...parts, cubes: await streetCubes() });

    constructor(private readonly props: StreetSetProps) {
        super();
        this.folk = new Crowd();
        this.whiff = new Whiff();
        this.pack = new Pack();
        this.train = new TrainRun({ calm: props.settings.reducedMotion });
        const { scene, shaders, voxels, cubes } = props;
        this.cubes = cubes;
        this.steadyLight = props.settings.reducedMotion;
        this.looks = new Looks({ seed: WALK_SEED + 1, reduced: this.steadyLight });
        this.fightFx = new FightFx({ pack: this.pack, steady: this.steadyLight, takes: { begin: this.take } });
        this.people = new StreetPeople({ host: this });
        this.parts = buildStreetParts({
            scene,
            shaders,
            voxels,
            cubes,
            folk: this.folk,
            line: this.line,
            regularFigures: this.people.regularFigures,
            chaserFigures: this.people.chaserFigures,
            flyers: this.flyers,
            momentMovers: this.momentMovers,
            rats: this.rats,
            stageList: this.stageList,
            streetAds: this.streetAds,
            wallScreens: this.wallScreens,
            townAds: this.townAds,
            panes: this.panes,
            steadyLight: this.steadyLight,
            people: this.people
        });
        for (const part of this.parts.owned) this.own(part);
        this.parts.crew.cleared = (slot, who) => this.fightFx.clear(slot, who);
        this.thrown = new Thrown({ movers: this.parts.hurlMovers, swarm: this.parts.hurls, throwing: this.fightFx.throwing, street: this });
    }

    /** A body the shot has hit begins to dissolve, as its own cubes were drawn. */
    private take = (id: number, at: Vec3Tuple, slot: number, who?: CrewWho) =>
        (who ? this.parts.crewDissolve[who] : this.parts.dissolve).begin(id, at, this.people.bodiesOf([slot])?.matrices);

    /** The street's cubes as drawn (not the way in, which is drawn only on the way). */
    solids = () => [this.cubes.street];

    /** Its skins, turned, built and undone with the city's. */
    skins = (): LatticeSkin[] => [
        this.parts.skin,
        this.parts.approach,
        this.parts.passengers.skin,
        this.parts.cars.skin,
        this.parts.crowd.skin,
        this.parts.regulars.skin,
        this.parts.chasers.skin,
        this.parts.life.skin,
        this.parts.moments.skin,
        this.parts.plunge.skin
    ];

    private showApproach = () => {
        const on = this.shown && ON_THE_WAY.includes(this.at);
        this.parts.approach.setActive(on);
        this.parts.cars.skin.setActive(on);
        this.parts.holograms.setActive(on);
    };

    /** How far into the world's build it is, for what the page places itself (the glass). */
    private building: number | undefined;
    private builtRound: Vec3Tuple = [0, 0, 0];

    build = (elapsed: number | undefined, focus: Vec3Tuple) => {
        this.building = elapsed;
        this.builtRound = focus;
    };

    /** Seconds since the world's build reached `at` (negative: not yet; endless once built). */
    private sinceBuilt = (at: Vec3Tuple) => (this.building === undefined ? Infinity : this.building - builtAt(this.builtRound, at) - BUILD.pop);

    /** The screens: coming on as they are built, then all turning to you once the street stares. */
    private watchScreens = (dt: number, tick: (clock: number | undefined) => number | undefined) => {
        const staring = WATCHING.includes(this.at ?? '') || this.alive !== undefined;
        this.onYou = staring ? (tick(this.onYou) ?? 0) : undefined;
        this.parts.screens.set((i) => {
            const { at } = this.wallScreens[i];
            const lit = ignite(this.sinceBuilt(at), this.steadyLight);
            const on = this.fallen(at) ? 0 : lit.high;
            return screenState(i, on, this.onYou, this.alive, this.steadyLight);
        });
        this.parts.screens.update(dt);
    };

    /** The arcade's doors, as far shut as they are; nothing once their stretch has fallen. */
    private slideDoors = (dt: number) => {
        const built = this.building === undefined ? undefined : { elapsed: this.building, focus: this.builtRound };
        const gone = this.fallen(STREET_FRAME.at([0, FLOOR + ARCADE.door.high / 2, ARCADE.s]));
        this.parts.doorGlass.place(arcadeDoors(gone ? 0 : this.shut.value, built, this.doorData));
        this.parts.doorGlass.update(dt);
    };

    /** How lit you are by the tunnel's lamps, riding through it (none otherwise). */
    private tunnelLight = () => {
        const { run, offset } = this.train;
        return run === 'riding' && offset !== undefined ? tunnelLightAt(offset, this.time) : undefined;
    };

    /** The clock those who stay put shift by: stopped when less motion is asked for. */
    idle = () => (this.steadyLight ? 0 : this.time);

    /** The people aboard while it is your train, and the glass in its windows while it is whole. */
    private ride = (dt: number) => {
        const { run, offset } = this.train;
        const yours = run === 'riding' || run === 'standing' || run === 'departing';
        this.parts.passengers.skin.setActive(this.shown && yours);
        this.parts.glass.setActive(this.shown && offset !== undefined && (run !== 'wrecking' || this.train.left === undefined));
        // the town and its cars are laid down ahead of you as you ride into them
        const front = run === 'riding' && offset !== undefined ? CARRIAGE[0] + offset - STOP : undefined;
        this.parts.approach.setFront(front);
        this.parts.cars.skin.setFront(front);
        this.parts.passengers.skin.setTrain(offset === undefined ? undefined : -offset);
        const light = this.tunnelLight();
        this.parts.passengers.skin.setTunnel(light);
        this.parts.glass.place(paneMatrices(this.panes, offset, this.building, this.train.doors, this.paneData, this.train.glass), light === undefined ? 1 : 0.06 + 1.6 * light);
        const rocking = run === 'riding' && !this.steadyLight ? rockAt(this.train.clock).side : 0;
        this.parts.passengers.update(dt, passengerStances(STREET_FRAME, this.idle(), rocking / ROCK.side));
        this.parts.glass.update(dt);
        this.parts.cars.update(dt);
        this.parts.holograms.power((i) => sinceLaid(this.townAds[i], front), this.steadyLight);
        this.parts.holograms.update(dt);
    };

    /** While you ride in: how far the city has got, to be watched from here. */
    staging = () => (this.at === 'ride' ? rideStaging(this.train.clock) : undefined);

    air = () => rideAir(this.train.run, this.train.offset);

    /** Seconds since what is in the dark alley was last heard. */
    private unheard: number = LURK.again;

    /** Whether it makes itself heard this frame: you are on the street, by its mouth. */
    lurking = (delta: number) => {
        this.unheard += delta;
        const on = this.shown && this.train.run !== 'riding' && Math.abs(this.aside) <= HALF;
        if (!on || !lurks(this.along, this.unheard)) return false;
        this.unheard = 0;
        return true;
    };

    /** Thinner banks too while you ride in the open. */
    banks = () => (this.air() === undefined ? undefined : RIDE_BANKS);

    setActive = (active: boolean) => {
        this.shown = active;
        this.showApproach();
        this.parts.skin.setActive(active);
        this.parts.crowd.skin.setActive(active);
        this.parts.regulars.skin.setActive(active);
        this.parts.chasers.skin.setActive(active && this.pack.running);
        this.parts.life.skin.setActive(active);
        this.parts.adverts.setActive(active);
        this.parts.screens.setActive(active);
        for (const vent of this.parts.vents) vent.setActive(active);
        this.parts.neon.setActive(active);
        this.parts.rift.setActive(active);
        this.parts.throat.setActive(active);
        for (const steam of [this.parts.steam, this.parts.crema, ...this.parts.cups]) steam.setActive(active);
        this.parts.doorGlass.setActive(active);
    };

    /** The opening is at `beat`: its doors shut, its camera turns, its signs change, as by then. */
    beat = (beat: string | undefined) => {
        this.pack.loose();
        this.at = beat;
        this.stared = WATCHING.includes(beat ?? '') ? (this.stared ?? 0) : undefined;
        this.showApproach();
        this.train.beat(beat);
        this.marks = marksAt(beat);
        // a world built late, or a fresh visit: as it is by now, with nothing to watch happen
        if (!this.marks.watched) this.watched.value = 0;
        this.wake();
    };

    /** Calm, turning or angry: the city follows it too (the opening over, the street has gone). */
    mood = (mood: Mood) => {
        this.turned = mood;
        this.wake();
    };

    /** The turned as processes, as they are now. */
    /**
     * The chase's moments, on the wall's clock (never slowed): which is playing, its movers drawn
     * from where it began, the rest hidden.
     */
    spectate = (wall: number) => {
        const clock = this.momentClock;
        if (clock.beat !== this.at) [clock.beat, clock.seconds, this.engaged] = [this.at, 0, 0];
        clock.seconds += wall;
        this.thrown.fly(wall);
        // never over a fight: whatever would play while one is on is left unplayed
        this.moment = this.shown && !this.engaged ? spectacleAt(this.at, clock.seconds) : undefined;
        this.burst(clock.seconds);
        const on = this.moment;
        this.parts.moments.skin.setActive(!!on);
        if (!on) return;
        this.parts.moments.seek(on.t);
        this.parts.moments.update(0, (mover) => !this.momentMovers.some((m) => m.mover === mover && m.index === SPECTACLES.indexOf(on.spectacle)));
    };

    /** The fall's platforms and portals, as they are `t` seconds into the beat `fall`: those not yet or no longer there hidden. */
    private plunging = () => {
        const t = this.falling;
        const on = this.shown && t !== undefined;
        this.parts.plunge.skin.setActive(on);
        if (!on) return;
        this.parts.plunge.seek(t);
        const gone = new Set(
            this.stageList
                .filter((s) => {
                    if (t < s.from || t > s.to) return true;
                    return s.kind === 'portal' && (friendlyAt(s.part, t)?.open ?? 0) < 0.2;
                })
                .map((s) => s.mover)
        );
        this.parts.plunge.update(0, (mover) => gone.has(mover));
    };

    /** Which mouths have broken out, `seconds` into this beat (whole at once under reduced motion). */
    private burst = (seconds: number) => {
        // the climb and the first roof are still: the street's one mouth is behind, nothing else has burst
        if (quietAt(this.at, this.pit)) return this.parts.skin.setBurst(1, LONG_AGO);
        const [mouth, ago] = burstAt(({ beat, after }) => {
            const t = beat === 'chase5' ? this.pit : seconds;
            if (beat === this.at) return t === undefined ? undefined : t - after;
            return since(beat, this.at, this.turned) === undefined ? undefined : LONG_AGO;
        });
        this.parts.skin.setBurst(mouth, this.steadyLight ? LONG_AGO : ago);
    };

    /**
     * The mouth breaking out (`maw`: the visor tries to lock on it), before any other moment, or the moment playing:
     * where the eyes would go for it, and how long it has left (none: neither is).
     */
    sight = () => {
        const maw = this.shown && !quietAt(this.at, this.pit) ? mouthSeen(this.at, this.at === 'chase5' ? this.pit! : this.momentClock.seconds) : undefined;
        if (maw) return { at: streetPoint(maw.at[2], maw.at[0], maw.at[1]), left: maw.left, t: maw.t, maw: true };
        // in the wreck: the car's end going over, then the car falling away behind you
        if (this.train.looking) return this.train.looking;
        // the first legs run with the eyes ahead: what happens is seen, but the head is not flicked to it
        const on = STEADY_LEGS.includes(this.at ?? '') ? undefined : this.moment;
        return on && { at: focusOf(on.spectacle, on.t), left: on.spectacle.seconds - on.t, t: on.t };
    };

    /** How much of your signal is lost (0 to 1): the picture tears the more. */
    strain = (lost: number) => void (this.strained = lost);
    private strained = 0;

    /** You leap onto the flat car's glass roof: the one that follows pounces after a moment. */
    landOn = () => this.train.land();

    /** The glass gives way under you: you drop into the car, and when you are up it slides back. */
    board = () => this.train.board();

    /** You leap off the wrecked car's back end: the eyes look back at it (`sight`). */
    leaveCar = () => this.train.leave();

    /** Where the pack ride the car while it falls away behind you, as the head looks back at it (nothing: they do not). */
    carRiders = (): Vec3Tuple[] | undefined =>
        this.train.riding
            ? RIDERS.spots.map(({ along, side }) => onFallingCar(streetPoint(RAIL.s + side, WRECK.pivot - along, TRAIN_FLOOR + 1), this.train.tilt, this.train.slid))
            : undefined;

    /** The aisle's fights have moved on (`TrainRun.fight`). */
    carFight = (stage: AisleStage) => this.train.fight(stage);

    /** The processes as they are now. */
    husks = (list: readonly Husk[]) => this.fightFx.husks(list);

    /** Those that may be killed, each where it is drawn: the nearest first, the pack before the rest. */
    targets = () => this.fightFx.targets(this.eye);

    /** Where the first walk's man is while he looks at you (none: not seen). */
    manAt = (shown?: boolean) => this.people.manAt(shown);

    /** Something done in the opening: caught in the chase; in the fall, an attack dodged or landed. */
    acted = (deed: Deed) => this.people.acted(deed);

    /**
     * Each clock as it should be by now: one already running keeps its own pace; one that began
     * before this world heard of it is long done; a fresh visit stops them all.
     */
    private wake = () => {
        // clocks set by a beat run on at their own pace; ones set only by the mood (no beat yet,
        // or the opening over) are whatever the mood says
        const keep = this.paced && this.at !== undefined;
        this.paced = this.at !== undefined;
        const clock = (now: number | undefined, from: string) => {
            const by = since(from, this.at, this.turned);
            return by === undefined ? undefined : keep ? (now ?? by) : by;
        };
        this.alive = clock(this.alive, 'seen');
        this.falls = STRETCHES.map((stretch, i) => clock(this.falls[i], stretch.at));
        this.shutter = clock(this.shutter, 'cliff');
        this.span = clock(this.span, 'chase6');
        // the quarter waits for the second roof: it begins once you land on it (`update`), or as the later legs say
        this.pit = this.at === 'chase5' ? (keep ? this.pit : undefined) : clock(this.pit, 'chase5');
        this.ledge = clock(this.ledge, 'chase7');
        this.turning = clock(this.turning, 'turned');
        this.falling = clock(this.falling, 'fall');
        this.opened = clock(this.opened, 'through');
        if (this.falling === undefined) this.outcomes = [];
    };

    /**
     * The fall's stream: the swirl round you (its motion frozen under reduced motion) and
     * the city's bodies falling with you; nothing outside the fall.
     */
    private fallStream = () => {
        const t = this.falling;
        if (t === undefined) return this.parts.debris.place(glassShards(this.train.broke));
        const frozen = this.steadyLight ? (legAt(t)?.from ?? 0) : t;
        this.parts.debris.place([...fallingDebris(t, frozen), ...fallingBodies(t), ...attackCompanions(t)]);
    };

    /** The one pouncing on you, about its middle (nothing: none is). */
    pouncer = () => this.people.pouncer();

    /** The first of those after you, about its middle (nothing: none are). */
    chaser = () => this.people.chaser();

    /**
     * The shutter's clock as the shader has it: its own while it gives way, held at `SHUTTER.cap`
     * while you wait to go in, then the fall's, so the building waits for you to run the alley.
     */
    private shutterMark = (): number | undefined => {
        if (this.shutter === undefined) return undefined;
        if (this.falling !== undefined) return SHUTTER.cap + this.falling;
        return Math.min(this.shutter, SHUTTER.cap);
    };

    /** No sky in the fall: only the dark behind the maw and what falls with you. */
    noSky = () => this.shown && this.falling !== undefined;

    /** The sky stays once the street begins to fall away, but below the horizon is a chasm (owner, 2026-12-26). */
    chasm = () => this.shown && this.falling === undefined && behindGone(this.falls);

    /** Where the eyes are, in the world. */
    seenFrom = (eye: Vec3Tuple, target?: Vec3Tuple) => {
        this.eye = eye;
        this.gaze = target;
        if (target) this.pack.watch(eye, target);
        const [x, , z] = eye;
        const [ox, oz, ax, az] = this.line;
        this.along = (x - ox) * ax + (z - oz) * az;
        this.aside = (x - ox) * -az + (z - oz) * ax;
    };

    /** No rain inside: the train, the row's buildings, under the shopping street's glass (else the arcade's). */
    roof = () => {
        if (!this.shown) return undefined;
        // nor inside the train while you are on it
        const { run, offset } = this.train;
        if ((run === 'riding' || run === 'standing') && offset !== undefined && ON_THE_WAY.includes(this.at)) return trainRoofAt(offset);
        const [u, , s] = gridOf(this.eye);
        if (inRow(u, s)) return rowRoof();
        return this.aside < QUARTER.u1 ? shotengaiRoof() : undefined;
    };

    /** Where no sea is drawn under it: the street stands over the dark (a ledge all along). */
    hole = () => (this.shown ? hole() : undefined);

    /** The first walk's alleys as it has them this frame (`Walk.view`). */
    walking = (view: WalkSeen, typing: boolean) => void ([this.walk, this.typing] = [view, typing]);

    /** Whether one of the arcade people is glitching in sight now. */
    glitching = () => this.looks.view().tear > 0;

    /** What WINSLOW says of the first of the arcade people to look at you, when it is time. */
    remarked = () => this.looks.takeLine();

    /** The looks go on: whoever of the arcade people is in view may turn to you, off the walk's stops and the street's own beat. */
    private looking = (dt: number) =>
        this.looks.tick({ dt, allowed: this.shown && looksAllowed(this.at, this.walk), options: lookersAt(this.eye, this.gaze), typing: this.typing });

    /** What a skin is told of the city's state: the doors, the watching, the waking, the shutter, and (the first stretch falls on the city's own clock) the rest of the falls. */
    private tellMarks = (skin: Pick<LatticeSkin, 'setMarks'>) =>
        skin.setMarks(
            [this.shut.value, this.watched.value, this.alive ?? -1, this.shutterMark() ?? -1],
            this.falls.slice(1).map((f) => f ?? -1),
            this.line
        );

    update = (dt: number) => {
        this.time += dt;
        this.shut.toward(doorsShut(this.at, this.along), dt);
        this.watched.toward(this.marks.watched, dt);
        const tick = (clock: number | undefined) => (clock === undefined ? undefined : clock + dt);
        this.alive = tick(this.alive);
        this.falls = this.falls.map(tick);
        this.shutter = tick(this.shutter);
        this.span = tick(this.span);
        this.pit = tick(this.pit);
        if (this.at === 'chase5' && this.pit === undefined && landedOnSecond(this.aside, this.along)) this.pit = 0;
        this.ledge = tick(this.ledge);
        this.falling = tick(this.falling);
        this.opened = tick(this.opened);
        this.stared = tick(this.stared);
        this.turning = tick(this.turning);
        this.train.step(dt);
        this.tellMarks(this.parts.skin);
        this.looking(dt);
        this.fallStream();
        this.plunging();
        const { lash, hurl } = attacksAt(this.falling, this.outcomes);
        this.parts.skin.setStrike(lash, hurl, this.train.doors);
        this.slideDoors(dt);
        const open = riftOpen(this.opened);
        for (const { skin } of [this.parts, this.parts.regulars, this.parts.chasers]) skin.setRift(open, riftAt(), riftForm(open) * 1.4);
        this.parts.rift.update(dt, open);
        this.parts.throat.update(this.steadyLight ? 0 : dt, this.shutterMark());
        // carried along `u`; the cube's own x axis (which the shader carries it on) runs the other way
        const offset = this.train.offset;
        this.parts.skin.setTrain(offset === undefined ? undefined : -offset);
        // riding in through the tunnel: its lamps flash by
        this.parts.skin.setTunnel(this.tunnelLight());
        this.parts.skin.setWreck(this.span === undefined ? -1 : this.span - SPAN.after, this.train.tilt, [WRECK.pivot, TRAIN_FLOOR], this.train.slid, this.train.broke);
        this.parts.skin.setPit(this.pit, this.ledge);
        this.parts.lamps.light({
            time: this.time,
            along: this.along,
            aside: this.aside,
            floor: FLOOR,
            train: this.train.offset,
            passing: flyingLights(this.flyers, this.time, streetPoint(this.along, this.aside, FLOOR + 8)),
            open: this.air() !== undefined,
            lanes: this.walk.lamps
        });
        // the city breaking tears the picture; the more of your signal it has, the more
        const tearing = tearOf(!this.steadyLight && this.alive !== undefined, this.strained);
        this.parts.skin.setTear(tearing);
        for (const { skin } of [this.parts.crowd, this.parts.regulars, this.parts.chasers, this.parts.life]) skin.setTear(tearing);
        for (const { skin } of [this.parts.crowd, this.parts.regulars, this.parts.chasers, this.parts.life]) this.tellMarks(skin);
        this.folk.watch(WATCHING.includes(this.at ?? '') ? { s: this.along, u: this.aside, lunge: CHASED.includes(this.at!) } : undefined);
        this.folk.step(dt);
        this.parts.regulars.update(dt, this.people.regularStances());
        this.parts.crowd.update(dt, this.people.crowdStances());
        this.people.chase(dt);
        this.fightFx.step(dt);
        this.parts.crew.step(dt, { eye: this.eye, gaze: this.gaze, shown: this.shown, at: this.at, thrown: this.thrown.at(), bodies: this.fightFx.clearable() });
        this.parts.rising.step(dt, this.chasm(), this.steadyLight, this.fallen);
        for (const taken of [this.parts.dissolve, ...Object.values(this.parts.crewDissolve)]) taken.step(dt);
        this.parts.pursuer.update(dt, this.shown ? gridOf(this.eye)[2] : undefined);
        // what is up in the air stays; what is on the ground goes with the crowd
        this.parts.life.update(dt, (mover, at) => this.rats.hidden(mover, this.walk, this.parts.life.clock) || (at[1] < LOW && this.people.gone(mover.seed)));
        // its adverts of light go out once the city has woken
        this.parts.adverts.setActive(this.shown && this.alive === undefined);
        this.parts.adverts.power((i) => this.sinceBuilt(this.streetAds[i].at), this.steadyLight);
        this.parts.adverts.update(dt);
        this.watchScreens(dt, tick);
        for (const vent of this.parts.vents) vent.update(dt);
        this.parts.skin.update(dt);
        this.parts.approach.update(dt);
        this.ride(dt);
        // no steam hangs over ground that has gone
        this.parts.steam.setActive(this.shown && !this.fallen(STALL_STEAM.at));
        this.parts.crema.setActive(this.shown && !this.fallen(CAFE_STEAM.at));
        this.parts.cups.forEach((cup, i) => cup.setActive(this.shown && !this.fallen(CUP_STEAM[i].at)));
        for (const steam of [this.parts.steam, this.parts.crema, ...this.parts.cups]) steam.update(dt);
        this.whiff.update(dt);
        this.parts.whiffPlume.setActive(this.shown && this.whiff.live);
        if (this.whiff.live) {
            const [x, y, z] = this.eye;
            this.parts.whiffPlume.place([x, y - WHIFF_BELOW, z], this.whiff.thickness);
            this.parts.whiffPlume.update(dt);
        }
        this.parts.neon.update(dt);
        // lit as the sign is: only while you ride in
        const lit = this.shown && this.train.run === 'riding';
        this.parts.lamps.shine(lit, dt);
    };

    /**
     * Its signs, red as far as the change has reached each; while the world is being built,
     * only those the build has reached.
     */
    signs = (turn: Turn, building: { elapsed: number; focus: Vec3Tuple } | undefined): HungSign[] => {
        // behind the street in the chase (the quarter, the wrecked train), none are in sight;
        // nor from inside the arcade
        if (BEHIND.has(this.at ?? '') || this.along > ARCADE.s) return [];
        const { run, offset } = this.train;
        const aboard = run === 'riding' || run === 'standing';
        // how far the train is from the station: out past the city, the street is not in sight
        const away = aboard ? (offset ?? STOP) - STOP : 0;
        /** Seconds since the build reached a sign. */
        const since = (sign: (typeof SIGNS)[number]) =>
            building ? building.elapsed - (sign.on === 'train' ? trainBuiltAt(YOUR_DOOR, sign.at[1]) : builtAt(building.focus, sign.at)) - BUILD.pop : Infinity;
        return SIGNS.filter(
            (sign) =>
                since(sign) > 0 &&
                // in the tunnel or out past the city, the street's signs are behind walls
                (sign.on === 'train' ? aboard : sign.on === 'ride' ? run === 'riding' : away < SIGHTED) &&
                // one hung in a stretch of the street that has fallen away has gone with it
                !this.fallen(sign.at)
        ).map((sign) => {
            const at: Vec3Tuple = sign.on === 'train' ? carriedAlong(this.line, sign.at, away) : sign.at;
            const hung = { ...sign, at, ...lightOf(sign, this.marks, turn.angerAt(at[0], at[2])) };
            const { glow } = ignite(since(sign), this.steadyLight);
            return glow === 1 ? hung : { ...hung, lit: (hung.lit ?? 1) * glow };
        });
    };

    /** Hang its signs as they are now: those in sight, each facing as it should. */
    hang = (turn: Turn, building: { elapsed: number; focus: Vec3Tuple } | undefined) => {
        const { run, offset } = this.train;
        const heading = (run === 'riding' || run === 'standing') && offset !== undefined ? bendAt(offset - STOP).heading : 0;
        this.parts.neon.show(
            this.signs(turn, building).map((sign) => {
                const own = SIGNS.find((s) => s.id === sign.id);
                const turned = own?.faces === 'across' ? -Math.PI / 2 : 0;
                return neonState(sign, own?.on === 'train' ? heading : turned);
            })
        );
    };

    /** Whether `at` was in a stretch that has fallen, or past the shutter once it has gone. */
    fallen = (at: Vec3Tuple) => fallenAt({ line: this.line, shutter: this.shutterMark(), alive: this.alive, falls: this.falls }, at);
}
