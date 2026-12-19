/**
 * The journey as data: each chapter is a crossing from one landmark to the next, with the
 * puzzle that stands in its way: the causeway volume is not mounted, the lift needs its power,
 * the gateway answers on a port nobody knocks on.
 */
import type { WardId } from '#lib/sims/topology';
import type { PuzzleSpec } from '#lib/kit/puzzle';
import type { HubBox } from './box';
import type { CityWay } from '#lib/visit/city/metropolis/index';

export type Chapter = {
    id: string;
    /** The way that rises when it is solved (see `WAYS` in the city). */
    way: CityWay;
    from: string;
    to: string;
    /** What the crew says on arriving at the gap. */
    intro: string[];
    puzzle: PuzzleSpec<HubBox>;
    /** What it says when it is fixed, as the way rises. */
    solved: string[];
    /** What it says when the visitor gets to the end of it, if anything. */
    arrived?: string[];
};

const causeway: PuzzleSpec<HubBox> = {
    id: 'causeway',
    title: 'the causeway',
    steps: [
        {
            id: 'look',
            done: (w: HubBox) => w.seen.has('/var/log/causeway.log') || w.seen.has('/etc/fstab') || w.ran.has('lsblk') || w.ran.has('df') || w.seen.has('/mnt/causeway'),
            say: 'The causeway is down there, under the water. Something is keeping it from rising. Look around the machine: its log is in /var/log.',
            hints: ['Start with the log. ls /var/log, then cat what is there.', 'cat /var/log/causeway.log says what the causeway is waiting for.']
        },
        {
            id: 'mount',
            done: (w: HubBox) => w.mounted('/dev/causeway', '/mnt/causeway'),
            say: 'The causeway has no tiles to rise: its volume is not mounted. The disks are in /dev, and the machine remembers where each belongs.',
            hints: [
                'lsblk lists the disks and where they are mounted. /etc/fstab says where each should go.',
                'The causeway disk is /dev/causeway and wants /mnt/causeway. man mount tells how.',
                'mount /dev/causeway /mnt/causeway (or just: mount /mnt/causeway, which reads /etc/fstab).'
            ]
        }
    ]
};

const lift: PuzzleSpec<HubBox> = {
    id: 'lift',
    title: 'the lift',
    steps: [
        {
            id: 'look',
            done: (w: HubBox) => w.seen.has('/var/log/lift.log') || w.seen.has('/etc/lift.unit') || w.seen.has('status:lift') || w.seen.has('journal:lift'),
            say: 'The way on from Edge is up past the tower, by the lift. It does not move. Ask the machine why: units are services, and each keeps a log.',
            hints: ['systemctl status lift says how the lift is doing.', 'cat /var/log/lift.log, or journalctl -u lift, says what it is waiting for.']
        },
        {
            id: 'power',
            done: (w: HubBox) => w.active.has('power'),
            say: 'The lift will not start without something under it. A unit that Requires another cannot run before it.',
            hints: ['Look at what the lift requires: cat /etc/lift.unit.', 'Whatever it requires has to be running first. systemctl status power.', 'systemctl start power']
        },
        {
            id: 'lift',
            done: (w: HubBox) => w.active.has('lift'),
            say: 'Power is up. Now the lift will start.',
            hints: ['Start the lift now that what it needs is running.', 'systemctl start lift']
        }
    ]
};

const gateway: PuzzleSpec<HubBox> = {
    id: 'gateway',
    title: 'the gateway',
    steps: [
        {
            id: 'look',
            done: (w: HubBox) => w.seen.has('/var/log/gateway.log') || w.ran.has('ss'),
            say: 'The gangway to the Cache Market opens when the gateway answers. It keeps knocking and nothing answers. Read its log.',
            hints: [
                'cat /var/log/gateway.log says where the market keeps knocking.',
                'The gateway is up, but a service answers on one port only. ss -tlnp lists what listens where.'
            ]
        },
        {
            id: 'knock',
            done: (w: HubBox) => w.answered.has(9443),
            say: 'The market knocks on the wrong port. Find the port the gateway really listens on, and knock there yourself.',
            hints: ['ss -tlnp shows the gateway and its port.', 'curl localhost:<port> knocks on it.', 'curl localhost:9443']
        }
    ]
};

