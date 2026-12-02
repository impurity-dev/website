/**
 * The small machine the city runs on, as the visitor can administer it: a few devices, mount
 * points, files and a log, kept apart from the résumé's file system under roots the résumé does
 * not use (`/etc`, `/mnt`, `/dev`, `/var`). Pure and in-world: nothing here touches the visitor's
 * computer, and every way of going wrong is recoverable.
 */

export type Device = { path: string; fs: string; label: string; size: string };

export const DEVICES: readonly Device[] = [
	{ path: '/dev/sda1', fs: 'ext4', label: 'root', size: '40G' },
	{ path: '/dev/causeway', fs: 'ext4', label: 'causeway', size: '2G' }
];

/** Directories that exist to be mounted on. */
export const MOUNT_POINTS: readonly string[] = ['/mnt/causeway', '/mnt/spare'];

/** What the mounted causeway holds. */
const CAUSEWAY_FILES: Record<string, string[]> = {
	'tiles.idx': ['# the causeway: 64 tiles, harbour to Edge', 'tile 000 .. 063  ok'],
	README: ['the causeway is mounted. the tiles can rise.']
};

const STATIC_FILES: Record<string, string[]> = {
	'/etc/fstab': [
		'# <device>      <mount point>   <type>  <options>   <dump> <pass>',
		'/dev/sda1       /               ext4    defaults    0      1',
		'/dev/causeway   /mnt/causeway   ext4    noauto,ro   0      0'
	],
	'/etc/hostname': ['harbour'],
	'/etc/lift.unit': [
		'[Unit]',
		'Description=the lift on Edge: carries you up the spire',
		'Requires=power.service',
		'',
		'[Service]',
		'ExecStart=/usr/bin/lift --up'
	],
	'/etc/power.unit': [
		'[Unit]',
		'Description=the power for Edge: the lift, the lamps and the winch',
		'',
		'[Service]',
		'ExecStart=/usr/bin/power'
	],
	'/etc/gateway.conf': [
		'# the market gateway, on Service Row',
		'listen = 127.0.0.1',
		'# the gangway to the Cache Market opens when something answers on its port'
	],
	'/var/log/lift.log': [
		'lift: start requested',
		'lift: Requires=power.service, which is not running',
		'lift: not starting without it'
	],
	'/var/log/gateway.log': [
		'cache-market: the gangway is waiting for the gateway',
		'cache-market: trying localhost:8080 ... connection refused',
		'gateway: up, listening, but not on 8080',
		'(ss -tlnp shows what is listening, and where)'
	],
	'/var/log/causeway.log': [
		'harbour causeway: waiting for tiles',
		'harbour causeway: the tile index is not there: /mnt/causeway/tiles.idx',
		'harbour causeway: /mnt/causeway is empty. is the volume mounted?'
	]
};

/** The port the market gateway really listens on. */
export const GATEWAY_PORT = 9443;

type UnitDef = {
	about: string;
	requires: string[];
	journal: (active: ReadonlySet<string>) => string[];
};

const UNITS: Record<string, UnitDef> = {
	power: {
		about: 'the power for Edge',
		requires: [],
		journal: () => ['power: not started', 'power: nothing asked for it yet']
	},
	lift: {
		about: 'the lift on Edge',
		requires: ['power'],
		journal: (active) =>
			active.has('lift')
				? ['lift: running. the car is at the foot of the spire.']
				: [
						'lift: start requested',
						'lift: Requires=power.service, which is not running',
						'lift: not starting without it'
					]
	},
	gateway: {
		about: 'the market gateway on Service Row',
		requires: [],
		journal: () => [`gateway: listening on 127.0.0.1:${GATEWAY_PORT}`]
	}
};

export type Reply = { lines: string[]; error?: string };

const norm = (path: string) => {
	const out: string[] = [];
	for (const part of path.split('/')) {
		if (!part || part === '.') continue;
		if (part === '..') out.pop();
		else out.push(part);
	}
	return `/${out.join('/')}`;
};

/** Whether a path is one of the machine's own (not the résumé's). */
export const OWNED = /^\/(etc|mnt|dev|var)(\/|$)/;
export const owns = (path: string) => OWNED.test(norm(path));

export class HubWorld {
	/** mount point → device. */
	readonly mounts = new Map<string, string>();
	/** Paths the visitor has read or listed, and commands they have run. */
	readonly seen = new Set<string>();
	readonly ran = new Set<string>();
	/** Units that are running. The gateway always is. */
	readonly active = new Set<string>();
	/** Ports that answered a `curl`. */
	readonly answered = new Set<number>();

