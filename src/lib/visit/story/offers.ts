/** What the opening puts on offer at the prompt, from what the story shows now. */
import { isChaseWay } from '#lib/visit/street';
import { designOf } from '#lib/kit/face';
import type { Offer } from '#lib/kit/shell';
import { unmet } from '#lib/visit/story/script/emotions';
import { SPEAKERS, type Speaker } from '#lib/visit/story/script/story-script';
import type { StorySnapshot } from './story';

/**
 * First what is wanted at once (what is coming for you, QUORUM's vote), then the ways of the
 * chase, or else the one line that goes on. Only a way someone points down has a colour: the
 * crew's, or the Watcher's lure (owner, 2026-12-11).
 */
export const offersOf = ({ beat, quick, command, suggest, choices, advice, arcade }: StorySnapshot): Offer[] => {
    const named = (who: Speaker) => (unmet(who, beat) ? '???' : SPEAKERS[who].name);
    const way = (choice: string): Offer => {
        const word = choice.slice('cd '.length);
        const pointing = isChaseWay(word) ? advice[word] : undefined;
        return pointing
            ? {
                  command: choice,
                  tones: pointing.map((who) => designOf(who).accent),
                  by: [...new Set(pointing.map(named))].join(' + ')
              }
            : { command: choice };
    };
    const now = arcade?.vote?.phrase ?? quick?.word ?? command;
    const ways = choices?.map(way) ?? [];
    const next = now ?? (ways.length ? undefined : suggest);
    return [...(next ? [{ command: next }] : []), ...ways];
};
