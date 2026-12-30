import type { LatticeSkin } from '#lib/engine/voxels/lattice/lattice-skin';
import { type Rgb } from '#lib/content/locations';
import type { DoorLight } from './door-light';
import { BUILDINGS, PLACES, type Street } from '#lib/visit/city/metropolis/nav/plan';
import { DOORS, doorMouth } from '#lib/visit/city/metropolis/nav/portals';
import type { Cell } from '#lib/engine/voxels/lattice/lattice';
import { exposure, WATCH_GLOW, watchedCells } from '#lib/visit/city/metropolis/look/exposure';
import { distanceAlong, riseEvents, rising, risenCells, stepRise, type Rose } from './terrain';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { OURS } from '#lib/engine/effects/turn';
import { BUILDINGS as SECTION_BUILDINGS, type WardId } from '#lib/sims/topology';
import { wardsNear } from '#lib/visit/city/metropolis/nav/near';
import { pulseHeat, pulsePower, wayPower } from '#lib/visit/city/metropolis/wards/streets';
import { POD_STRIDE, podWanted, ringWanted, SIGN_SLOT } from './pods';
import { allLotCells, lotTargets } from '#lib/visit/city/metropolis/nav/slots';
import { type Roof } from '#lib/visit/city/metropolis/weather/rain';
import { CITY_WAYS, type CityWay } from '#lib/visit/city/metropolis/nav/nav';
import type { CityRealm } from '#lib/visit/city/metropolis/metropolis';
import type { District } from './district';

/** How fast a pod's light changes with its machine's state (seconds). */
const POD_EASE = 0.35;
/** How fast a lot of keys crosses between the shards (seconds). */
const LOT_EASE = 0.6;
/** Records the other region may be behind by before its pod looks uneasy. */
const MIRROR_BEHIND = 80;
const REACH_LAG = 0.18;
/** The sections a door opens to, and where each door's mouth is (both fixed, so made once). */
const SECTIONS = Object.keys(SECTION_BUILDINGS);
const MOUTH_AT = DOORS.map((section) => doorMouth(section));

type CitySystemsProps = { host: CityRealm };

/** What the city does each frame, system by system (the realm owns the parts they act on). */
export class CitySystems {
    constructor(private readonly props: CitySystemsProps) {
        const { ways } = props.host;
        this.wayList = CITY_WAYS.map((id) => ({ id, way: ways[id], before: new Float32Array(ways[id].rise.length) }));
    }

    private get host() {
        return this.props.host;
    }

    /** The ways, each with the buffer its rise is copied to before it moves (made once). */
    readonly wayList: { id: CityWay; way: CityRealm['ways'][CityWay]; before: Float32Array }[];

    /** What the doors' mouths are lit with, rewritten every frame. */
    private readonly doorTints: [number, number, number, number][] = DOORS.map(() => [0, 0, 0, 0]);

    /** The skins that turn with the city, listed once they are all built. */
    private turnSkins: readonly LatticeSkin[] | undefined;

    /** For each street, the machines of the caches at its ends: a hot key there thickens its pulses. */
    private cachesOf: string[][] = [];

