/**
 * What a click does to the page, worked out before it is drawn: the chosen card sends a wave out
 * from its outline, and every other card is wiped away behind the wave's front while honeycomb
 * cells cover it where it stands and flicker off. This is only the plan (who goes when, and which
 * way); `DissolvePainter` draws it and the cards' CSS wipes them.
 */
import { UNSEEDED, type Draws } from '#lib/core/data/rng';
import { cardOf, type CardName } from '#lib/app/screens/chooser/cards';

export type Box = {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
};

/** How a card is wiped: the side it goes from, when it starts, and how long it takes. */
export type Wipe = { to: string; wait: number; span: number };

/** One cell of honeycomb standing on a card. */
export type Shard = {
    /** The card's colour as `r g b`. */
    rgb: string;
    x: number;
    y: number;
    /** When the wave reaches it, in seconds. */
    delay: number;
    /** A fixed random 0 to 1 per cell: when it flickers on and off. */
    seed: number;
};

/** How fast the wave crosses the page, in px a second. */
export const WAVE_PX_S = 1500;
/** The honeycomb the cells keep to: the page's own tile (a cell is 32 x 27.71, 24 apart). */
export const CELL = { w: 32, h: 27.71, stepX: 24, radius: 16 } as const;

export type DissolvePlanProps = {
    chosen: CardName;
    boxes: ReadonlyMap<CardName, Box>;
    /** A 0 to 1 draw per cell; seeded in tests. */
    dice?: Draws;
};

export class DissolvePlan {
    /** The chosen card's box and colour: the wave leaves its outline. */
    readonly wave: { box: Box; rgb: string };
    readonly wipes = new Map<CardName, Wipe>();
    readonly shards: Shard[] = [];

    private readonly random: () => number;

    constructor(props: DissolvePlanProps) {
        const { chosen, boxes, dice = UNSEEDED } = props;
        this.random = dice.next;
        const from = boxes.get(chosen)!;
        this.wave = { box: from, rgb: cardOf(chosen).rgb };
        for (const [name, box] of boxes) {
            if (name !== chosen) this.plan(name, box, from);
        }
    }

    /** Plan one card going: the wave comes at it along the axis that separates it from the chosen one. */
    private plan(name: CardName, box: Box, from: Box) {
        const [dx, dy] = [box.left + box.width / 2 - (from.left + from.width / 2), box.top + box.height / 2 - (from.top + from.height / 2)];
        const across = Math.abs(dx) >= Math.abs(dy);
        const sign = (across ? dx : dy) > 0 ? 1 : -1;
        /** How far along the wave's way a point is from the chosen card's facing edge. */
        const reach = (x: number, y: number) => Math.max(0, across ? (sign > 0 ? x - from.right : from.left - x) : sign > 0 ? y - from.bottom : from.top - y);
        const near = across ? reach(sign > 0 ? box.left : box.right, 0) : reach(0, sign > 0 ? box.top : box.bottom);
        this.wipes.set(name, {
            to: across ? (sign > 0 ? 'to right' : 'to left') : sign > 0 ? 'to bottom' : 'to top',
            wait: near / WAVE_PX_S,
            span: (across ? box.width : box.height) / WAVE_PX_S
        });
        const rgb = cardOf(name).rgb;
        for (let col = 0; CELL.stepX * col <= box.width; col++) {
            for (let row = 0; row * CELL.h <= box.height; row++) {
                const x = CELL.radius + CELL.stepX * col;
                const y = CELL.h / 2 + CELL.h * row + (col & 1 ? CELL.h / 2 : 0);
                if (x > box.width || y > box.height) continue;
                this.shards.push({
                    rgb,
                    x: box.left + x,
                    y: box.top + y,
                    delay: reach(box.left + x, box.top + y) / WAVE_PX_S,
                    seed: this.random()
                });
            }
        }
    }
}