	constructor() {
		this.reset();
	}

	reset = () => {
		this.mounts.clear();
		this.mounts.set('/', '/dev/sda1');
		this.seen.clear();
		this.ran.clear();
		this.active.clear();
		this.active.add('gateway');
		this.answered.clear();
	};

	mounted = (device: string, at?: string) =>
		[...this.mounts].some(([point, dev]) => dev === device && (at === undefined || point === at));

	/** What is in a directory, or undefined if it is not one. */
	private children = (dir: string): string[] | undefined => {
		const path = norm(dir);
		if (path === '/') return ['dev', 'etc', 'mnt', 'var'];
		if (path === '/etc') return ['fstab', 'hostname', 'lift.unit', 'power.unit', 'gateway.conf'];
		if (path === '/dev') return DEVICES.map((d) => d.path.slice(5));
		if (path === '/var') return ['log'];
		if (path === '/var/log') return ['causeway.log', 'lift.log', 'gateway.log'];
		if (path === '/mnt') return MOUNT_POINTS.map((p) => p.slice(5));
		if (MOUNT_POINTS.includes(path)) {
			const device = this.mounts.get(path);
			return device === '/dev/causeway' ? Object.keys(CAUSEWAY_FILES) : [];
		}
		return undefined;
	};

	private file = (path: string): string[] | undefined => {
		const clean = norm(path);
		if (STATIC_FILES[clean]) return STATIC_FILES[clean];
		const [, root, point, name] = /^\/(mnt)\/([^/]+)\/([^/]+)$/.exec(clean) ?? [];
		if (root && this.mounts.get(`/mnt/${point}`) === '/dev/causeway') return CAUSEWAY_FILES[name];
		return undefined;
	};

	/** `ls` of one of the machine's paths. */
	ls = (path: string): Reply => {
		const clean = norm(path);
		const kids = this.children(clean);
		if (!kids) {
			return this.file(clean)
				? { lines: [clean.split('/').pop()!] }
				: { lines: [], error: `ls: ${path}: no such file or directory` };
		}
		this.seen.add(clean);
		return { lines: kids.length ? kids : ['(empty)'] };
	};

	cat = (path: string): Reply => {
		const clean = norm(path);
		if (this.children(clean)) return { lines: [], error: `cat: ${path}: is a directory` };
		const lines = this.file(clean);
		if (!lines) return { lines: [], error: `cat: ${path}: no such file` };
		this.seen.add(clean);
		return { lines };
	};

	lsblk = (): Reply => {
		this.ran.add('lsblk');
		const rows = DEVICES.map((d) => {
			const point = [...this.mounts].find(([, dev]) => dev === d.path)?.[0] ?? '';
			return `${d.path.slice(5).padEnd(10)} ${d.size.padEnd(5)} ${d.fs.padEnd(5)} ${point}`;
		});
		return { lines: ['NAME       SIZE  FS    MOUNTPOINT', ...rows] };
	};

	df = (): Reply => {
		this.ran.add('df');
		const rows = [...this.mounts].map(([point, dev]) => {
			const d = DEVICES.find((x) => x.path === dev)!;
			return `${dev.padEnd(15)} ${d.size.padEnd(5)} ${point}`;
		});
		return { lines: ['Filesystem      Size  Mounted on', ...rows] };
	};

	/** `mount` with no arguments lists; `mount <dir>` uses fstab; `mount <device> <dir>` is explicit. */
	mount = (args: string[]): Reply => {
		this.ran.add('mount');
		if (!args.length)
			return {
				lines: [...this.mounts].map(([point, dev]) => `${dev} on ${point} type ext4 (rw)`)
			};
		let device: string | undefined;
		let point: string;
		if (args.length === 1) {
			// from fstab: by mount point, or by device
			const row = STATIC_FILES['/etc/fstab']
				.filter((l) => !l.startsWith('#'))
				.map((l) => l.split(/\s+/))
				.find((f) => f[1] === norm(args[0]) || f[0] === args[0]);
			if (!row) return { lines: [], error: `mount: ${args[0]}: can't find in /etc/fstab` };
			[device, point] = [row[0], row[1]];
		} else if (args.length === 2) {
			[device, point] = [args[0], norm(args[1])];
		} else return { lines: [], error: 'usage: mount [<device>] <directory>' };
		if (!DEVICES.some((d) => d.path === device))
			return { lines: [], error: `mount: ${device}: special device does not exist` };
		if (!MOUNT_POINTS.includes(point) && point !== '/')
			return { lines: [], error: `mount: ${point}: mount point does not exist` };
		if (this.mounts.has(point))
			return { lines: [], error: `mount: ${point}: already mounted (${this.mounts.get(point)})` };
		if (this.mounted(device))
			return {
				lines: [],
				error: `mount: ${device}: already mounted on ${[...this.mounts].find(([, d]) => d === device)![0]}`
			};
		this.mounts.set(point, device);
		this.seen.add(`mounted:${device}:${point}`);
		return { lines: [`${device} mounted on ${point}`] };
	};

