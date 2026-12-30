/**
 * A small grid of pixels to draw pixel art on: shapes are filled by pixel, with no smoothing,
 * and shown scaled up. Pure; the screen is `Avatar.svelte`, which puts a grid on a canvas.
 * A colour is `0xAABBGGRR` (what a canvas reads); 0 is nothing.
 */
import { Memo } from '#lib/core/lifecycle/memo';

export const W = 64;
export const H = 64;

/** `#rgb` or `#rrggbb` as a pixel. */
class HexPixels extends Memo<string, number> {
    protected make(hex: string) {
        let h = hex.slice(1);
        if (h.length === 3) h = [...h].map((c) => c + c).join('');
        const n = parseInt(h, 16);
        return (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
    }
}

const parsed = new HexPixels();

export const rgba = (hex: string): number => parsed.get(hex);

/** `a` mixed toward `b` by `t` (0 to 1). */
export const mix = (a: string, b: string, t: number): string => {
    const parse = (hex: string) => {
        const n = parseInt(hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1), 16);
        return [n >> 16, (n >> 8) & 0xff, n & 0xff];
    };
    const [x, y] = [parse(a), parse(b)];
    return `#${x
        .map((v, i) =>
            Math.round(v + (y[i] - v) * t)
                .toString(16)
                .padStart(2, '0')
        )
        .join('')}`;
};

export class PixelGrid {
    readonly px = new Uint32Array(W * H);

    set = (x: number, y: number, color: number) => {
        x = Math.round(x);
        y = Math.round(y);
        if (x >= 0 && x < W && y >= 0 && y < H) this.px[y * W + x] = color;
    };

    get = (x: number, y: number): number => (x >= 0 && x < W && y >= 0 && y < H ? this.px[y * W + x] : 0);

    rect = (x: number, y: number, w: number, h: number, color: number) => {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, color);
    };

    /** An ellipse by pixel centres; `paint` may choose the colour by pixel (for shading). */
    ellipse = (cx: number, cy: number, rx: number, ry: number, paint: number | ((x: number, y: number) => number)) => {
        for (let y = Math.ceil(cy - ry); y <= Math.floor(cy + ry); y++)
            for (let x = Math.ceil(cx - rx); x <= Math.floor(cx + rx); x++)
                if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, typeof paint === 'number' ? paint : paint(x, y));
    };

    /** A filled polygon (even-odd, by pixel centres). */
    poly = (points: readonly (readonly [number, number])[], color: number) => {
        const ys = points.map((p) => p[1]);
        for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
            const cuts: number[] = [];
            points.forEach(([x0, y0], i) => {
                const [x1, y1] = points[(i + 1) % points.length];
                if (y0 === y1 || y < Math.min(y0, y1) || y >= Math.max(y0, y1)) return;
                cuts.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
            });
            cuts.sort((a, b) => a - b);
            for (let i = 0; i + 1 < cuts.length; i += 2) for (let x = Math.round(cuts[i]); x < Math.round(cuts[i + 1]); x++) this.set(x, y, color);
        }
    };

    line = (x0: number, y0: number, x1: number, y1: number, color: number) => {
        x0 = Math.round(x0);
        y0 = Math.round(y0);
        x1 = Math.round(x1);
        y1 = Math.round(y1);
        const dx = Math.abs(x1 - x0);
        const dy = -Math.abs(y1 - y0);
        const sx = x0 < x1 ? 1 : -1;
        const sy = y0 < y1 ? 1 : -1;
        let err = dx + dy;
        for (;;) {
            this.set(x0, y0, color);
            if (x0 === x1 && y0 === y1) return;
            const e2 = 2 * err;
            if (e2 >= dy) {
                err += dy;
                x0 += sx;
            }
            if (e2 <= dx) {
                err += dx;
                y0 += sy;
            }
        }
    };

    /** A one pixel edge, outside every shape drawn so far. */
    outline = (color: number) => {
        const edge: number[] = [];
        for (let y = 0; y < H; y++)
            for (let x = 0; x < W; x++) if (!this.get(x, y) && (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1))) edge.push(y * W + x);
        for (const i of edge) this.px[i] = color;
    };

    /** Slide a band of rows sideways, what is pushed off lost (a torn picture). */
    shiftRows = (from: number, to: number, dx: number) => {
        for (let y = Math.max(0, from); y < Math.min(H, to); y++) {
            const row = this.px.slice(y * W, (y + 1) * W);
            for (let x = 0; x < W; x++) this.px[y * W + x] = x - dx >= 0 && x - dx < W ? row[x - dx] : 0;
        }
    };

    /** Lay another grid over this one: its pixels win wherever it has any. */
    blit = (over: PixelGrid) => {
        for (let i = 0; i < this.px.length; i++) if (over.px[i]) this.px[i] = over.px[i];
    };

    clone = (): PixelGrid => {
        const copy = new PixelGrid();
        copy.px.set(this.px);
        return copy;
    };

    /** For a canvas: `new ImageData(grid.image(), W, H)`. */
    image = () => new Uint8ClampedArray(this.px.buffer, this.px.byteOffset, this.px.byteLength);
}
