/**
 * The deck's colour: the arm builds in it, the shot leaves in it, the charge gathers in it, and
 * whatever the shot takes dissolves into it. One place, so they cannot drift apart.
 */
export const BEAM_COLOUR = {
    /** Over-bright, for a shader (the bloom takes it). */
    hdr: [0.15, 1.4, 0.7],
    /** For the page. */
    css: '#4af2a1',
    /** The core of a beam, nearly white. */
    core: '#eafff4'
} as const;
