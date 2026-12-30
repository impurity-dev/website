/**
 * The way in, before anything is seen (owner, 2026-12-05): the visitor is a recruiter. They
 * boot their recruiting software, WINSLOW's suite, which finds them one candidate who never
 * answers a message, and its butler talks them into the candidate's system with a handful of
 * commands that read like the real ones.
 *
 *   cold → link → recon → loot → login → password → uplink → biometric
 *
 * Something is wrong with the place, and it only shows at the edges: never said outright. It
 * never holds anyone up: each stage offers the line that goes on, a wrong one says why, and
 * `skip` goes straight to the end. Pure: lines in, lines out.
 */
import { State, StateMachine, statesOf, type Handlers } from '#lib/core/machine/state-machine';
import { BUTLER } from '#lib/kit/butler';

/** `butler`: WINSLOW speaking (his icon beside it on the screen). */
type Tone = 'info' | 'good' | 'warn' | 'bad' | 'note' | 'typed' | 'butler';
export type Line = { text: string; tone: Tone };

export const STEPS = ['cold', 'link', 'recon', 'loot', 'login', 'password', 'uplink', 'biometric'] as const;
export type Stage = (typeof STEPS)[number];

const say = (tone: Tone, ...texts: string[]): Line[] => texts.map((text) => ({ text, tone }));
const info = (...t: string[]) => say('info', ...t);
/** WINSLOW, the recruiter's butler, saying something. */
const winslow = (...t: string[]) => say('butler', ...t);

/** The boot of the recruiting software on the visitor's own machine, before there is anything to type. */
export const COLD: readonly Line[] = [
    ...info(`${BUTLER.product.toLowerCase()} ${BUTLER.version} :: cold boot`, 'licence: enterprise (recruiting) ....... ok'),
    ...info('clock ................................ ok'),
    ...say('warn', 'clock ................................ adjusted by +11408 days. odd.'),
    ...info('sourcing pack: ip, nmap, ssh ......... ok'),
    ...info('talent search: distributed systems, principal, rare'),
    ...say('good', '1 match: tyler @ nexus.grid'),
    ...say('note', 'outreach: 47 messages sent. 0 replies.'),
    ...winslow(`${BUTLER.name}: Good evening. One candidate, and he does not answer recruiters.`, `${BUTLER.name}: Shall we let ourselves in, and read his résumé for ourselves?`)
];

/** The files left in the drop, for whoever looks. */
const DROP: Record<string, Line[]> = {
    'creds.bak': info('# backup of the maintenance login. do not keep this.', 'user: maint', 'pass: lantern-9', '# if you are reading this: change it. someone else already has.'),
    'ops.log': info(
        '02:58 mkay: third floor cameras keep turning to the door',
        '03:09 mkay: it had me logged in before I typed anything',
        '03:11 mkay: whatever it asks, do not enrol your face',
        '03:12 mkay: never mind. all fine. all fine.'
    )
};

type Step = {
    /** What is said on getting here. */
    brief: Line[];
    /** The line that goes on from here, offered at the prompt. */
    offer: string;
    /** What a line does here: lines to print, and whether it goes on. Nothing: not this stage's. */
    take: (line: string, seen: ReadonlySet<string>) => { out: Line[]; on?: boolean } | undefined;
};

const dropFile = (line: string) => /^(?:cat|less)\s+(?:\/tmp\/)?(?:drop\/)?(\S+)$/.exec(line)?.[1];

