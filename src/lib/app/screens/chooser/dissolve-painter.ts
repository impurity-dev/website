import { CELL, WAVE_PX_S, type DissolvePlan } from './dissolve';

/** Seconds a cell lives: it covers the card, then flickers off. */
const CELL_S = 0.35;
/** The share of a cell's life it spends covering the card, and how many flicker steps follow. */
const COVER = 0.25;
const FLICKERS = 8;
/** The lines of the wave: how many echo out, the wait between one and the next, and how far they reach. */
const ECHOES = 5;
const ECHO_GAP_S = 0.045;
const REACH_PX = 800;

/**
 * Whether a fizzling cell is still lit, `q` of the way through its flicker (0 to 1): in steps, with a
 * chance that falls to nothing, the same for the same cell and step.
 */
export const stillLit = (seed: number, q: number) => {
    const step = Math.floor(q * FLICKERS);
    const roll = (Math.sin((seed * 1e4 + step * 12.9898) * 78.233) * 43758.5453) % 1;
    return Math.abs(roll) <= (1 - q) ** 1.6;
};

export type DissolvePainterProps = { plan: DissolvePlan };

/** Draws a plan on a canvas: the echoing outlines of the wave, and the cells that cover and fizzle. */
export class DissolvePainter {
    private readonly hex = new Path2D();

    private readonly plan: DissolvePlan;

    constructor(props: DissolvePainterProps) {
        this.plan = props.plan;
        const [rad, half, reach] = [CELL.radius, CELL.radius / 2, CELL.h / 2];
        this.hex.moveTo(-rad, 0);
        this.hex.lineTo(-half, -reach);
        this.hex.lineTo(half, -reach);
        this.hex.lineTo(rad, 0);
        this.hex.lineTo(half, reach);
        this.hex.lineTo(-half, reach);
        this.hex.closePath();
    }

    /** Draw the plan `now` seconds after the click. */
    paint(ctx: CanvasRenderingContext2D, dpr: number, now: number) {
        const { box, rgb } = this.plan.wave;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        // the wave itself: lines echoing out from the chosen card, each one behind the last and fainter
        for (let echo = 0; echo < ECHOES; echo++) {
            const out = (now - echo * ECHO_GAP_S) * WAVE_PX_S;
            const alpha = (1 - echo / ECHOES) * Math.max(0, 1 - out / REACH_PX) * 0.45;
            if (out <= 0 || alpha <= 0) continue;
            ctx.strokeStyle = `rgb(${rgb} / ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(box.left - out, box.top - out, box.width + out * 2, box.height + out * 2);
        }
        for (const cell of this.plan.shards) {
            const p = (now - cell.delay) / CELL_S;
            if (p <= 0 || p >= 1) continue;
            const [r, g, b] = cell.rgb.split(' ').map(Number);
            ctx.setTransform(dpr, 0, 0, dpr, dpr * cell.x, dpr * cell.y);
            if (p < COVER) {
                // covering the card: a dark cell, edged in its colour
                ctx.fillStyle = `rgb(${r * 0.1} ${g * 0.1} ${b * 0.1})`;
                ctx.fill(this.hex);
            } else if (stillLit(cell.seed, (p - COVER) / (1 - COVER))) {
                ctx.fillStyle = `rgb(${cell.rgb} / 0.22)`;
                ctx.fill(this.hex);
            } else {
                continue;
            }
            ctx.strokeStyle = `rgb(${cell.rgb} / 0.4)`;
            ctx.stroke(this.hex);
        }
    }
}
