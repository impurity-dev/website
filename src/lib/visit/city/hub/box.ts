/**
 * The small machine the city runs on, as the visitor can administer it: a few devices, mount
 * points, files and a log, kept apart from the résumé's file system under roots the résumé does
 * not use (`/etc`, `/mnt`, `/dev`, `/var`). Pure and in-world: nothing here touches the visitor's
 * computer, and every way of going wrong is recoverable.
 */

import { Registry } from '#lib/core/registry';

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

/** The key to the control plane. */
const KEY = '/home/visitor/.ssh/id_tower';

const STATIC_FILES: Record<string, string[]> = {
    '/etc/fstab': [
        '# <device>      <mount point>   <type>  <options>   <dump> <pass>',
        '/dev/sda1       /               ext4    defaults    0      1',
        '/dev/causeway   /mnt/causeway   ext4    noauto,ro   0      0'
    ],
    '/etc/hostname': ['harbour'],
    '/etc/lift.unit': ['[Unit]', 'Description=the lift on Edge: carries you up past the tower', 'Requires=power.service', '', '[Service]', 'ExecStart=/usr/bin/lift --up'],
    '/etc/power.unit': ['[Unit]', 'Description=the power for Edge: the lift, the lamps and the winch', '', '[Service]', 'ExecStart=/usr/bin/power'],
    '/etc/gateway.conf': ['# the market gateway, on Service Row', 'listen = 127.0.0.1', '# the gangway to the Cache Market opens when something answers on its port'],
    '/var/log/lift.log': ['lift: start requested', 'lift: Requires=power.service, which is not running', 'lift: not starting without it'],
    '/var/log/gateway.log': [
        'cache-market: the gangway is waiting for the gateway',
        'cache-market: trying localhost:8080 ... connection refused',
        'gateway: up, listening, but not on 8080',
        '(ss -tlnp shows what is listening, and where)'
    ],
    '/etc/tower.conf': ['# the control plane in the tower', 'host = tower', `identity = ${KEY}`],
    '/var/log/ledger.log': ['ledger: 0 of 3 replicas up', 'ledger: a write needs a majority: 2 of 3', 'ledger: refusing writes until a majority is up'],
    '/var/log/canal.log': [
        'canal: the consumer has not moved for a long while',
        'canal: it is stuck on one message, and the relay keeps adding more',
        'canal: backlog is growing (systemctl status consumer says how much)',
        'canal: a consumer that is restarted drains slower than the relay fills it'
    ],
    '/var/log/orders.log': ['# the log of orders, one line for each, in order', '1    order placed', '2    order placed', '... (1280 entries; the index is built from them)'],
    [KEY]: ['-----BEGIN TOWER KEY-----', '(the key to the control plane)', '-----END TOWER KEY-----'],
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
    journal: (world: HubBox) => string[];
    /** More lines for `systemctl status`, and a word for how it is doing. */
    status?: (world: HubBox) => { word?: string; lines: string[] };
};

/** What the canal's consumer can take a second, and what the relay feeds it. */
export const CANAL = { consume: 500, produce: 700, start: 5000, cap: 9000 } as const;
/** The index the yards keep: how far it has read, and how far the log goes. */
export const INDEX = { applied: 410, head: 1280 } as const;
const replicas = ['ledger@a', 'ledger@b', 'ledger@c'];