	/** Unit name without a suffix: `lift.service` is `lift`. */
	private unit = (name: string | undefined) => name?.replace(/\.service$/, '');

	systemctl = (args: string[]): Reply => {
		this.ran.add('systemctl');
		const [verb, raw] = args;
		const name = this.unit(raw);
		if (!verb || !['status', 'start', 'stop', 'restart'].includes(verb) || args.length !== 2)
			return { lines: [], error: 'usage: systemctl status|start|stop|restart <unit>' };
		if (!name || !UNITS[name])
			return { lines: [], error: `Unit ${raw}.service could not be found.` };
		const unit = UNITS[name];
		const up = this.active.has(name);
		if (verb === 'status') {
			this.seen.add(`status:${name}`);
			const needs = unit.requires.filter((r) => !this.active.has(r));
			return {
				lines: [
					`● ${name}.service - ${unit.about}`,
					`   Active: ${up ? 'active (running)' : needs.length ? 'failed (dependency)' : 'inactive (dead)'}`,
					...(unit.requires.length ? [`   Requires: ${unit.requires.join(', ')}.service`] : []),
					...(needs.length
						? [`   The unit is waiting for ${needs.join(', ')}.service, which is not running.`]
						: [])
				]
			};
		}
		if (verb === 'stop') {
			this.active.delete(name);
			return { lines: [`stopped ${name}.service`] };
		}
		const missing = unit.requires.filter((r) => !this.active.has(r));
		if (missing.length)
			return {
				lines: [],
				error: `Failed to start ${name}.service: Dependency failed: ${missing.join(', ')}.service is not running.`
			};
		this.active.add(name);
		return { lines: [`started ${name}.service`] };
	};

	journalctl = (args: string[]): Reply => {
		this.ran.add('journalctl');
		const unit = this.unit(args[0] === '-u' ? args[1] : undefined);
		if (args.length !== 2 || !unit || !UNITS[unit])
			return { lines: [], error: 'usage: journalctl -u <unit>' };
		this.seen.add(`journal:${unit}`);
		return { lines: UNITS[unit].journal(this.active) };
	};

	/** What is listening, and on which port. */
	ss = (): Reply => {
		this.ran.add('ss');
		return {
			lines: [
				'State    Local Address:Port    Process',
				'LISTEN   0.0.0.0:22            sshd',
				...(this.active.has('gateway') ? [`LISTEN   127.0.0.1:${GATEWAY_PORT}       gateway`] : [])
			]
		};
	};

	curl = (args: string[]): Reply => {
		this.ran.add('curl');
		if (args.length !== 1) return { lines: [], error: 'usage: curl <host:port>' };
		const m = /^(?:https?:\/\/)?(localhost|127\.0\.0\.1)(?::(\d+))?(\/.*)?$/.exec(args[0]);
		if (!m) return { lines: [], error: `curl: (6) Could not resolve host: ${args[0]}` };
		const port = m[2] ? Number(m[2]) : 80;
		if (port === GATEWAY_PORT && this.active.has('gateway')) {
			this.answered.add(port);
			return { lines: ['gateway: open. the gangway is lowering.'] };
		}
		return {
			lines: [],
			error: `curl: (7) Failed to connect to localhost port ${port}: Connection refused`
		};
	};

	umount = (args: string[]): Reply => {
		this.ran.add('umount');
		if (args.length !== 1) return { lines: [], error: 'usage: umount <directory|device>' };
		const [what] = args;
		const point = [...this.mounts.keys()].find(
			(p) => p === norm(what) || this.mounts.get(p) === what
		);
		if (!point || point === '/')
			return {
				lines: [],
				error: `umount: ${what}: ${point === '/' ? 'target is busy' : 'not mounted'}`
			};
		this.mounts.delete(point);
		return { lines: [`${point} unmounted`] };
	};
}
