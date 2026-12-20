/**
 * Where to stand a flat set of things so every one and its label can be seen from one
 * viewpoint looking toward +X: spread across the view, alternating between a near row and
 * a raised far one.
 */
export type Slot = { x: number; z: number; base: number };

export const arcSlots = (count: number, spread = 62): Slot[] =>
    Array.from({ length: count }, (_, i) => {
        const across = count > 1 ? 0.5 - i / (count - 1) : 0;
        const far = i % 2 === 1;
        return {
            // the ends come forward a little, round the viewer
            x: (far ? 24 : 8) - across * across * 16,
            // left of the view is +Z
            z: across * spread * (far ? 1.12 : 1),
            base: far ? 7 : 0
        };
    });
