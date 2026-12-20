import { Registry } from '#lib/core/lifecycle/registry';
/**
 * The lines of a diagram and what travels on them. A connection's curve is defined once,
 * here, and used both to draw it and to place every message on it, so traffic can never
 * leave its line.
 */
export type Point = { x: number; y: number };

export type Wire = {
    /** The two ends, in a fixed order: traffic the other way runs the curve backwards. */
    a: string;
    b: string;
    /** How far the curve bows to one side, as a fraction of its length. */
    bow: number;
};

export const wireKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export const wireSet = (pairs: readonly (readonly [string, string, number?])[]) =>
    pairs.reduce(
        (wires, [x, y, bow = 0]) => {
            const [a, b] = x < y ? [x, y] : [y, x];
            // the bow is given as seen from the first end named
            wires.put(wireKey(a, b), { a, b, bow: x < y ? bow : -bow });
            return wires;
        },
        new Registry<Wire>({ what: 'wire' })
    );

/** The quadratic curve's three points, from `a` to `b`. */
export const curve = (from: Point, to: Point, bow: number): [Point, Point, Point] => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    return [from, { x: (from.x + to.x) / 2 - dy * bow, y: (from.y + to.y) / 2 + dx * bow }, to];
};

export const pointOn = ([a, c, b]: [Point, Point, Point], t: number): Point => {
    const u = 1 - t;
    return {
        x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
        y: u * u * a.y + 2 * u * t * c.y + t * t * b.y
    };
};

/** Where a message from `from` to `to` is, `t` (0..1) of the way, on its wire. */
export const along = (wires: Registry<Wire>, at: (id: string) => Point, from: string, to: string, t: number): Point | undefined => {
    const wire = wires.find(wireKey(from, to));
    if (!wire) return undefined;
    const shape = curve(at(wire.a), at(wire.b), wire.bow);
    return pointOn(shape, from === wire.a ? t : 1 - t);
};

export const strokeWire = (g: CanvasRenderingContext2D, shape: [Point, Point, Point]) => {
    const [a, c, b] = shape;
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.quadraticCurveTo(c.x, c.y, b.x, b.y);
    g.stroke();
};

/**
 * A message crosses in a few hundredths of a second, which nobody can see. So each is
 * drawn taking at least this long (in simulated time): the eye can follow it down its
 * line, and pausing or slowing the clock still holds or slows it.
 */
export const VISIBLE = 520;

export type Flight = { sent: number; arrives: number; lost: boolean };

const shownFor = ({ sent, arrives }: Flight) => Math.max(VISIBLE, arrives - sent);

/** How far along its wire a message is drawn: 0..1, or beyond when it is done. */
export const progress = (flight: Flight, now: number) => (now - flight.sent) / shownFor(flight);

export const stillShown = (flight: Flight, now: number) => progress(flight, now) <= 1;

/** A message as a bright head with a short tail lying along its wire. */
export const comet = (g: CanvasRenderingContext2D, wires: Registry<Wire>, at: (id: string) => Point, from: string, to: string, t: number, size: number) => {
    const head = along(wires, at, from, to, t);
    if (!head) return undefined;
    const base = g.globalAlpha;
    g.strokeStyle = g.fillStyle;
    g.lineCap = 'round';
    let previous = head;
    for (let i = 1; i <= 4; i++) {
        const point = along(wires, at, from, to, Math.max(0, t - i * 0.03))!;
        g.globalAlpha = base * (1 - i / 5);
        g.lineWidth = size * (1 - i / 6);
        g.beginPath();
        g.moveTo(previous.x, previous.y);
        g.lineTo(point.x, point.y);
        g.stroke();
        previous = point;
    }
    g.globalAlpha = base;
    g.beginPath();
    g.arc(head.x, head.y, size / 2 + 0.4, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 1;
    g.lineCap = 'butt';
    return head;
};
