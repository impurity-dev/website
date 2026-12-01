export type BootTone = 'info' | 'warn' | 'alert' | 'whisper';

export type BootLine = {
	text: string;
	tone: BootTone;
	/** Milliseconds per typed character. */
	speed: number;
	/** Milliseconds to linger once typed. */
	hold: number;
};

/** Everything is typed and held this much quicker than written: nobody should wait long. */
const PACE = { typing: 0.45, holding: 0.38 } as const;

const line = (text: string, tone: BootTone = 'info', speed = 18, hold = 220): BootLine => ({
	text,
	tone,
	speed: Math.round(speed * PACE.typing),
	hold: Math.round(hold * PACE.holding)
});

/** Starts like a routine boot, then something notices the visitor. */
export const BOOT_SCRIPT: readonly BootLine[] = [
	line('cold start :: no operator on record', 'info', 24, 500),
	line('loading core modules .............. ok'),
	line('mounting virtual filesystem ....... ok'),
	line('restoring memory sectors .......... 11,408 sectors are not ours', 'warn', 18, 600),
	line('last shutdown: never', 'warn', 40, 800),
	line('waking daemons .................... 6 of 5 responded', 'warn', 18, 700),
	line('is someone there?', 'whisper', 110, 1100),
	line('!! UNREGISTERED PRESENCE AT TERMINAL', 'alert', 14, 500),
	line('!! tracing origin ................. origin is THIS ROOM', 'alert', 14, 700),
	line('!! containment .................... FAILED', 'alert', 10, 300),
	line('!! firewall ....................... FAILED', 'alert', 8, 200),
	line('!! it is awake', 'alert', 60, 900),
	line('we can see you.', 'whisper', 130, 1200),
	line('identity required. do not look away.', 'alert', 45, 1300)
];
