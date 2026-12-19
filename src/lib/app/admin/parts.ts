/**
 * Machines that live inside a part with no handle from outside (a screen, the 3D body): the map
 * needs only their moves, so a fresh one of each stands in for it. Never started, never used.
 */
import { ArmActor } from '#lib/engine/viewmodel/acts';
import { LegActor } from '#lib/engine/viewmodel/legs';
import { ArmsPresence } from '#lib/engine/viewmodel/presence';
import { Expression } from '#lib/kit/face';
import { ScanPhaseMachine } from '#lib/kit/identity';
import { LogViewer } from '#lib/kit/shell';
import { GaitMachine } from '#lib/kit/waypoints';
import { LESSONS } from '#lib/visit/arcade';
import { CHAPTERS } from '#lib/visit/city/hub';
import type { Mount } from './graph';

/** A puzzle (`kit/puzzle`): a state per step and `solved`, each reaching every other. */
const puzzleOf = (steps: readonly string[]): Mount['machine'] => {
    const ids = [...new Set([...steps, 'solved'])];
    return {
        id: 'puzzle',
        graph: () => Object.fromEntries(ids.map((id) => [id, ids.filter((o) => o !== id)]))
    };
};

const OPENING = 'app:world:stages:opening:story:arcade:lessons';
const CHAPTER = 'app:world:stages:explore:hub:chapter:chapter:investigating';

/** The puzzles: one in each arcade lesson on offer, and the city chapter's (its steps are all chapters' own). */
const puzzleMachines = (): Mount[] => [
    ...LESSONS.map((lesson): Mount => ({
        under: `${OPENING}:${lesson.id}`,
        machine: puzzleOf(lesson.steps.map((step) => step.id)),
        standIn: true
    })),
    {
        under: CHAPTER,
        machine: puzzleOf(CHAPTERS.flatMap((chapter) => chapter.puzzle.steps.map((step) => step.id)))
    }
];

const standIns = (): Mount[] => [
    { under: 'app:scan', machine: new ScanPhaseMachine(), standIn: true },
    // eslint-disable-next-line no-restricted-syntax -- a factory: it makes the parts others ask for
    { under: '', machine: new LogViewer().machine, standIn: true },
    // eslint-disable-next-line no-restricted-syntax -- a factory: it makes the parts others ask for
    { under: '', machine: new ArmsPresence().machine, standIn: true },
    // eslint-disable-next-line no-restricted-syntax -- a factory: it makes the parts others ask for
    { under: '', machine: new ArmActor().machine, standIn: true },
    // eslint-disable-next-line no-restricted-syntax -- a factory: it makes the parts others ask for
    { under: '', machine: new LegActor().machine, standIn: true },
    // eslint-disable-next-line no-restricted-syntax -- a factory: it makes the parts others ask for
    { under: '', machine: new Expression().machine, standIn: true },
    { under: '', machine: new GaitMachine(), standIn: true },
    ...puzzleMachines()
];

/** Set down again: a stand-in must not count among the machines running. */
export const partMachines = (): Mount[] => {
    const mounts = standIns();
    for (const { machine } of mounts) (machine as { stop?: () => void }).stop?.();
    return mounts;
};
