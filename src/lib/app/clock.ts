/** The browser's one game clock. A hidden tab stops the frames, and with them the game. */
export const startClock = (tick: (seconds: number) => void) => {
    let last: number | undefined;
    let frame = requestAnimationFrame(function loop(now) {
        if (last !== undefined) tick(Math.max(0, now - last) / 1000);
        last = now;
        frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
};
