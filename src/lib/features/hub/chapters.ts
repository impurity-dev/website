/**
 * The journey as data: each chapter is a crossing from one landmark to the next, with the
 * puzzle that stands in its way: the causeway volume is not mounted, the lift needs its power,
 * the gateway answers on a port nobody knocks on.
 */
import type { PuzzleSpec } from './puzzle';
import type { HubWorld } from './world';

export type Chapter = {
	id: string;
	/** The way that rises when it is solved (see `WAYS` in the city). */
	way: string;
	from: string;
	to: string;
	/** What the crew says on arriving at the gap. */
	intro: string[];
	puzzle: PuzzleSpec;
	/** What it says when it is fixed, as the way rises. */
	solved: string[];
};

const causeway: PuzzleSpec = {
	id: 'causeway',
	title: 'the causeway',
	steps: [
		{
			id: 'look',
			done: (w: HubWorld) =>
				w.seen.has('/var/log/causeway.log') ||
				w.seen.has('/etc/fstab') ||
				w.ran.has('lsblk') ||
				w.ran.has('df') ||
				w.seen.has('/mnt/causeway'),
			say: 'The causeway is down there, under the water. Something is keeping it from rising. Look around the machine: its log is in /var/log.',
			hints: [
				'Start with the log. ls /var/log, then cat what is there.',
				'cat /var/log/causeway.log says what the causeway is waiting for.'
			]
		},
		{
			id: 'mount',
			done: (w: HubWorld) => w.mounted('/dev/causeway', '/mnt/causeway'),
			say: 'The causeway has no tiles to rise: its volume is not mounted. The disks are in /dev, and the machine remembers where each belongs.',
			hints: [
				'lsblk lists the disks and where they are mounted. /etc/fstab says where each should go.',
				'The causeway disk is /dev/causeway and wants /mnt/causeway. man mount tells how.',
				'mount /dev/causeway /mnt/causeway (or just: mount /mnt/causeway, which reads /etc/fstab).'
			]
		}
	]
};

const lift: PuzzleSpec = {
	id: 'lift',
	title: 'the lift',
	steps: [
		{
			id: 'look',
			done: (w: HubWorld) =>
				w.seen.has('/var/log/lift.log') ||
				w.seen.has('/etc/lift.unit') ||
				w.seen.has('status:lift') ||
				w.seen.has('journal:lift'),
			say: 'The way on from Edge is up the spire, by the lift. It does not move. Ask the machine why: units are services, and each keeps a log.',
			hints: [
				'systemctl status lift says how the lift is doing.',
				'cat /var/log/lift.log, or journalctl -u lift, says what it is waiting for.'
			]
		},
		{
			id: 'power',
			done: (w: HubWorld) => w.active.has('power'),
			say: 'The lift will not start without something under it. A unit that Requires another cannot run before it.',
			hints: [
				'Look at what the lift requires: cat /etc/lift.unit.',
				'Whatever it requires has to be running first. systemctl status power.',
				'systemctl start power'
			]
		},
		{
			id: 'lift',
			done: (w: HubWorld) => w.active.has('lift'),
			say: 'Power is up. Now the lift will start.',
			hints: ['Start the lift now that what it needs is running.', 'systemctl start lift']
		}
	]
};

const gateway: PuzzleSpec = {
	id: 'gateway',
	title: 'the gateway',
	steps: [
		{
			id: 'look',
			done: (w: HubWorld) => w.seen.has('/var/log/gateway.log') || w.ran.has('ss'),
			say: 'The gangway to the Cache Market opens when the gateway answers. It keeps knocking and nothing answers. Read its log.',
			hints: [
				'cat /var/log/gateway.log says where the market keeps knocking.',
				'The gateway is up, but a service answers on one port only. ss -tlnp lists what listens where.'
			]
		},
		{
			id: 'knock',
			done: (w: HubWorld) => w.answered.has(9443),
			say: 'The market knocks on the wrong port. Find the port the gateway really listens on, and knock there yourself.',
			hints: [
				'ss -tlnp shows the gateway and its port.',
				'curl localhost:<port> knocks on it.',
				'curl localhost:9443'
			]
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
		solved: [
			'[VESPER] Mounted. Listen to that: the tiles are coming up.',
			"[ORIN] Walk it. 'go edge', or 'run' if you are in a hurry."
		]
	},
	{
		id: 'lift',
		way: 'lift',
		from: 'plaza:edge',
		to: 'plaza:service-row',
		intro: ['[VESPER] Edge. The way on is up there, over our heads. That is the lift.'],
		puzzle: lift,
		solved: [
			'[ORIN] The car is coming. The spire is growing a tendril down to you.',
			"[VESPER] 'go service-row'. It carries you up the rest of the way."
		]
	},
	{
		id: 'gateway',
		way: 'gateway',
		from: 'plaza:service-row',
		to: 'plaza:cache-market',
		intro: ['[ORIN] Service Row. The next ward is the Cache Market, and its gangway is shut.'],
		puzzle: gateway,
		solved: [
			'[VESPER] It answered. The gangway is coming up.',
			"[ORIN] 'go cache-market'. Mind the drop."
		]
	}
];

export const chapterFor = (from: string, to: string) =>
	CHAPTERS.find((c) => c.from === from && c.to === to);
