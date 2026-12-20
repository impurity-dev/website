/**
 * The two partial rings round the visor's centre diamond (owner, 2026-12-11): your signal on its
 * left, the time left of an open quick-time event on its right. Pure: arcs, fills and tones.
 */

/** Where the rings sit: radius in the ring's own 100-unit box, and how far round each goes. */
export const RING = { radius: 36, span: 120 } as const;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const round = (n: number) => Math.round(n * 100) / 100;

/**
 * An arc of `RING.radius` as an SVG path, `span` degrees wide and centred on `centre` degrees
 * (0: right, 90: down, 180: left, 270: up), drawn clockwise on screen so a left arc starts at the
 * bottom and a right one at the top.
 */
export const arcPath = (centre: number, span: number = RING.span, radius: number = RING.radius) => {
    const from = rad(centre - span / 2);
    const to = rad(centre + span / 2);
    const at = (angle: number) => `${round(radius * Math.cos(angle))} ${round(radius * Math.sin(angle))}`;
    return `M ${at(from)} A ${radius} ${radius} 0 0 1 ${at(to)}`;
};

/** The arcs: signal on the left (draws up from the bottom), time on the right (drains downward). */
export const SIGNAL_ARC = arcPath(180);
export const TIME_ARC = arcPath(0);

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export const TONE = {
    fine: '#7ff6ff',
    warn: '#ffc23a',
    bad: '#ff2a3c',
    ghost: '#a79fd0',
    time: '#ffe9a8'
} as const;

/** Signal's fill (0 to 1) and colour. In ghost mode there is no signal to lose. */
export const signalGauge = (signal: number, max: number, ghost: boolean) => {
    const fill = ghost ? 1 : clamp(signal / max);
    const tone = ghost ? TONE.ghost : fill >= 0.6 ? TONE.fine : fill >= 0.35 ? TONE.warn : TONE.bad;
    return { fill, tone, text: ghost ? '--' : String(Math.round(clamp(signal / max) * max)) };
};

/** An event's time: what is left of it (0 to 1), its colour, and the seconds to read out. */
export const timeGauge = (left: number, seconds: number) => {
    const fill = seconds > 0 ? clamp(left / seconds) : 0;
    const tone = fill > 0.5 ? TONE.time : fill > 0.25 ? TONE.warn : TONE.bad;
    return { fill, tone, text: Math.max(0, left).toFixed(1) };
};

/** The open event the page tells the visor about, from a quick-time event or a challenge. */
export type EventClock = { left: number; seconds: number };

/** The clock to show: a challenge's if it has a limit, else the story's; none if neither. */
export const clockOf = (quick: EventClock | undefined, challenge: { remaining: number; limit: number } | undefined): EventClock | undefined => {
    if (challenge && Number.isFinite(challenge.limit)) return { left: challenge.remaining, seconds: challenge.limit };
    return quick && quick.seconds > 0 ? { left: quick.left, seconds: quick.seconds } : undefined;
};
