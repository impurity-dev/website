/**
 * One running city, shared by both views of the lab and by the terminal: a pipeline view of
 * how writes travel, and a platform view of how the apps are run. They are two ways of
 * looking at the same engine, so a fault made in one is seen in the other.
 */
import type { AppName } from '#lib/sims/system';
import { alertsFrom, APPS, createCity, type City, type CityFactory, ScenarioRun, SCENARIOS, type Message, type Scripted } from '#lib/sims/system';
import { SimRunner } from '#lib/resume/viz/pipeline/sim-runner';
import { stillShown, type Flight } from './wires';

/** Long enough to have everything running and flowing before anyone looks. */
const WARM_UP = 25_000;
/** Flights kept for drawing, at most. */
const MOST_SHOWN = 500;

/** A message in flight, for drawing. */
export type Shown = Flight & {
    from: string;
    to: string;
    type: Message['type'];
    /** Records it carries, if it carries any. */
    n: number;
};

const SHOWN: ReadonlySet<Message['type']> = new Set(['produce', 'records', 'apply', 'ship', 'beat', 'orders', 'raft']);

export type Incident = { start: number; end?: number; causes: string[] };

export type LabSessionProps = {
    seed?: number;
    /** Makes the lab's city, on start and on every reset. */
    cities?: CityFactory;
    /** Starts a scenario's run; a test hands in one that records. */
    runs?: ScenarioRuns;
};

export class ScenarioRuns {
    start = (props: ConstructorParameters<typeof ScenarioRun>[0]) => new ScenarioRun(props);
}

export class LabSession extends SimRunner {
    city!: City;
    scenario: ScenarioRun | undefined;
    flights: Shown[] = [];
    readonly incidents: Incident[] = [];
    private clearSince: number | undefined;

    private readonly seed: number;
    private readonly cities: CityFactory;
    private readonly runs: ScenarioRuns;

    constructor(props: LabSessionProps = {}) {
        super();
        const { seed = 11, cities = createCity, runs = new ScenarioRuns() } = props;
        this.runs = runs;
        this.seed = seed;
        this.cities = cities;
        this.reset();
    }

    reset = () => {
        this.city = this.cities({ seed: this.seed });
        this.city.world.network.watch = (p) => {
            const { message } = p;
            if (!SHOWN.has(message.type)) return;
            const n = 'records' in message ? message.records.length : message.type === 'produce' ? 1 : 0;
            this.flights.push({
                from: p.from,
                to: p.to,
                sent: p.sent,
                arrives: p.arrives,
                lost: p.lost,
                type: message.type,
                n
            });
            if (this.flights.length > MOST_SHOWN) this.flights.splice(0, this.flights.length - MOST_SHOWN);
        };
        this.city.run(WARM_UP);
        // the charts start from a running city, not from switching it on
        this.city.history.length = 0;
        this.city.serving.history.length = 0;
        this.flights = [];
        this.incidents.length = 0;
        this.scenario = undefined;
        this.changed();
    };

    advance = (ms: number) => {
        this.city.run(ms);
        this.scenario?.tick();
        const now = this.city.now;
        this.flights = this.flights.filter((f) => stillShown(f, now));
        this.watchIncidents(now);
    };

    /** Time each incident, from the first alert to recovery. */
    private watchIncidents = (now: number) => {
        const alerts = this.city.alerts;
        const open = this.incidents.at(-1);
        if (alerts.length) {
            this.clearSince = undefined;
            const causes = alerts.map((a) => a.text);
            if (open && open.end === undefined) {
                for (const c of causes) if (!open.causes.includes(c)) open.causes.push(c);
            } else {
                this.incidents.push({ start: now, causes });
                if (this.incidents.length > 20) this.incidents.shift();
            }
        } else if (open && open.end === undefined) {
            this.clearSince ??= now;
            // recovered once nothing has fired for a few seconds
            if (now - this.clearSince > 3000) open.end = this.clearSince;
        }
    };

    /** Play a scenario from a healthy city, so what is seen is the scenario's doing. */
    play = (id: string) => {
        const scenario = SCENARIOS.find((s) => s.id === id);
        if (!scenario) return false;
        this.mend();
        this.paused = false;
        this.scenario = this.runs.start({ scenario, world: this.city });
        this.changed();
        return true;
    };

    repair = () => {
        this.scenario = undefined;
        this.mend();
        this.changed();
    };

    /** Undo every fault, including a bad release and damage done with a safeguard off. */
    private mend = () => {
        const { city } = this;
        city.world.repair();
        city.splitRegions(false);
        city.env.safeguards.idempotency = true;
        city.env.safeguards.ordering = true;
        city.env.load.set('web', 24);
        city.env.load.set('api', 16);
        city.workload.rate = 20;
        city.workload.poison = 0;
        city.workload.skew = 0;
        // these need a control leader, which a city that has just been mended takes a while to elect
        const settle = () => {
            for (const app of city.fleet?.apps.values() ?? []) {
                if (city.env.broken.has(`${app.name}/${app.version}`) && app.previous) city.release(app.name, app.previous);
            }
            for (const [id, node] of city.controlView()?.orchestrator.nodes ?? []) if (node.cordoned) city.cordon(id, false);
        };
        settle();
        for (const later of [3000, 9000]) city.world.at(city.now + later, settle);
        const broken = city.env.safety.broken;
        if (['applied-once', 'monotonic', 'complete', 'converge'].some((k) => broken.has(k as never))) city.rebuild();
    };

    /** A machine by name; `leader` is whichever control machine leads now. */
    resolve = (name: string): string | undefined => {
        const wanted = name.toLowerCase();
        if (wanted === 'leader') return this.city.controlLeader()?.self;
        return this.city.world.machines.find((id) => id === wanted);
    };

    /** The next version number for an app: releases only move forward. */
    nextVersion = (app: AppName) => {
        const held = this.city.fleet?.apps.find(app) ?? APPS.find((a) => a.name === app);
        const number = (v: string | undefined) => Number(v?.slice(1) ?? 0);
        return `v${Math.max(number(held?.version), number(held?.previous)) + 1}`;
    };

    /** Roll out a new version; a bad one crashes on start. */
    release = (app: AppName, bad = false) => {
        const version = this.nextVersion(app);
        if (bad) this.city.env.broken.add(`${app}/${version}`);
        const said = this.city.release(app, version);
        this.changed();
        return said.ok ? version : undefined;
    };

    rollback = (app: AppName) => {
        const previous = this.city.fleet?.apps.find(app)?.previous;
        if (!previous) return undefined;
        const said = this.city.release(app, previous);
        this.changed();
        return said.ok ? previous : undefined;
    };

    scale = (app: AppName, replicas: number) => {
        const said = this.city.scale(app, replicas);
        this.changed();
        return said.ok;
    };

    get playing(): Scripted<City> | undefined {
        return this.scenario && !this.scenario.done ? this.scenario.scenario : undefined;
    }

    /** The alerts raised now, as lines. */
    get symptoms() {
        return alertsFrom(this.city.history).map((a) => a.text);
    }
}
