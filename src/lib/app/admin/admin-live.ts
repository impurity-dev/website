/**
 * Where every machine is right now, read for the state map, and moving one to a state the reader
 * points at. A machine drawn as a stand-in is read from the running machines that share its id.
 */
import { InvalidTransition, parsePath, runningMachines, type RunningMachine } from '#lib/core/machine/state-machine';
import { within, type MapGraph, type Mount } from './graph';

export type LiveRow = { machine: string; state: string; path: string };

/** A mount's machine that can be read and forced: the map's own list has only what it draws. */
const forceable = (machine: object): machine is RunningMachine => 'id' in machine && 'state' in machine && 'force' in machine && typeof machine.force === 'function';

const join = (...words: string[]) => words.filter(Boolean).join(':');

/** The running machines a mount stands for: itself, or those that share its id. */
const running = (mount: Mount): RunningMachine[] => {
    if (mount.standIn) return runningMachines().filter((m) => m.id === mount.machine.id);
    return mount.machine.running && forceable(mount.machine) ? [mount.machine] : [];
};

/** The state each running machine is in, as a path: one row per machine, in the map's order. */
export const readLive = (mounts: readonly Mount[]): LiveRow[] =>
    mounts.flatMap((mount) =>
        running(mount).map((m) => ({
            machine: mount.machine.id,
            state: m.state,
            path: join(mount.under, mount.machine.id, m.state)
        }))
    );

/** The nodes that are lit: the state of each running machine. */
export const litPaths = (rows: readonly LiveRow[]) => new Set(rows.map((row) => row.path));

/** Whether `id` is lit or holds a lit state, anywhere inside it. */
export const holdsLive = (graph: MapGraph, lit: ReadonlySet<string>, id: string) => lit.has(id) || within(graph, id).some((inner) => lit.has(inner));

export type Forced = 'moved' | 'not-running' | 'unknown';

/** Put the machine of `path` in its state, wherever it was. Admin only: it ignores the allowed moves. */
export const force = (mounts: readonly Mount[], path: string): Forced => {
    const steps = parsePath(path);
    const last = steps.at(-1)!;
    const base = steps
        .slice(0, -1)
        .map((s) => `${s.machine}:${s.state}`)
        .join(':');
    const mount = mounts.find((m) => join(m.under, m.machine.id) === join(base, last.machine));
    if (!mount || !Object.hasOwn(mount.machine.graph(), last.state)) return 'unknown';
    const machines = running(mount);
    if (!machines.length) return 'not-running';
    try {
        for (const machine of machines) machine.force(last.state);
    } catch (error) {
        if (error instanceof InvalidTransition) return 'unknown';
        throw error;
    }
    return 'moved';
};
