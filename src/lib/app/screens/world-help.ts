import { PromptHelp, type Completion, type PromptHelpProps } from '#lib/kit/shell';
import { complete } from '#lib/content/fs';

export type WorldHelpProps = PromptHelpProps & {
    /** The shell, read as it stands: where it is. */
    shell: { readonly dir: string };
    /** The story: in the chase it completes the ways you may run. */
    story: { complete(line: string, nearest?: readonly number[]): Completion | undefined };
    /** What can be run at now: the husks nearest, for the chase. */
    targets: readonly number[];
};

/** What the world's prompt completes and suggests: the story's own words first, then `sudo`, then paths. */
export class WorldHelp extends PromptHelp {
    private readonly shell: WorldHelpProps['shell'];
    private readonly story: WorldHelpProps['story'];
    private readonly targets: readonly number[];

    constructor(props: WorldHelpProps) {
        super(props);
        this.shell = props.shell;
        this.story = props.story;
        this.targets = props.targets;
    }

    protected paths(partial: string): Completion {
        return complete(partial, this.shell.dir, Object.keys(this.props.commands), undefined, ['resume']);
    }

    override complete(line: string): Completion {
        return this.story.complete(line, this.targets) ?? this.afterSudo(line) ?? this.paths(line);
    }

    /** Tab after `sudo `: the command to run as root. */
    private afterSudo(line: string): Completion | undefined {
        const word = /^sudo\s+(\S*)$/.exec(line)?.[1];
        if (word === undefined) return undefined;
        const done = complete(word, this.shell.dir, Object.keys(this.props.commands));
        return { line: `sudo ${done.line}`, options: done.options };
    }
}
