export type MenuProps = {
    /** 0 to 1; muted reads as 0. */
    volume: number;
    muted: boolean;
    onvolume: (volume: number) => void;
    /** Only where the admin map is offered. */
    onmap?: () => void;
    /** Only where the admin map is offered: the log of what was said on the buses. */
    onmessages?: () => void;
};