const BRIEFS: Record<Exclude<Stage, 'cold' | 'biometric'>, Step> = {
    link: {
        brief: winslow(`${BUTLER.name}: step one. A face that is not yours: bring up ghost0.`),
        offer: 'ifup ghost0',
        take: (line) =>
            /^(?:sudo\s+)?(?:ifup\s+ghost0|ip\s+link\s+set\s+(?:dev\s+)?ghost0\s+up)$/.test(line)
                ? {
                      on: true,
                      out: [...say('good', 'ghost0: UP  inet 10.66.0.13/16  mac spoofed'), ...say('note', 'arp: 10.66.0.13 was last seen 4 s ago. stale entry, probably.')]
                  }
                : undefined
    },
    recon: {
        brief: winslow(`${BUTLER.name}: step two. His machine is nexus.grid. Let us see what he leaves open.`),
        offer: 'nmap nexus.grid',
        take: (line) =>
            /^(?:sudo\s+)?nmap(?:\s+-\S+)*\s+nexus(?:\.grid)?$/.test(line)
                ? {
                      on: true,
                      out: [
                          ...info('PORT     STATE  SERVICE'),
                          ...info('22/tcp   open   ssh'),
                          ...info('80/tcp   open   http    "index of /tmp/drop"'),
                          ...say('note', '9999/tcp open   iris?   uptime 11408 days'),
                          ...info('1 host up. someone left a directory listing on.')
                      ]
                  }
                : undefined
    },
    loot: {
        brief: winslow(`${BUTLER.name}: step three. Someone has left a drop open. How careless. ls drop, then cat.`),
        offer: 'ls drop',
        take: (line) => {
            if (/^ls(?:\s+-\w+)?(?:\s+(?:\/tmp\/)?drop\/?)?$/.test(line)) return { out: info('creds.bak   ops.log') };
            const name = dropFile(line);
            if (name === undefined) return undefined;
            if (!Object.hasOwn(DROP, name)) return { out: say('bad', `cat: ${name}: no such file`) };
            return { out: DROP[name], on: name === 'creds.bak' };
        }
    },
    login: {
        brief: winslow(`${BUTLER.name}: step four. A maintenance login: ssh to maint at nexus.grid.`),
        offer: 'ssh maint@nexus.grid',
        take: (line) =>
            /^ssh\s+maint@nexus(?:\.grid)?$/.test(line)
                ? { on: true, out: info("maint@nexus.grid's password:") }
                : /^ssh\s+\S+/.test(line)
                  ? { out: say('bad', 'Permission denied (publickey,password).') }
                  : undefined
    },
    password: {
        brief: [],
        offer: 'lantern-9',
        take: (line) =>
            line === 'lantern-9'
                ? {
                      on: true,
                      out: [
                          ...say('good', 'Authenticated.'),
                          ...info('Last login: today, moments ago, from 10.66.0.13'),
                          ...say('note', '  MOTD: maintenance sessions may be mirrored for your safety.')
                      ]
                  }
                : { out: say('bad', 'Permission denied, please try again.') }
    },
    uplink: {
        brief: winslow(`${BUTLER.name}: step five. We are in. Attach the uplink, and his whole career is ours to read.`),
        offer: './uplink --attach',
        take: (line) =>
            /^(?:sudo\s+)?(?:\.\/)?uplink(?:\s+--attach)?$/.test(line)
                ? {
                      on: true,
                      out: [
                          ...info('uplink: negotiating ... ok'),
                          ...say('warn', 'uplink: operator unknown. a biometric hash is required.'),
                          ...info('uplink: capture will start. look at the camera.')
                      ]
                  }
                : undefined
    }
};

const HELP = info(
    'ip / ifup   interfaces        nmap <host>     what is listening',
    'ls / cat    look and read     ssh user@host   log in',
    'hint        the next line     skip            straight in'
);

/** Things that may be tried at any stage, for whoever pokes about. */
const ANYWHERE: Record<string, Line[]> = {
    help: HELP,
    whoami: info('nobody. keep it that way.'),
    pwd: info('/home/nobody'),
    ps: [...info('  PID TTY      CMD', ' 4102 pts/0    sh', ' 4177 pts/0    ps'), ...say('note', '    1 ?        iris --watch pts/0')],
    who: [...info('nobody   pts/0   (you)'), ...say('note', 'nobody   pts/0   (mirror)')]
};

type Input = { type: 'line'; line: string } | { type: 'boot' } | { type: 'skip' };

export type Snapshot = {
    stage: Stage;
    /** The line offered at the prompt. */
    offer: string | undefined;
    /** The prompt takes a password: what is typed is not shown. */
    secret: boolean;
    done: boolean;
};