    /**
     * Register everything the city does each frame, in the order it must: the world's own state
     * first, then the visitor and what follows them, then each skin and effect, then what is told
     * of the machines. A skin or effect adds itself here; nothing else lists them.
     */
    register = () => {
        const { add } = this.host.list;
        let order = 0;
        const system = (name: string, run: (dt: number) => void) => add(name, run, order++);
        const storm = () => this.host.storm;
        this.cachesOf = this.host.parts.streets.map(({ street }) =>
            BUILDINGS.filter((b) => b.service === 'cache' && (b.ward === street.from || b.ward === street.to)).map((b) => b.machine)
        );

        system('engine', (dt) => this.host.engine.step(dt));
        system('visitor', this.host.rigging.follow);
        system('ways', this.stepWay);
        system('reach', this.easeReach);
        system('doorLight', () => {
            const light = this.doorLight();
            this.host.parts.ocean.setLight(light);
            this.host.parts.citadel.setLight(light);
        });
        system('hang', () => {
            const near = wardsNear(this.host.here);
            for (const d of this.host.districts) if (near.has(d.ward)) d.hang?.(this.host.turn, this.host.construction.building);
        });
        system('ocean', (dt) => this.host.parts.ocean.update(dt, storm()));
        system('citadel', (dt) => this.host.parts.citadel.update(dt, storm()));
        system('spray', (dt) => this.host.parts.spray.update(dt, storm()));
        system('rain', (dt) => this.host.parts.rain.update(dt, storm()));
        system('lattice', (dt) => this.host.parts.lattice.update(dt));
        system('wild', (dt) => this.host.parts.wild.update(dt));
        system('colossi', (dt) => this.host.parts.colossi.update(dt));
        system('portals', (dt) => this.host.parts.portals.update(dt));
        system('mouths', this.lightMouths);
        system('pods', (dt) => this.host.parts.pods.update(dt));
        system('lanterns', this.host.parts.atmosphere.lightLanterns);
        system('causeway', (dt) => this.host.parts.causeway.update(dt));
        system('paths', (dt) => this.host.parts.paths.update(dt));
        system('watched', this.markStretch);
        system('lots', (dt) => this.host.parts.lots.update(dt));
        system('lotMoves', this.showLots);
        system('cover', (dt) => this.host.parts.cover.update(dt));
        system('life', this.host.enliven);
        system('told', this.host.drawTold);
        system('towns', (dt) => this.host.parts.towns.forEach((t) => t.skin.update(dt)));
        system('ground', (dt) => this.host.parts.ground.update(dt));
        system('districts', (dt) => this.host.districts.forEach((d) => d.update(dt)));
        system('shelter', this.shelter);
        system('turn', this.turnTheSkins);
        system('fog', () => this.host.parts.atmosphere.tintFog(this.host.active));
        system('roads', (dt) => this.host.parts.roads.forEach(({ skin }) => skin.update(dt)));
        system('portalTints', this.tintPortals);
        system('cull', () => this.cull());
        system('pulses', (dt) => this.host.parts.streets.forEach(({ pulses }) => !this.host.far.has(pulses) && pulses.update(dt)));
        system('clock', (dt) => (this.host.clock += dt));
        system('podStates', this.showPods);
        system('pulsePower', this.powerPulses);
        system('roadPower', this.powerRoads);
    };

    /** The section being reached for lights up. */
    private easeReach = (dt: number) => {
        const a = 1 - Math.exp(-dt / REACH_LAG);
        for (const section of SECTIONS) {
            const target = this.host.eyes.aimed?.to === section ? this.host.eyes.aimed.strength : 0;
            const before = this.host.reach.get(section);
            this.host.reach.set(section, Math.abs(target - before) < 0.002 ? target : before + (target - before) * a);
        }
    };

    /** Dark while a door's machine is down; brighter as it is reached for. */
    private lightMouths = (dt: number) => {
        DOORS.forEach((section, i) => {
            const up = this.host.engine.isUp(SECTION_BUILDINGS[section].machine);
            const power = up ? 0.75 + this.host.reach.get(section) * 0.5 : 0;
            this.host.parts.mouths[i].update(dt, power * this.host.construction.solid(MOUTH_AT[i]));
        });
    };

    /** Under a district's roof there is no rain, and the sea has a hole where it says. */
    private shelter = () => {
        let roof: Roof | undefined;
        let hole: ReturnType<NonNullable<District['hole']>>;
        let sheltered = false;
        for (const d of this.host.districts) {
            sheltered ||= !!d.indoors?.();
            roof ||= d.roof?.();
            hole ||= d.hole?.();
        }
        this.host.sheltered = sheltered;
        this.host.parts.rain.setRoof(roof);
        this.host.parts.ocean.setHole(hole);
    };

    private turnTheSkins = (dt: number) => {
        this.host.turn.step(dt);
        this.turnSkins ??= this.host.skins();
        for (const skin of this.turnSkins) skin.setTurn(this.host.turn);
        this.host.parts.ocean.setTurn(this.host.turn);
    };

    private tintPortals = () => {
        const [r, g, b] = OURS;
        DOORS.forEach((section, i) => {
            const up = this.host.engine.isUp(SECTION_BUILDINGS[section].machine);
            const tint = this.doorTints[i];
            [tint[0], tint[1], tint[2], tint[3]] = [r, g, b, up ? this.host.reach.get(section) : -0.8];
        });
        this.host.parts.portals.setTints(this.doorTints);
    };