const ledger: PuzzleSpec<HubBox> = {
    id: 'ledger',
    title: 'the ledger',
    steps: [
        {
            id: 'look',
            done: (w: HubBox) => w.seen.has('/var/log/ledger.log') || w.seen.has('status:ledger@a'),
            say: 'The Ledger Quarter will not open its doors: the ledger is refusing writes. It keeps three replicas. Read its log.',
            hints: ['cat /var/log/ledger.log says what the ledger is waiting for.', 'systemctl status ledger@a says how a replica is doing, and how many are up.']
        },
        {
            id: 'majority',
            done: (w: HubBox) => w.quorum() >= 2,
            say: 'Three replicas, and not one is up. A write is accepted only when a majority of them has it.',
            hints: [
                'A majority of three is two. You do not need all of them.',
                'The replicas are ledger@a, ledger@b and ledger@c: start them with systemctl.',
                'systemctl start ledger@a, then ledger@b'
            ]
        }
    ]
};

const canal: PuzzleSpec<HubBox> = {
    id: 'canal',
    title: 'the canal',
    steps: [
        {
            id: 'look',
            done: (w: HubBox) => w.seen.has('/var/log/canal.log') || w.seen.has('status:consumer'),
            say: 'The canal is backing up: a long queue of messages, and nothing is taking them off it. Read its log, and ask the consumer how it is doing.',
            hints: ['cat /var/log/canal.log', 'systemctl status consumer says what it is stuck on, and how large the backlog is.']
        },
        {
            id: 'stop',
            done: (w: HubBox) => !w.stuck && !w.active.has('producer'),
            say: 'The consumer is stuck on one message, and the relay keeps adding more behind it. Restarting the consumer alone will not catch up: it drains slower than the relay fills. Ease the pressure first.',
            hints: [
                'Stop what is filling the canal, then restart what is stuck.',
                'systemctl stop producer, then systemctl restart consumer',
                'Then wait: systemctl status consumer shows the backlog going down.'
            ]
        },
        {
            id: 'drain',
            done: (w: HubBox) => !w.stuck && !w.active.has('producer') && w.backlog < 1,
            say: 'The consumer is moving again. Let it drain the backlog; do not start the relay until it has.',
            hints: ['Wait, and look: systemctl status consumer.']
        }
    ]
};

const yards: PuzzleSpec<HubBox> = {
    id: 'yards',
    title: 'the yards',
    steps: [
        {
            id: 'look',
            done: (w: HubBox) => w.seen.has('/srv/index.meta'),
            say: 'The yards keep an index, built from a log of orders. It has fallen behind: what it shows is old. See how far.',
            hints: ['cat /srv/index.meta says how far the index has read, and where the log ends.']
        },
        {
            id: 'replay',
            done: (w: HubBox) => w.applied >= 1280,
            say: 'The index is a view of the log. To catch it up you replay the log from where it stopped, in order.',
            hints: ['man replay', 'replay orders reads the log from where the index stopped.', 'replay orders --from 410']
        }
    ]
};

const keyway: PuzzleSpec<HubBox> = {
    id: 'keyway',
    title: 'the key',
    steps: [
        {
            id: 'look',
            done: (w: HubBox) => w.seen.has('/etc/tower.conf') || w.seen.has('/home/visitor/.ssh') || w.ran.has('ssh'),
            say: 'The tower is the control plane, and it takes only a key. The door is locked. Find out where the key is kept.',
            hints: ['cat /etc/tower.conf names the key to use.', 'ls -l /home/visitor/.ssh shows the key, and who may read it.']
        },
        {
            id: 'mode',
            done: (w: HubBox) => ['600', '400'].includes(w.modes.find('/home/visitor/.ssh/id_tower') ?? ''),
            say: 'A private key that anyone can read is not a key: ssh ignores it. Only its owner should be able to.',
            hints: [
                'ls -l shows the mode: -rw-r--r-- lets everyone read it.',
                'chmod sets the mode. 600 means only the owner may read and write.',
                'chmod 600 /home/visitor/.ssh/id_tower'
            ]
        },
        {
            id: 'ssh',
            done: (w: HubBox) => w.seen.has('ssh:tower'),
            say: 'The key is private now. Use it.',
            hints: ['ssh -i <the key> tower', 'ssh -i /home/visitor/.ssh/id_tower tower']
        }
    ]
};