/** `at`: begin part way in (the admin map), with that step's briefing said. */
const after = (stage: Stage) => STEPS[STEPS.indexOf(stage) + 1];

export type IntrusionProps = {
    at?: Stage;
};

type IntrusionBody = { intrusion: Intrusion };

/** The last stage: the biometric scan, nothing more to type. */
class IntrusionBiometricState extends State<Stage, Input> {
    readonly to = [] as const;
}

type IntrusionStageStateProps = IntrusionBody & { stage: Stage };

/** A stage of the break-in: each line typed is taken by its step, or answered kindly. */
class IntrusionStageState extends State<Stage, Input> {
    readonly to: readonly Stage[];
    override on: Handlers<Stage, Input>;

    constructor(private readonly props: IntrusionStageStateProps) {
        super();
        const { intrusion, stage } = props;
        const next = after(stage);
        this.to = [next, 'biometric'];
        this.on = {
            boot: () => (stage === 'cold' ? next : undefined),
            skip: () => {
                intrusion.print(say('warn', 'skipping ahead. a biometric hash is still required.'));
                return 'biometric';
            },
            line: ({ line }) => {
                if (stage === 'cold') return;
                const [name] = line.split(/\s+/);
                if (name === 'hint') return void intrusion.print(info(`try: ${BRIEFS[stage as keyof typeof BRIEFS].offer}`));
                const result = BRIEFS[stage as keyof typeof BRIEFS].take(line, intrusion.seen);
                if (result) {
                    intrusion.print(result.out);
                    return result.on ? next : undefined;
                }
                if (ANYWHERE[name]) return void intrusion.print(ANYWHERE[name]);
                intrusion.print(say('bad', `${name}: not here. (hint, help, or skip)`));
            }
        };
    }

    override exit(to: Stage | undefined) {
        if (to && to !== 'biometric') this.props.intrusion.print(BRIEFS[to as keyof typeof BRIEFS]?.brief ?? []);
    }
}

type IntrusionMachineProps = IntrusionBody;

/** A stage per thing to type. */
class IntrusionMachine extends StateMachine<Stage, Input> {
    constructor(props: IntrusionMachineProps) {
        super({
            id: 'intrusion',
            initial: 'cold',
            states: statesOf(STEPS, (stage) => (stage === 'biometric' ? new IntrusionBiometricState() : new IntrusionStageState({ ...props, stage })))
        });
    }
}

/** The break-in, a stage per thing to type: what is printed, and what is offered next. */
export class Intrusion {
    readonly machine: IntrusionMachine;
    private printed: Line[] = [];
    readonly seen = new Set<string>();

    constructor(props: IntrusionProps = {}) {
        const { at = 'cold' } = props;
        this.machine = new IntrusionMachine({ intrusion: this });
        this.machine.startAt(at);
        this.print(BRIEFS[at as keyof typeof BRIEFS]?.brief ?? []);
    }

    /** Everything printed since last asked for. */
    drain = () => {
        const out = this.printed;
        this.printed = [];
        return out;
    };

    snapshot = (): Snapshot => {
        const stage = this.machine.state;
        const step = BRIEFS[stage as keyof typeof BRIEFS];
        return {
            stage,
            offer: stage === 'loot' && this.seen.has('ls') ? 'cat drop/creds.bak' : step?.offer,
            secret: stage === 'password',
            done: stage === 'biometric'
        };
    };

    /** The rig has booted: over to the visitor. */
    boot = () => void this.machine.send({ type: 'boot' });

    skip = () => void this.machine.send({ type: 'skip' });

    type = (raw: string) => {
        const line = raw.trim().replace(/\s+/g, ' ');
        const { machine } = this;
        if (!line || machine.state === 'biometric') return;
        this.print(say('typed', machine.state === 'password' ? '********' : `$ ${line}`));
        if (line === 'skip') return void machine.send({ type: 'skip' });
        if (machine.state === 'loot' && /^ls\b/.test(line)) this.seen.add('ls');
        machine.send({ type: 'line', line });
    };

    print = (lines: readonly Line[]) => (this.printed = [...this.printed, ...lines]);
}
