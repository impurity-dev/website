import { HEX } from './ripples';

/** A lit cell to paint: its centre, how lit it is (0 to 1), how far it rises (a negative lift sinks it), and its colour. */
export type PaintCell = {
    x: number;
    y: number;
    glow: number;
    lift: number;
    colour: string;
};

const half = HEX.radius / 2;
const reach = HEX.height / 2;

const outline = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    ctx.beginPath();
    ctx.moveTo(x - HEX.radius, y);
    ctx.lineTo(x - half, y - reach);
    ctx.lineTo(x + half, y - reach);
    ctx.lineTo(x + HEX.radius, y);
    ctx.lineTo(x + half, y + reach);
    ctx.lineTo(x - half, y + reach);
    ctx.closePath();
};

/**
 * Paint lit cells as raised hexes: a shadow below each, then its lit face, its edge, and the upper
 * edges catching the light. Shadows go first so no face is covered. `strength` scales the light, `fade` dims all of it.
 */
export const paintCells = (ctx: CanvasRenderingContext2D, cells: readonly PaintCell[], strength = 1, fade = 1) => {
    ctx.lineWidth = 1;
    const lit = (glow: number, alpha: number) => Math.min(1, glow * alpha * strength) * fade;
    for (const { x, y, glow, lift } of cells) {
        if (lift < 0.05) continue;
        outline(ctx, x, y + lift);
        ctx.fillStyle = '#000000';
        ctx.globalAlpha = glow * 0.4 * fade;
        ctx.fill();
    }
    for (const { x, y, glow, lift, colour } of cells) {
        const top = y - lift;
        outline(ctx, x, top);
        ctx.fillStyle = colour;
        ctx.globalAlpha = lit(glow, 0.09);
        ctx.fill();
        ctx.strokeStyle = colour;
        ctx.globalAlpha = lit(glow, 0.3);
        ctx.stroke();
        // the lit upper edges catch the light; the lower ones stay in shade
        ctx.beginPath();
        ctx.moveTo(x - HEX.radius, top);
        ctx.lineTo(x - half, top - reach);
        ctx.lineTo(x + half, top - reach);
        ctx.lineTo(x + HEX.radius, top);
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = lit(glow, 0.4);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
};
