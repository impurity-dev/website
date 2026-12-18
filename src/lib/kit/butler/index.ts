/**
 * WINSLOW, the recruiter's AI butler (owner, 2026-12-05): the assistant that comes with the
 * recruiting software the visitor boots up to find a candidate, and the voice that talks them
 * through the break-in and the opening, until the Watcher in the Rain overruns him. His icon
 * (`ButlerIcon`, in `butler/ui`) is the same wherever he is: on the software's screen, and in
 * the channel when he speaks.
 */
export const BUTLER = {
    name: 'WINSLOW',
    /** The software he comes with: recruiting, with a few extras nobody asks about. */
    product: 'WINSLOW Talent Acquisition Suite',
    version: '4.1',
    role: 'your recruiting assistant',
    /** Who he is once something else has hold of him. */
    overrun: 'not answering to you'
} as const;