export const CHAPTERS: readonly Chapter[] = [
    {
        id: 'causeway',
        from: 'plaza:harbour',
        to: 'plaza:edge',
        intro: [
            '[VESPER] That is the way to Edge, there, where the water is dark. The causeway is not up.',
            '[ORIN] Nothing is wrong with the water. It is a machine: look at how it is run.'
        ],
        way: 'causeway',
        puzzle: causeway,
        solved: ['[VESPER] Mounted. Listen to that: the tiles are coming up.', "[ORIN] Walk it. 'go edge', or 'run' if you are in a hurry."]
    },
    {
        id: 'lift',
        way: 'lift',
        from: 'plaza:edge',
        to: 'plaza:service-row',
        intro: ['[VESPER] Edge. The way on is up there, over our heads. That is the lift.'],
        puzzle: lift,
        solved: ['[ORIN] The car is coming. The spire is growing a tendril down to you.', "[VESPER] 'go service-row'. It carries you up the rest of the way."]
    },
    {
        id: 'gateway',
        way: 'gateway',
        from: 'plaza:service-row',
        to: 'plaza:cache-market',
        intro: ['[ORIN] Service Row. The next ward is the Cache Market, and its gangway is shut.'],
        puzzle: gateway,
        solved: ['[VESPER] It answered. The gangway is coming up.', "[ORIN] 'go cache-market'. Mind the drop."]
    },
    {
        id: 'ledger',
        way: 'ledger',
        from: 'plaza:cache-market',
        to: 'plaza:ledger-quarter',
        intro: ['[VESPER] The Cache Market. Next is the Ledger Quarter, and it is not taking anyone in.'],
        puzzle: ledger,
        solved: ['[ORIN] A majority is up. The ledger is open for writes, and the way is rising.', "[VESPER] 'go ledger-quarter'."]
    },
    {
        id: 'canal',
        way: 'canal',
        from: 'plaza:ledger-quarter',
        to: 'plaza:canals',
        intro: ['[ORIN] The Ledger Quarter. The canals lie beyond, and they are choked.'],
        puzzle: canal,
        solved: ['[VESPER] Drained. You eased the pressure first: that is the whole trick.', "[ORIN] 'go canals'. The pipe is a walkway now."]
    },
    {
        id: 'yards',
        way: 'yards',
        from: 'plaza:canals',
        to: 'plaza:derived-yards',
        intro: [
            '[VESPER] The Canals. Past them are the Derived Yards, and their index is stale.',
            "[ORIN] The street east to Bridgehead is open, if you want it: 'go bridgehead'."
        ],
        puzzle: yards,
        solved: ['[ORIN] Caught up: replaying the log is all a view needs.', "[VESPER] 'go derived-yards'."]
    },
    {
        id: 'keyway',
        way: 'keyway',
        from: 'plaza:service-row',
        to: 'plaza:tower',
        intro: [
            '[VESPER] The Derived Yards. That is the end of the road, and the last of it is the tower, back by Service Row.',
            '[ORIN] Its door wants a key. You can sort that out from here: it is only a machine.'
        ],
        puzzle: keyway,
        solved: ['[VESPER] You are in. The control plane answers.', "[ORIN] 'go tower'. Back to Service Row first: it is a long way, but the ways are open."],
        arrived: ['[VESPER] The tower. Everything you opened leads here: the control plane is in reach.', "[ORIN] Now up. 'climb' takes you to the summit."]
    }
];

/** What the crew says of each ward, the first time the visitor stands in it. */
export const WARD_TALK: Partial<Record<WardId, string>> = {
    edge: '[ORIN] Edge: every request comes in here, and is counted. Better to turn one away early than to fall over late.',
    'service-row': '[ORIN] Service Row: the gateways. They give up in time, try again under the same id, and leave alone what keeps failing.',
    'cache-market': '[ORIN] The Cache Market keeps copies close. One trip per key, or a popular one sends the whole crowd at the ledger.',
    'ledger-quarter': '[ORIN] The Ledger Quarter: the truth, in shards, each copied across three zones. A write counts when most of the copies have it.',
    canals: '[ORIN] The canals carry the log. Readers take it at their own pace, and what cannot be read is set aside.',
    'derived-yards': '[ORIN] The yards build indexes and graphs from the log. Lose one, and you read the log again.',
    tower: '[ORIN] The tower decides who holds what, and numbers each handing over. Whoever turns up with an old number is refused.',
    bridgehead: '[VESPER] Bridgehead. Across the water is the other region: slower to reach, and one cut away from being on its own.'
};

/** What the crew says at the top of the tower, where the journey ends. */
export const FINALE: string[] = [
    '[VESPER] The summit. Look down: every way you opened, from the water to here.',
    '[ORIN] The eye has the control plane, and you are close enough to take it back.',
    "[VESPER] 'blackout' when you are ready. Or read on: 'cd' goes anywhere."
];
