import { PromptHelp, type Completion } from '#lib/kit/shell';

/** A prompt that completes nothing and suggests nothing, for stories of the terminal. */
export class StoryHelp extends PromptHelp {
    constructor() {
        super({ commands: {} });
    }

    protected paths(partial: string): Completion {
        return { line: partial, options: [] };
    }
}
