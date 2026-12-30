import { PromptHelp, type Completion, type PromptHelpProps } from '#lib/kit/shell';
import { complete } from '#lib/content/fs';

export type ResumeHelpProps = PromptHelpProps & {
    /** The shell, read as it stands: where it is. */
    shell: { readonly dir: string };
};

/** What the résumé's prompt completes and suggests: paths from where the shell is, and the commands. */
export class ResumeHelp extends PromptHelp {
    private readonly shell: ResumeHelpProps['shell'];

    constructor(props: ResumeHelpProps) {
        super(props);
        this.shell = props.shell;
    }

    protected paths(partial: string): Completion {
        return complete(partial, this.shell.dir, Object.keys(this.props.commands), undefined, ['hack']);
    }
}
