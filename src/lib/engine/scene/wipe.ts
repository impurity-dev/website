import type { BrowserService } from '#lib/core/runtime/browser-service';
import type { Rgb } from '#lib/content/locations';

/** CSS pixels per wipe tile. */
const TILE = 30;

/** Deterministic per-cell noise in [0, 1). */
const cellNoise = (x: number, y: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * When (in cover units, 0..1) each tile of a `cols` × `rows` grid switches on: mostly by
 * distance from the centre — the wall rushes out at you — broken up by noise.
 */
export const wipeThresholds = (cols: number, rows: number): Float32Array => {
    const out = new Float32Array(cols * rows);
    const cx = (cols - 1) / 2;
    const cy = (rows - 1) / 2;
    const maxR = Math.hypot(cx, cy) || 1;
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            const radial = Math.hypot(x - cx, y - cy) / maxR;
            out[y * cols + x] = Math.min(0.999, radial * 0.6 + cellNoise(x, y) * 0.4);
        }
    }
    return out;
};

const shade = ([r, g, b]: Rgb, k: number) => `rgb(${Math.round(Math.min(1, r * k) * 255)}, ${Math.round(Math.min(1, g * k) * 255)}, ${Math.round(Math.min(1, b * k) * 255)})`;

export type VoxelWipeProps = { canvas: HTMLCanvasElement; browser: BrowserService };

/** Paints the transition wall of voxels onto a 2D canvas laid over the viewport. */
export class VoxelWipe {
    private readonly canvas: HTMLCanvasElement;
    private readonly ctx: CanvasRenderingContext2D | null;
    private cols = 0;
    private rows = 0;
    private thresholds: Float32Array = new Float32Array(0);
    private lastCover = 0;

    constructor(private readonly props: VoxelWipeProps) {
        const { canvas } = props;
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
    }

    draw = (cover: number, color: Rgb) => {
        const ctx = this.ctx;
        if (!ctx) return;
        if (cover <= 0) {
            if (this.lastCover > 0) ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            this.lastCover = 0;
            return;
        }
        this.lastCover = cover;
        this.fit();
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        const w = this.canvas.width / this.cols;
        const h = this.canvas.height / this.rows;
        for (let y = 0; y < this.rows; y++) {
            for (let x = 0; x < this.cols; x++) {
                const threshold = this.thresholds[y * this.cols + x];
                if (threshold >= cover) continue;
                // Tiles that have only just switched on burn white-hot at the wall's edge.
                const age = (cover - threshold) / 0.12;
                const k = age < 1 ? 2.2 - age * 1.4 : 0.55 + (0.25 * ((x * 7 + y * 13) % 5)) / 4;
                ctx.fillStyle = shade(color, k);
                ctx.fillRect(Math.floor(x * w), Math.floor(y * h), Math.ceil(w) - 1, Math.ceil(h) - 1);
            }
        }
    };

    private fit = () => {
        const dpr = Math.min(2, this.props.browser.pixelRatio);
        const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
        const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
        if (this.canvas.width !== w || this.canvas.height !== h || !this.cols) {
            this.canvas.width = w;
            this.canvas.height = h;
            this.cols = Math.max(1, Math.ceil(this.canvas.clientWidth / TILE));
            this.rows = Math.max(1, Math.ceil(this.canvas.clientHeight / TILE));
            this.thresholds = wipeThresholds(this.cols, this.rows);
        }
    };
}
