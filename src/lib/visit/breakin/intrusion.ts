/**
 * The way in, before anything is seen: the visitor readies their own rig and breaks into the
 * grid with a handful of commands that read like the real ones.
 *
 *   cold → link → recon → loot → login → password → uplink → biometric
 *
 * Something is wrong with the place, and it only shows at the edges: never said outright. It
 * never holds anyone up: each stage offers the line that goes on, a wrong one says why, and
 * `skip` goes straight to the end. Pure: lines in, lines out.
 */
import { Machine, type StateDef } from '$lib/core/machine';

export type Tone = 'info' | 'good' | 'warn' | 'bad' | 'note' | 'typed';
export type Line = { text: string; tone: Tone };

export const STAGES = [
	'cold',
	'link',
	'recon',
	'loot',
	'login',
	'password',
	'uplink',
	'biometric'
] as const;
export type Stage = (typeof STAGES)[number];

const say = (tone: Tone, ...texts: string[]): Line[] => texts.map((text) => ({ text, tone }));
const info = (...t: string[]) => say('info', ...t);

/** The boot of the visitor's own machine, before there is anything to type. */
export const COLD: readonly Line[] = [
	...info('ghost rig 4.1 :: cold boot', 'disk: unsealed with your key ......... ok'),
	...info('clock ................................ ok'),
	...say('warn', 'clock ................................ adjusted by +11408 days. odd.'),
	...info('tools: ip, nmap, ssh ................. ok'),
	...say('good', 'you are on your own machine. nobody knows you are here.')
];

/** The files left in the drop, for whoever looks. */
const DROP: Record<string, Line[]> = {
	'creds.bak': info(
		'# backup of the maintenance login. do not keep this.',
		'user: maint',
		'pass: lantern-9',
		'# if you are reading this: change it. someone else already has.'
	),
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

const STEPS: Record<Exclude<Stage, 'cold' | 'biometric'>, Step> = {
	link: {
		brief: info('step 1: bring up an interface that is not you. (ghost0)'),
		offer: 'ifup ghost0',
		take: (line) =>
			/^(?:sudo\s+)?(?:ifup\s+ghost0|ip\s+link\s+set\s+(?:dev\s+)?ghost0\s+up)$/.test(line)
				? {
						on: true,
						out: [
							...say('good', 'ghost0: UP  inet 10.66.0.13/16  mac spoofed'),
							...say('note', 'arp: 10.66.0.13 was last seen 4 s ago. stale entry, probably.')
						]
					}
				: undefined
	},
	recon: {
		brief: info('step 2: see what the grid leaves open. its name is nexus.grid'),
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
		brief: info('step 3: look in the drop. someone is careless. (ls drop, then cat)'),
		offer: 'ls drop',
		take: (line) => {
			if (/^ls(?:\s+-\w+)?(?:\s+(?:\/tmp\/)?drop\/?)?$/.test(line))
				return { out: info('creds.bak   ops.log') };
			const name = dropFile(line);
			if (name === undefined) return undefined;
			if (!Object.hasOwn(DROP, name)) return { out: say('bad', `cat: ${name}: no such file`) };
			return { out: DROP[name], on: name === 'creds.bak' };
		}
	},
	login: {
		brief: info('step 4: use the login. ssh to maint at nexus.grid'),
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
		brief: info('step 5: you are in. attach your uplink, and the city is yours to see.'),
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
	ps: [
		...info('  PID TTY      CMD', ' 4102 pts/0    sh', ' 4177 pts/0    ps'),
		...say('note', '    1 ?        iris --watch pts/0')
	],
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

export const createIntrusion = () => {
	let printed: Line[] = [];
	const seen = new Set<string>();
	const print = (lines: readonly Line[]) => (printed = [...printed, ...lines]);
	const after = (stage: Stage) => STAGES[STAGES.indexOf(stage) + 1];

	const states = Object.fromEntries(
		STAGES.map((stage): [Stage, StateDef<Stage, Input>] => {
			if (stage === 'biometric') return [stage, { to: [] }];
			const next = after(stage);
			return [
				stage,
				{
					to: [next, 'biometric'],
					exit: (to) => {
						if (to && to !== 'biometric') print(STEPS[to as keyof typeof STEPS]?.brief ?? []);
					},
					on: {
						boot: () => (stage === 'cold' ? next : undefined),
						skip: () => {
							print(say('warn', 'skipping ahead. a biometric hash is still required.'));
							return 'biometric';
						},
						line: ({ line }) => {
							if (stage === 'cold') return;
							const [name] = line.split(/\s+/);
							if (name === 'hint')
								return void print(info(`try: ${STEPS[stage as keyof typeof STEPS].offer}`));
							const result = STEPS[stage as keyof typeof STEPS].take(line, seen);
							if (result) {
								print(result.out);
								return result.on ? next : undefined;
							}
							if (ANYWHERE[name]) return void print(ANYWHERE[name]);
							print(say('bad', `${name}: not here. (hint, help, or skip)`));
						}
					}
				}
			];
		})
	) as Record<Stage, StateDef<Stage, Input>>;

	const machine = new Machine<Stage, Input>({ id: 'intrusion', initial: 'cold', states });
	machine.start();

	return {
		machine,
		/** Everything printed since last asked for. */
		drain: () => {
			const out = printed;
			printed = [];
			return out;
		},
		snapshot: (): Snapshot => {
			const stage = machine.state;
			const step = STEPS[stage as keyof typeof STEPS];
			return {
				stage,
				offer: stage === 'loot' && seen.has('ls') ? 'cat drop/creds.bak' : step?.offer,
				secret: stage === 'password',
				done: stage === 'biometric'
			};
		},
		/** The rig has booted: over to the visitor. */
		boot: () => void machine.send({ type: 'boot' }),
		skip: () => void machine.send({ type: 'skip' }),
		type: (raw: string) => {
			const line = raw.trim().replace(/\s+/g, ' ');
			if (!line || machine.state === 'biometric') return;
			print(say('typed', machine.state === 'password' ? '********' : `$ ${line}`));
			if (line === 'skip') return void machine.send({ type: 'skip' });
			if (machine.state === 'loot' && /^ls\b/.test(line)) seen.add('ls');
			machine.send({ type: 'line', line });
		}
	};
};
export type Intrusion = ReturnType<typeof createIntrusion>;
