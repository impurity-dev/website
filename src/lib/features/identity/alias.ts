const PREFIXES = [
	'null',
	'ghost',
	'void',
	'cipher',
	'static',
	'hollow',
	'neon',
	'grim',
	'zero',
	'black',
	'crimson',
	'silent',
	'rogue',
	'phantom',
	'dead',
	'glitch'
] as const;

const SUFFIXES = [
	'wraith',
	'daemon',
	'viper',
	'shade',
	'seraph',
	'raven',
	'warden',
	'specter',
	'jackal',
	'oracle',
	'reaper',
	'moth',
	'hound',
	'saint',
	'wire',
	'signal'
] as const;

const pick = <T>(items: readonly T[], random: () => number) =>
	items[Math.floor(random() * items.length)];

/** A hacker handle such as `hollow_moth.3f`. No spaces, so it sits cleanly in the prompt. */
export const generateAlias = (random: () => number = Math.random) => {
	const tag = Math.floor(random() * 256)
		.toString(16)
		.padStart(2, '0');
	return `${pick(PREFIXES, random)}_${pick(SUFFIXES, random)}.${tag}`;
};
