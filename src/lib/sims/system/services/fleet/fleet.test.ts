import { describe, expect, it } from 'vitest';
import { Tally } from '#lib/core/data/tally';
import { Safety } from '#lib/sims/system/ops/safety';
import type { StateMachineId } from '#lib/sims/topology';
import { APP_NAMES, APPS, Fleet, isAppName, NODE_CPU, type FleetEntry, type Planning, type Worker } from './fleet';

const N1 = 'worker-a-1' as StateMachineId;
const N2 = 'worker-b-1' as StateMachineId;
const ready: Worker = { ready: true, cordoned: false, draining: false };
const nodes = (over: Partial<Record<string, Worker>> = {}) =>
    new Map<StateMachineId, Worker>([
        [N1, over[N1] ?? ready],
        [N2, over[N2] ?? ready]
    ]);
const make = () => {
    const safety = new Safety();
    return { safety, fleet: new Fleet({ safety }) };
};
const planning = (over: Partial<Planning> = {}): Planning => ({
    now: 0,
    random: () => 0.5,
    workers: nodes(),
    silence: () => 0,
    load: new Tally(),
    once: () => true,
    note: () => {},
    ...over
});
const born = (fleet: Fleet, name: string, app = 'web' as const) => fleet.apply({ t: 'inst-new', name, app, version: fleet.apps.find(app)!.version }, nodes());

describe('apps', () => {
    it('names each app once, in the same order as its settings', () => {
        expect(APPS.map((a) => a.name)).toEqual([...APP_NAMES]);
        expect(isAppName('web')).toBe(true);
        expect(isAppName('nginx')).toBe(false);
        expect(isAppName(undefined)).toBe(false);
    });

    it('never asks of an app more ready than it has, and an autoscale range that holds its replicas', () => {
        for (const app of APPS) {
            expect(app.minAvailable).toBeLessThanOrEqual(app.replicas);
            if (app.autoscale) {
                expect(app.autoscale.min).toBeLessThanOrEqual(app.replicas);
                expect(app.autoscale.max).toBeGreaterThanOrEqual(app.replicas);
            }
        }
    });
});

