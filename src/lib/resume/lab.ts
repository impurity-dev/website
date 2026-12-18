/**
 * The live lab on the résumé page: one city, looked at two ways. The shell's commands drive
 * the view in front; naming something that only the other has brings it forward.
 */
import { construct, type Make } from '#lib/core/make';
import type { Command, Terminal } from '#lib/kit/shell';
import { LabSession } from '#lib/sims/viz';
import { createPipelineCommands, pipelineWords } from './pipeline-commands';
import { createSimCommands, simWords } from './platform-commands';

export const LABS = [
    {
        id: 'pipeline',
        title: 'event pipeline',
        about: 'sharded ledger · replicated log · idempotent stores · two regions · SLOs'
    },
    {
        id: 'platform',
        title: 'platform orchestrator',
        about: 'consensus · scheduling · rollouts · drains · autoscaling · self-healing'
    }
] as const;

export type LabId = (typeof LABS)[number]['id'];
const otherLab = (id: LabId): LabId => (id === 'pipeline' ? 'platform' : 'pipeline');

export type LabProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    session?: LabSession;
};

export class Lab {
    protected readonly make: Make;
    active: LabId = 'pipeline';
    private readonly followers = new Set<(active: LabId) => void>();

    /** The one city, which both views and the shell look at. */
    readonly session: LabSession;

    constructor(props: LabProps = {}) {
        this.make = props.make ?? construct;
        const { session = this.make(LabSession, { make: this.make }) } = props;
        this.session = session;
    }

    subscribe = (run: (active: LabId) => void) => {
        this.followers.add(run);
        run(this.active);
        return () => {
            this.followers.delete(run);
        };
    };

    show = (id: LabId) => {
        if (this.active === id) return;
        this.active = id;
        this.followers.forEach((run) => run(id));
    };
}

export const createLabCommands = (terminal: Terminal, lab: Lab, reveal: () => void): Record<string, Command> => {
    const bring = (id: LabId) => () => {
        lab.show(id);
        reveal();
    };
    const sets: Record<LabId, Record<string, Command>> = {
        pipeline: createPipelineCommands(terminal, lab.session, bring('pipeline')),
        platform: createSimCommands(terminal, lab.session, bring('platform'))
    };
    const names = new Set(Object.values(sets).flatMap(Object.keys));

    const merged = (name: string): Command => {
        /** Whose command the last accepted line turned out to be. */
        let chosen: LabId = lab.active;
        const owner = () => (sets[lab.active][name] ? lab.active : otherLab(lab.active));
        return {
            get desc() {
                return sets[owner()][name].desc;
            },
            parse: (args) => {
                chosen = owner();
                const parsed = sets[chosen][name].parse(args);
                if (parsed.ok || !args.length) return parsed;
                // arguments that only make sense next door mean the visitor meant next door
                const next = otherLab(chosen);
                const there = sets[next][name]?.parse(args);
                if (!there?.ok) return parsed;
                chosen = next;
                return there;
            },
            run: (args) => {
                lab.show(chosen);
                sets[chosen][name].run(args);
            }
        };
    };

    return {
        lab: {
            desc: 'switch view: lab [pipeline|platform]',
            parse: (args) => (args.length > 1 || (args[0] && !LABS.some((l) => l.id === args[0])) ? { ok: false, error: 'usage: lab [pipeline|platform]' } : { ok: true, args }),
            run: ([id]) => {
                if (id) {
                    bring(id as LabId)();
                    terminal.print(`now driving the ${LABS.find((l) => l.id === id)!.title}`);
                    return;
                }
                for (const l of LABS) terminal.print(`${l.id === lab.active ? '*' : ' '} ${l.id.padEnd(10)} ${l.title}: ${l.about}`);
            }
        },
        ...Object.fromEntries([...names].map((name) => [name, merged(name)]))
    };
};

/** Words each command takes, for completion hints. */
export const labWords = (lab: Lab): Record<string, () => readonly string[]> => {
    const sets = { pipeline: pipelineWords(), platform: simWords(lab.session) };
    const names = new Set(Object.values(sets).flatMap(Object.keys));
    return {
        lab: () => LABS.map((l) => l.id),
        ...Object.fromEntries([...names].map((name) => [name, () => (sets[lab.active][name] ?? sets[otherLab(lab.active)][name])()]))
    };
};