const UNITS: Record<string, UnitDef> = {
    power: {
        about: 'the power for Edge',
        requires: [],
        journal: () => ['power: not started', 'power: nothing asked for it yet']
    },
    lift: {
        about: 'the lift on Edge',
        requires: ['power'],
        journal: ({ active }) =>
            active.has('lift')
                ? ['lift: running. the car is at the foot of the tower.']
                : ['lift: start requested', 'lift: Requires=power.service, which is not running', 'lift: not starting without it']
    },
    gateway: {
        about: 'the market gateway on Service Row',
        requires: [],
        journal: () => [`gateway: listening on 127.0.0.1:${GATEWAY_PORT}`]
    },
    ...Object.fromEntries(
        replicas.map((name) => [
            name,
            {
                about: `a replica of the ledger (${name.slice(-1)} of a, b, c)`,
                requires: [],
                journal: (w: HubBox) => [
                    `${name}: ${w.quorum()} of 3 replicas up`,
                    w.quorum() >= 2 ? `${name}: a majority is up: writes are accepted` : `${name}: a write needs a majority (2 of 3): refusing writes`
                ],
                status: (w: HubBox) => ({
                    lines: [`   Peers: ${w.quorum()} of 3 replicas up; a write needs 2`]
                })
            } satisfies UnitDef
        ])
    ),
    consumer: {
        about: 'the consumer that drains the canal',
        requires: [],
        journal: (w) =>
            w.stuck
                ? ['consumer: stuck on message 4471: it cannot be parsed and is retried for ever', `consumer: backlog ${Math.round(w.backlog)} and growing`]
                : [`consumer: running, draining ${CANAL.consume} a second`],
        status: (w) => ({
            word: w.stuck ? 'active (stuck on message 4471)' : 'active (running)',
            lines: [`   Backlog: ${Math.round(w.backlog)} messages`]
        })
    },
    producer: {
        about: 'the relay that feeds the canal',
        requires: [],
        journal: () => [`producer: relaying ${CANAL.produce} a second into the canal`]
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
// its own corners of the tree; of /home only the tower puzzle's key (the rest of /home is the
// machine the visitor broke into: the owner's home and their own, `content/fs.ts`)
export const OWNED = /^\/(etc|mnt|dev|var|srv)(\/|$)|^\/home\/visitor(\/|$)/;
export const owns = (path: string) => OWNED.test(norm(path));

export class HubBox {
    /** mount point → device. */
    readonly mounts = new Registry<string>({ what: 'mount' });
    /** Paths the visitor has read or listed, and commands they have run. */
    readonly seen = new Set<string>();
    readonly ran = new Set<string>();
    /** Units that are running. The gateway always is. */
    readonly active = new Set<string>();
    /** Ports that answered a `curl`. */
    readonly answered = new Set<number>();
    /** The canal: whether its consumer is stuck, and how many messages wait. */
    stuck = true;
    backlog = 0;
    /** How far the index has read the log. */
    applied: number = INDEX.applied;
    /** The mode of each file that is not the usual, and what has been done to the tower. */
    readonly modes = new Registry<string>({ what: 'file' });

    constructor() {
        this.reset();
    }

    reset = () => {
        this.mounts.clear();
        this.mounts.put('/', '/dev/sda1');
        this.seen.clear();
        this.ran.clear();
        this.active.clear();
        this.active.add('gateway');
        this.active.add('consumer');
        this.active.add('producer');
        this.answered.clear();
        this.stuck = true;
        this.backlog = CANAL.start;
        this.applied = INDEX.applied;
        this.modes.clear();
        this.modes.put(KEY, '644');
    };

    mounted = (device: string, at?: string) => [...this.mounts].some(([point, dev]) => dev === device && (at === undefined || point === at));

    /** What is in a directory, or undefined if it is not one. */
    private children = (dir: string): string[] | undefined => {
        const path = norm(dir);
        if (path === '/') return ['dev', 'etc', 'home', 'mnt', 'srv', 'var'];
        if (path === '/home') return ['visitor'];
        if (path === '/home/visitor') return ['.ssh'];
        if (path === '/home/visitor/.ssh') return ['id_tower'];
        if (path === '/srv') return ['index.meta'];
        if (path === '/etc') return ['fstab', 'hostname', 'lift.unit', 'power.unit', 'gateway.conf', 'tower.conf'];
        if (path === '/dev') return DEVICES.map((d) => d.path.slice(5));
        if (path === '/var') return ['log'];
        if (path === '/var/log') return ['causeway.log', 'lift.log', 'gateway.log', 'ledger.log', 'canal.log', 'orders.log'];
        if (path === '/mnt') return MOUNT_POINTS.map((p) => p.slice(5));
        if (MOUNT_POINTS.includes(path)) {
            const device = this.mounts.find(path);
            return device === '/dev/causeway' ? Object.keys(CAUSEWAY_FILES) : [];
        }
        return undefined;
    };

    private file = (path: string): string[] | undefined => {
        const clean = norm(path);
        if (clean === '/srv/index.meta')
            return [
                '# the search index, built from /var/log/orders.log',
                `applied: ${this.applied}`,
                `head:    ${INDEX.head}`,
                `lag:     ${INDEX.head - this.applied} entries behind`
            ];
        if (STATIC_FILES[clean]) return STATIC_FILES[clean];
        const [, root, point, name] = /^\/(mnt)\/([^/]+)\/([^/]+)$/.exec(clean) ?? [];
        if (root && this.mounts.find(`/mnt/${point}`) === '/dev/causeway') return CAUSEWAY_FILES[name];
        return undefined;
    };

    /** `ls` of one of the machine's paths. */
    /** `-rw-r--r--` for a mode like `644`. */
    private rwx = (octal: string, dir: boolean) =>
        (dir ? 'd' : '-') + [...octal.padStart(3, '0').slice(-3)].map((d) => [4, 2, 1].map((bit, i) => (Number(d) & bit ? 'rwx'[i] : '-')).join('')).join('');

    ls = (path: string, long = false): Reply => {
        const clean = norm(path);
        const kids = this.children(clean);
        const row = (full: string, name: string) => {
            const dir = !!this.children(full);
            const mode = this.modes.find(full) ?? (dir ? '755' : '644');
            return `${this.rwx(mode, dir)} visitor ${name}`;
        };
        if (!kids) {
            return this.file(clean)
                ? { lines: [long ? row(clean, clean.split('/').pop()!) : clean.split('/').pop()!] }
                : { lines: [], error: `ls: ${path}: no such file or directory` };
        }
        this.seen.add(clean);
        if (!kids.length) return { lines: ['(empty)'] };
        return {
            lines: long ? kids.map((k) => row(`${clean === '/' ? '' : clean}/${k}`, k)) : kids
        };
    };

    /** How many of the ledger's replicas are running. */
    quorum = () => replicas.filter((r) => this.active.has(r)).length;

    /** Time passes: the canal fills and drains. */
    tick = (dt: number) => {
        if (this.active.has('producer')) this.backlog += CANAL.produce * dt;
        if (this.active.has('consumer') && !this.stuck) this.backlog -= CANAL.consume * dt;
        this.backlog = Math.min(CANAL.cap, Math.max(0, this.backlog));
    };

    chmod = (args: string[]): Reply => {
        this.ran.add('chmod');
        if (args.length !== 2) return { lines: [], error: 'usage: chmod <mode> <file>' };
        const [mode, path] = args;
        if (!/^[0-7]{3,4}$/.test(mode))
            return {
                lines: [],
                error: `chmod: invalid mode: '${mode}' (try an octal number such as 600)`
            };
        const clean = norm(path);
        if (!this.file(clean) && !this.children(clean))
            return {
                lines: [],
                error: `chmod: cannot access '${path}': No such file or directory`
            };
        this.modes.put(clean, mode.slice(-3));
        this.seen.add(`chmod:${clean}`);
        return { lines: [`mode of '${path}' changed to ${mode.slice(-3)}`] };
    };

    ssh = (args: string[]): Reply => {
        this.ran.add('ssh');
        const usage = 'usage: ssh [-i <key>] tower';
        const i = args.indexOf('-i');
        const key = i >= 0 ? args[i + 1] : undefined;
        const rest = args.filter((_, j) => (j !== i && j !== i + 1) || i < 0);
        if (rest.length !== 1 || (i >= 0 && !key)) return { lines: [], error: usage };
        if (rest[0] !== 'tower')
            return {
                lines: [],
                error: `ssh: Could not resolve hostname ${rest[0]}: Name or service not known`
            };
        if (!key) return { lines: [], error: 'tower: Permission denied (publickey).' };
        const clean = norm(key);
        if (!this.file(clean))
            return {
                lines: [],
                error: `Warning: Identity file ${key} not accessible: No such file or directory.\ntower: Permission denied (publickey).`
            };
        const mode = this.modes.find(clean) ?? '644';
        if (mode !== '600' && mode !== '400')
            return {
                lines: [],
                error: `Permissions 0${mode} for '${key}' are too open.\nThis private key will be ignored.\ntower: Permission denied (publickey).`
            };
        if (clean !== KEY) return { lines: [], error: 'tower: Permission denied (publickey).' };
        this.seen.add('ssh:tower');
        return { lines: ['Welcome to the control plane. the tower answers.'] };
    };

    replay = (args: string[]): Reply => {
        this.ran.add('replay');
        const from = args.indexOf('--from');
        const name = args.filter((_, j) => (j !== from && j !== from + 1) || from < 0)[0];
        if (!name || (from >= 0 && args[from + 1] === undefined)) return { lines: [], error: 'usage: replay <log> [--from <offset>]' };
        if (name !== 'orders' && name !== '/var/log/orders.log') return { lines: [], error: `replay: ${name}: no such log` };
        const start = from >= 0 ? Number(args[from + 1]) : this.applied;
        if (!Number.isInteger(start) || start < 0 || start > INDEX.head)
            return {
                lines: [],
                error: `replay: offset must be a whole number from 0 to ${INDEX.head}`
            };
        const count = INDEX.head - start;
        this.applied = INDEX.head;
        return {
            lines: [`replaying orders from offset ${start}: ${count} entries`, 'each entry applied once, in order', `index is at offset ${INDEX.head}, the head of the log`]
        };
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
        if (!DEVICES.some((d) => d.path === device)) return { lines: [], error: `mount: ${device}: special device does not exist` };
        if (!MOUNT_POINTS.includes(point) && point !== '/') return { lines: [], error: `mount: ${point}: mount point does not exist` };
        if (this.mounts.has(point))
            return {
                lines: [],
                error: `mount: ${point}: already mounted (${this.mounts.find(point)})`
            };
        if (this.mounted(device))
            return {
                lines: [],
                error: `mount: ${device}: already mounted on ${[...this.mounts].find(([, d]) => d === device)![0]}`
            };
        this.mounts.put(point, device);
        this.seen.add(`mounted:${device}:${point}`);
        return { lines: [`${device} mounted on ${point}`] };
    };

    /** Unit name without a suffix: `lift.service` is `lift`. */
    private unit = (name: string | undefined) => name?.replace(/\.service$/, '');

    systemctl = (args: string[]): Reply => {
        this.ran.add('systemctl');
        const [verb, raw] = args;
        const name = this.unit(raw);
        if (!verb || !['status', 'start', 'stop', 'restart'].includes(verb) || args.length !== 2) return { lines: [], error: 'usage: systemctl status|start|stop|restart <unit>' };
        if (!name || !UNITS[name]) return { lines: [], error: `Unit ${raw}.service could not be found.` };
        const unit = UNITS[name];
        const up = this.active.has(name);
        if (verb === 'status') {
            this.seen.add(`status:${name}`);
            const needs = unit.requires.filter((r) => !this.active.has(r));
            const more = unit.status?.(this);
            return {
                lines: [
                    `● ${name}.service - ${unit.about}`,
                    `   Active: ${up ? (more?.word ?? 'active (running)') : needs.length ? 'failed (dependency)' : 'inactive (dead)'}`,
                    ...(more?.lines ?? []),
                    ...(unit.requires.length ? [`   Requires: ${unit.requires.join(', ')}.service`] : []),
                    ...(needs.length ? [`   The unit is waiting for ${needs.join(', ')}.service, which is not running.`] : [])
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
        // a restart clears whatever the unit was stuck on
        if (verb === 'restart' && name === 'consumer') this.stuck = false;
        this.active.add(name);
        return { lines: [`${verb === 'restart' ? 'restarted' : 'started'} ${name}.service`] };
    };

    journalctl = (args: string[]): Reply => {
        this.ran.add('journalctl');
        const unit = this.unit(args[0] === '-u' ? args[1] : undefined);
        if (args.length !== 2 || !unit || !UNITS[unit]) return { lines: [], error: 'usage: journalctl -u <unit>' };
        this.seen.add(`journal:${unit}`);
        return { lines: UNITS[unit].journal(this) };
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
        const point = [...this.mounts.names()].find((p) => p === norm(what) || this.mounts.find(p) === what);
        if (!point || point === '/')
            return {
                lines: [],
                error: `umount: ${what}: ${point === '/' ? 'target is busy' : 'not mounted'}`
            };
        this.mounts.delete(point);
        return { lines: [`${point} unmounted`] };
    };
}