describe('Fleet.apply', () => {
    it('makes an instance once, of the app’s current version only', () => {
        const { fleet } = make();
        born(fleet, 'web-1');
        born(fleet, 'web-1');
        fleet.apply({ t: 'inst-new', name: 'web-2', app: 'web', version: 'v9' }, nodes());

        expect(fleet.of('web').map((i) => i.name)).toEqual(['web-1']);
        expect(fleet.pending).toBe(1);
    });

    it('binds an instance to a ready, uncordoned machine with the room, once', () => {
        const { fleet } = make();
        born(fleet, 'web-1');
        fleet.apply({ t: 'inst-bind', name: 'web-1', node: N1 }, nodes({ [N1]: { ...ready, cordoned: true } }));
        expect(fleet.pending).toBe(1);
        fleet.apply({ t: 'inst-bind', name: 'web-1', node: N1 }, nodes());
        fleet.apply({ t: 'inst-bind', name: 'web-1', node: N2 }, nodes());

        expect(fleet.instances.find('web-1')).toMatchObject({ node: N1, phase: 'Starting' });
        expect(fleet.assigned(N1)).toEqual([{ name: 'web-1', app: 'web', version: 'v1' }]);
    });

    it('promises a machine no more cpu than it has', () => {
        const { fleet, safety } = make();
        const cpu = fleet.apps.find('web')!.cpu;
        const fits = Math.floor(NODE_CPU / cpu);
        for (let i = 0; i <= fits; i++) {
            born(fleet, `web-${i}`);
            fleet.apply({ t: 'inst-bind', name: `web-${i}`, node: N1 }, nodes());
        }

        expect(fleet.cpuUsed(N1)).toBe(fits * cpu);
        expect(fleet.pending).toBe(1);
        expect(safety.broken.has('capacity')).toBe(false);
    });

    it('is ready only on a machine that is ready', () => {
        const { fleet } = make();
        born(fleet, 'web-1');
        fleet.apply({ t: 'inst-bind', name: 'web-1', node: N1 }, nodes());
        const report: FleetEntry = { t: 'inst-state', name: 'web-1', phase: 'Running', ready: true, restarts: 0 };
        fleet.apply(report, nodes({ [N1]: { ...ready, ready: false } }));
        expect(fleet.instances.find('web-1')!.ready).toBe(false);
        fleet.apply(report, nodes());

        expect(fleet.instances.find('web-1')!.ready).toBe(true);
        expect(fleet.readyCount).toBe(1);
    });

    it('marks what ran on a machine not ready when it falls silent, and leaves it when it is heard again', () => {
        const { fleet } = make();
        born(fleet, 'web-1');
        fleet.apply({ t: 'inst-bind', name: 'web-1', node: N1 }, nodes());
        fleet.apply({ t: 'inst-state', name: 'web-1', phase: 'Running', ready: true, restarts: 0 }, nodes());
        fleet.nodeReady(N1, true);
        expect(fleet.readyCount).toBe(1);
        fleet.nodeReady(N1, false);

        expect(fleet.readyCount).toBe(0);
    });

    it('will not drop by plan what would take an app below its minimum, but will when replacing the lost', () => {
        const { fleet } = make();
        const app = fleet.apps.find('web')!;
        const names = Array.from({ length: app.replicas }, (_, i) => `web-${i}`);
        for (const name of names) {
            born(fleet, name);
            fleet.apply({ t: 'inst-bind', name, node: name.endsWith('0') || name.endsWith('1') ? N1 : N2 }, nodes());
            fleet.apply({ t: 'inst-state', name, phase: 'Running', ready: true, restarts: 0 }, nodes());
        }
        for (const name of names.slice(0, 2)) fleet.apply({ t: 'inst-drop', name, planned: true }, nodes());
        expect(fleet.readyOf('web')).toBe(app.minAvailable);
        fleet.apply({ t: 'inst-drop', name: names[2], planned: true }, nodes());
        expect(fleet.readyOf('web')).toBe(app.minAvailable);
        fleet.apply({ t: 'inst-drop', name: names[2], planned: false }, nodes());

        expect(fleet.readyOf('web')).toBe(app.minAvailable - 1);
    });

    it('keeps the previous version when a new one is deployed, and ignores the same one again', () => {
        const { fleet } = make();
        fleet.apply({ t: 'app-deploy', app: 'web', version: 'v2' }, nodes());
        fleet.apply({ t: 'app-deploy', app: 'web', version: 'v2' }, nodes());

        expect(fleet.apps.find('web')).toMatchObject({ version: 'v2', previous: 'v1' });
    });

    it('counts every entry, and is the same for the same entries in the same order', () => {
        const run = () => {
            const { fleet } = make();
            born(fleet, 'web-1');
            fleet.apply({ t: 'app-scale', app: 'api', replicas: 5 }, nodes());
            return fleet;
        };

        expect(run().revision).toBe(2);
        expect([...run().instances.names()]).toEqual([...run().instances.names()]);
    });
});

describe('Fleet.plan', () => {
    it('asks for as many instances as an app is short of', () => {
        const { fleet } = make();
        const out = fleet.plan(planning());
        const creates = out.filter((p) => p.data.t === 'inst-new');

        expect(creates).toHaveLength(APPS.reduce((n, a) => n + a.replicas, 0));
    });

    it('asks for nothing more of what it has been asked for already', () => {
        const { fleet } = make();
        const asked = new Set<string>();
        const once = (key: string) => (asked.has(key) ? false : (asked.add(key), true));
        fleet.plan(planning({ once }));

        expect(fleet.plan(planning({ once }))).toEqual([]);
    });

    it('holds all evictions when most machines fall silent at once', () => {
        const { fleet } = make();
        born(fleet, 'web-1');
        fleet.apply({ t: 'inst-bind', name: 'web-1', node: N1 }, nodes());
        const notes: string[] = [];
        const workers = nodes({ [N1]: { ...ready, ready: false }, [N2]: { ...ready, ready: false } });
        const out = fleet.plan(planning({ workers, silence: () => 60_000, note: (_, __, text) => void notes.push(text) }));

        expect(out.some((p) => p.data.t === 'inst-drop')).toBe(false);
        expect(notes.some((n) => n.includes('holding all evictions'))).toBe(true);
    });
});
