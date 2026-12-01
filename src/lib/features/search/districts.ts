/**
 * The way to each district's door: two forks, then a row of three buildings of which one
 * is the portal. Every way is marked by something you can see in the street, and the
 * crew's clue names the one to follow.
 */
export type Landmark =
	'mast' | 'arch' | 'tank' | 'crane' | 'obelisk' | 'stacks' | 'dome' | 'helix' | 'dish' | 'forge';

export const LANDMARK_NAMES: Record<Landmark, string> = {
	mast: 'the radio mast',
	arch: 'the broken arch',
	tank: 'the water tank',
	crane: 'the crane',
	obelisk: 'the obelisk',
	stacks: 'the stacked slabs',
	dome: 'the dome',
	helix: 'the twisted spire',
	dish: 'the great dish',
	forge: 'the burning chimneys'
};

export type Side = 'left' | 'ahead' | 'right';

export type Choice = { side: Side; landmark: Landmark };

export type Fork = {
	/** What the crew says here. */
	clue: string;
	ways: readonly Choice[];
	right: Side;
};

export type District = {
	realm: string;
	name: string;
	/** Two streets to walk, then the row of buildings. */
	forks: readonly [Fork, Fork, Fork];
};

const fork = (clue: string, right: Side, ways: [Side, Landmark][]): Fork => ({
	clue,
	right,
	ways: ways.map(([side, landmark]) => ({ side, landmark }))
});

export const DISTRICTS: readonly District[] = [
	{
		realm: 'experience',
		name: 'ARCHIVE WARD',
		forks: [
			fork('Records get hauled in by water. Follow the crane.', 'right', [
				['left', 'mast'],
				['right', 'crane']
			]),
			fork('Good. Now go under the broken arch.', 'left', [
				['left', 'arch'],
				['right', 'tank']
			]),
			fork('An archive keeps things in layers. Find the stacked slabs.', 'ahead', [
				['left', 'dome'],
				['ahead', 'stacks'],
				['right', 'obelisk']
			])
		]
	},
	{
		realm: 'about',
		name: 'CORTEX WARD',
		forks: [
			fork('Head for the obelisk. It marks whose city block this is.', 'left', [
				['left', 'obelisk'],
				['right', 'tank']
			]),
			fork('Past the radio mast. You can hear them thinking.', 'right', [
				['left', 'crane'],
				['right', 'mast']
			]),
			fork('A mind needs a skull. The dome.', 'right', [
				['left', 'stacks'],
				['ahead', 'forge'],
				['right', 'dome']
			])
		]
	},
	{
		realm: 'projects',
		name: 'FOUNDRY WARD',
		forks: [
			fork('Builders need lifting. Take the crane side.', 'left', [
				['left', 'crane'],
				['right', 'arch']
			]),
			fork('They cool everything from the water tank. Go that way.', 'left', [
				['left', 'tank'],
				['right', 'obelisk']
			]),
			fork('Where things get made, something is burning. The chimneys.', 'left', [
				['left', 'forge'],
				['ahead', 'dish'],
				['right', 'helix']
			])
		]
	},
	{
		realm: 'skills',
		name: 'HELIX WARD',
		forks: [
			fork('Under the arch first.', 'right', [
				['left', 'tank'],
				['right', 'arch']
			]),
			fork('Follow the obelisk.', 'right', [
				['left', 'mast'],
				['right', 'obelisk']
			]),
			fork('Look for what is wound like a strand of code. The twisted spire.', 'ahead', [
				['left', 'forge'],
				['ahead', 'helix'],
				['right', 'dish']
			])
		]
	},
	{
		realm: 'contact',
		name: 'SIGNAL WARD',
		forks: [
			fork('Where there is a mast, there is a line out.', 'right', [
				['left', 'arch'],
				['right', 'mast']
			]),
			fork('Round the water tank.', 'right', [
				['left', 'crane'],
				['right', 'tank']
			]),
			fork('Only one of these is listening. The great dish.', 'right', [
				['left', 'obelisk'],
				['ahead', 'dome'],
				['right', 'dish']
			])
		]
	}
];

export const districtFor = (realm: string) => DISTRICTS.find((d) => d.realm === realm);

export const streetId = (realm: string) => `street-${realm}`;
