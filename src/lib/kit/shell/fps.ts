/**
 * Frames a second, for the terminal's top bar: counts the frames the browser draws in each
 * short window and reports once the window is over. Pure; the caller supplies the time.
 */
export type Tone = 'good' | 'warn' | 'bad';

export const WINDOW_MS = 500;

export class FpsMeter {
    private start: number | undefined;
    private frames = 0;

    /** Call once a frame, with the time in ms. Returns the new figure when a window has ended. */
    frame = (now: number): number | undefined => {
        if (this.start === undefined) {
            this.start = now;
            return undefined;
        }
        this.frames++;
        const elapsed = now - this.start;
        if (elapsed < WINDOW_MS) return undefined;
        const fps = (this.frames * 1000) / elapsed;
        this.start = now;
        this.frames = 0;
        return fps;
    };

    /** A gap long enough that nothing was drawn (a hidden tab): start counting afresh. */
    reset = () => {
        this.start = undefined;
        this.frames = 0;
    };
}

/** How healthy a figure is: a smooth 60 is good, under 30 is a stutter. */
export const toneOf = (fps: number): Tone => (fps >= 50 ? 'good' : fps >= 30 ? 'warn' : 'bad');