    /** Each street's pulses, by how much runs along it and how well it fares. */
    private powerPulses = () => {
        const { city } = this.host.engine;
        let lag = 0;
        for (const id of city.of('graph')) lag = Math.max(lag, city.lag(id));
        this.host.parts.streets.forEach(({ street, pulses }, i) => {
            const [a, b] = [street.from, street.to];
            const rate = city.telemetry.rate(a, b, city.now);
            const cut = street.kind === 'bridge' && this.host.engine.bridgeCut;
            const canal = street.kind === 'canal' || street.kind === 'outbox';
            const signalled =
                !!this.host.signalled && ((a === this.host.signalled.from && b === this.host.signalled.to) || (a === this.host.signalled.to && b === this.host.signalled.from));
            const failures = city.telemetry.failures(a, b, city.now);
            // a hot key at a cache thickens the pulses of the ways that reach its ward
            let hot = 0;
            if (!this.host.calmed) for (const machine of this.cachesOf[i]) hot = Math.max(hot, this.host.engine.vitals.hotKey(machine));
            pulses.setPower(
                pulsePower({
                    alive: !cut && this.streetAlive(street),
                    heat: pulseHeat({ rate, failures, lag: canal ? lag : 0, hot }),
                    signalled,
                    time: this.host.clock
                })
            );
        });
    };

    private powerRoads = () => {
        const { city } = this.host.engine;
        for (const { street, skin } of this.host.parts.roads) {
            const rate = city.telemetry.rate(street.from, street.to, city.now);
            skin.setPower(
                wayPower({
                    alive: this.streetAlive(street),
                    cut: street.kind === 'bridge' && this.host.engine.bridgeCut,
                    rate
                })
            );
        }
    };

    /** Draw only what is near the camera's ward: its pulses. */
    private cull = () => {
        const near = wardsNear(this.host.here);
        const key = [...near].sort().join();
        if (key === this.host.near) return;
        this.host.near = key;
        // the wreckage is only there to hide behind on the way in
        this.host.showOurs();
        for (const d of this.host.districts) d.setActive(this.host.active && near.has(d.ward));
        const wanted = (skin: LatticeSkin, ...wards: WardId[]) => {
            const drawn = wards.some((w) => near.has(w));
            if (drawn === !this.host.far.has(skin)) return;
            if (drawn) this.host.far.delete(skin);
            else this.host.far.add(skin);
            skin.setActive(drawn && this.host.active && this.host.standing.is('necropolis'));
        };
        for (const { street, pulses } of this.host.parts.streets) wanted(pulses, street.from, street.to);
    };

    /** What each pod shows: how its machine is doing, its heartbeat, its job, and how busy it is. */
    private showPods = (dt: number) => {
        const ease = 1 - Math.exp(-dt / POD_EASE);
        const { city } = this.host.engine;
        const nodes = city.controlView()?.orchestrator.nodes;
        const { vitals: signs } = this.host.engine;
        BUILDINGS.forEach((building, i) => {
            const { machine, ward } = building;
            const behind = building.service === 'mirror' && city.lag(machine) > MIRROR_BEHIND;
            const wanted = podWanted({
                up: this.host.engine.isUp(machine),
                slow: this.host.engine.isSlow(machine) || behind,
                cordoned: city.isCordoned(machine),
                unheard: !!nodes && nodes.get(machine)?.ready === false,
                lit: this.lit(ward),
                leads: this.host.engine.isLeader(machine),
                sinceBeat: city.sinceBeat(machine),
                job: city.jobOn(machine)?.progress ?? 0,
                load: city.telemetry.load(machine, city.now),
                hot: this.host.calmed ? 0 : signs.hotKey(machine),
                crowned: this.host.calmed ? 0 : signs.crowned(machine)
            });
            this.tell(i, wanted, ease);
        });
        const { term, epoch, led } = signs.control();
        this.tell(SIGN_SLOT, this.host.calmed ? ringWanted({ term: 0, epoch: 0, led: false, flash: 0 }) : ringWanted({ term, epoch, led, flash: signs.newTerm() }), ease);
        this.host.parts.pods.setStates(this.host.podStates);
    };

    /** Set a slot's numbers. A heartbeat, a job's progress and a crown's flash are shown as they are; the rest ease. */
    private tell = (slot: number, wanted: number[], ease: number) =>
        wanted.forEach((target, k) => {
            const at = slot * POD_STRIDE + k;
            this.host.podStates[at] = k === 5 || k === 6 || k === 9 ? target : this.host.podStates[at] + (target - this.host.podStates[at]) * ease;
        });

