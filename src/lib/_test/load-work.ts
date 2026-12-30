import { LoadWork } from '#lib/core/machine/loadable';

export type FnWorkProps<T> = { id: string; run: () => Promise<T> | T };

/** A piece of work whose doing a test says in a line. */
export class FnWork<T> extends LoadWork<T> {
    readonly id: string;
    private readonly doing: () => Promise<T> | T;

    constructor(props: FnWorkProps<T>) {
        super();
        this.id = props.id;
        this.doing = props.run;
    }

    run() {
        return this.doing();
    }
}
