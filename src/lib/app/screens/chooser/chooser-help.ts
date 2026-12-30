import { PromptHelp, type Completion, type PromptHelpProps } from '#lib/kit/shell';
import { completeLine } from './chooser-commands';

export type ChooserHelpProps = PromptHelpProps & { names: readonly string[] };

/** What the chooser's prompt completes and suggests: its few commands, by name. */
export class ChooserHelp extends PromptHelp {
    private readonly names: readonly string[];

    constructor(props: ChooserHelpProps) {
        super(props);
        this.names = props.names;
    }

    protected paths(partial: string): Completion {
        return completeLine(partial, this.names);
    }
}