    /** The lots of slots follow what the control plane has decided about them. */
    private showLots = (dt: number) => {
        const slots = this.host.engine.city.controlView()?.slots;
        if (!slots) return;
        const targets = lotTargets(slots.owners, slots.move);
        const ease = 1 - Math.exp(-dt / LOT_EASE);
        let moved = false;
        targets.forEach((to, i) => {
            const at = this.host.lotAt[i] ?? (this.host.lotAt[i] = [...to] as Vec3Tuple);
            for (let k = 0; k < 3; k++) {
                const next = at[k] + (to[k] - at[k]) * ease;
                if (Math.abs(next - at[k]) > 0.01) moved = true;
                at[k] = Math.abs(to[k] - next) < 0.05 ? to[k] : next;
            }
        });
        if (moved || !this.host.lotsDrawn) {
            this.host.lotsDrawn = true;
            this.host.parts.lots.setCells(allLotCells(this.host.lotAt, slots.owners, slots.move?.slot));
        }
    };

    /** A street is alive while some machine at each end is running. */
    private streetAlive = (street: Street) => {
        const upIn = (id: WardId) => BUILDINGS.some((b) => b.ward === id && this.host.engine.isUp(b.machine));
        const bare = (id: WardId) => !BUILDINGS.some((b) => b.ward === id);
        return (bare(street.from) || upIn(street.from)) && (bare(street.to) || upIn(street.to));
    };

    /** Whether the ward's lights are on in the arrival's staging. */
    lit = (ward: WardId) => {
        if (this.host.staged === undefined) return true;
        const order = PLACES.map((p) => p.id);
        return order.indexOf(ward) < (this.host.staged / 5) * order.length;
    };

    /** The light each section's bay throws on the water, as bright as it is reached for. */
    doorLight = (): DoorLight => ({
        doors: Object.entries(SECTION_BUILDINGS)
            .slice(0, 5)
            .map(([section, b]) => {
                const bay = BUILDINGS.find((x) => x.machine === b.machine)!;
                const [r, g, bl] = OURS;
                const luma = r * 0.2126 + g * 0.7152 + bl * 0.0722;
                const shown = this.lit(bay.ward) && this.host.engine.isUp(bay.machine);
                const k = shown ? ((0.4 + this.host.reach.get(section) * 0.9) * 0.8) / Math.max(luma, 0.35) : 0;
                return { colour: [r * k, g * k, bl * k] as Rgb, x: bay.at[0] - 8, z: bay.at[2] };
            }),
        eye: this.host.parts.watching.eye.lid
    });

    /** The ways that rise: tiles near the visitor stand, the rest lie under the water. */
    stepWay = (dt: number) => {
        const cells: Cell[] = [];
        let heard: Rose | undefined;
        for (const { id, way, before } of this.host.frame.wayList) {
            const state = rising[id];
            // the visitor is only on a way if they are near one of its tiles
            const along = distanceAlong(way.tiles, this.host.body.at);
            const near = way.tiles.some((t) => Math.hypot(t.cell.at[0] - this.host.body.at[0], t.cell.at[2] - this.host.body.at[2]) < 70);
            before.set(way.rise);
            stepRise(way.rise, way.tiles, { ...state, player: near ? along : -1e9 }, dt);
            const rose = riseEvents(id, way.tiles, before, way.rise, this.host.body.at);
            if (rose && (!heard || rose.distance < heard.distance)) heard = rose;
            cells.push(...risenCells(way.tiles, way.rise));
        }
        if (this.host.throttle.allow(dt, !!heard) && heard) {
            this.host.roses.push(heard);
            const still = this.host.props.settings.reducedMotion;
            this.host.parts.spray.splash(heard.at, heard.rise, still);
        }
        this.host.parts.causeway.setCells(cells);
    };

    /** Mark out the stretch being watched, in the colour of what the eye is doing. */
    markStretch = (dt: number) => {
        if (exposure.line !== this.host.marked) {
            this.host.marked = exposure.line;
            this.host.parts.marks.setCells(watchedCells(this.host.marked));
        }
        this.host.parts.marks.setAccent(WATCH_GLOW[exposure.sight]);
        this.host.parts.marks.update(dt);
    };

    /** Run the city's systems, in the order they were registered. */
}
