/**
 * Machines that live inside a part with no handle from outside (a screen, the 3D body): the map
 * needs only their moves, so a fresh one of each stands in for it. Never started, never used.
 */
import { ArmActor, ArmsPresence, LegActor } from '#lib/player/body';
import { Expression } from '#lib/kit/face';
import { ScanPhaseMachine } from '#lib/kit/identity';
import { LogViewer } from '#lib/kit/shell';
import { GaitMachine } from '#lib/kit/waypoints';
import { LESSONS } from '#lib/visit/arcade';
import { CHAPTERS } from '#lib/visit/city/hub';
import { Walk, WALK_SEED } from '#lib/visit/street';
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
    { under: '', machine: new LogViewer().machine, standIn: true },
    { under: '', machine: new ArmsPresence().machine, standIn: true },
    { under: '', machine: new ArmActor().machine, standIn: true },
    { under: '', machine: new LegActor().machine, standIn: true },
    { under: '', machine: new Expression().machine, standIn: true },
    { under: '', machine: new GaitMachine(), standIn: true },
    // the first walk down the street (its two long alleys), run by the world host, drawn in the street's beat
    { under: 'app:world:stages:opening:story:roam', machine: new Walk({ seed: WALK_SEED, reduced: false }).machine, standIn: true },
    ...puzzleMachines()
];

/** Set down again: a stand-in must not count among the machines running. */
export const partMachines = (): Mount[] => {
    const mounts = standIns();
    for (const { machine } of mounts) (machine as { stop?: () => void }).stop?.();
    return mounts;
};
