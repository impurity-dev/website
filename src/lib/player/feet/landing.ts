/** Seconds the eyes take to come down and up again on landing from a move, and how far down. */
const LANDING = { seconds: 0.7, down: 1.3 } as const;

/** How far the eyes are down, `t` seconds after landing: quickly down, then slowly up. */
export const landingDip = (t: number) => {
    if (!(t >= 0 && t < LANDING.seconds)) return 0;
    const k = t / LANDING.seconds;
    return -LANDING.down * Math.sin(Math.PI * Math.sqrt(k)) * (1 - k * 0.3);
};
