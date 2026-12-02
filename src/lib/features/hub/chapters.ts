/**
 * The journey as data: each chapter is a crossing from one landmark to the next, with the
 * puzzle that stands in its way. This slice has the first (harbour → Edge: the causeway volume
 * is not mounted).
 */
import type { PuzzleSpec } from './puzzle';
import type { HubWorld } from './world';

export type Chapter = {
	id: string;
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

export const CHAPTERS: readonly Chapter[] = [
	{
		id: 'causeway',
		from: 'plaza:harbour',
		to: 'plaza:edge',
		intro: [
			'[VESPER] That is the way to Edge, there, where the water is dark. The causeway is not up.',
			'[ORIN] Nothing is wrong with the water. It is a machine: look at how it is run.'
		],
		puzzle: causeway,
		solved: [
			'[VESPER] Mounted. Listen to that: the tiles are coming up.',
			"[ORIN] Walk it. 'go edge', or 'run' if you are in a hurry."
		]
	}
];

export const chapterFor = (from: string, to: string) =>
	CHAPTERS.find((c) => c.from === from && c.to === to);
