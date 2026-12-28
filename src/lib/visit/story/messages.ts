import type { ShotPhase, ThreatKind } from '#lib/visit/story/chase/shot';
import type { AttackId } from '#lib/content/attacks';
import type { None } from '#lib/core/messaging/channels';
import type { Deed, Gesture } from '#lib/kit/explore';
import type { ChaseWay, Husk, HurlKind } from '#lib/visit/street';
import type { DodgePhase } from '#lib/visit/story/chase/dodge';
import type { BeatId, Place, Speaker } from '#lib/visit/story/script/story-script';
import type { Reply, Station, StoryEvent, Where } from './story';
import type { PursuedPhase } from './story-types';

export type StoryEvents = {
    'story.advanced': { what: StoryEvent };
    /** The opening is at another beat (undefined: not running, skipped or over). */
    'story.beat': { beat: BeatId | undefined };
    /** A transmission on the channel is heard: coming in, going, or a syllable typed (`pitch`: the voice). */
    'comms.sounded': { kind: 'in' | 'out' | 'blip'; pitch: number };
};

/** What the opening tells the world as it happens (see `StoryFact`). */
export type OpeningEvents = {
    /** Something to show in the log; `show` opens the log for it. */
    'opening.said': { lines: string[]; error?: string; show: boolean };
    /** Where you stand now in `place` (none: its own view). */
    'opening.stood': { place: Place; station: Station | undefined };
    /** What your head rests on now in `place` (none: what the stand is for). */
    'opening.regarded': { place: Place; thing: string | undefined };
    /** Something done: seen done by the head, and what it was (the world and sound may follow). */
    'opening.acted': { gesture?: Gesture | 'jolt' | 'dodge'; deed?: Deed };
    /** On to another place. */
    'opening.travelled': { from: Place; to: Place };
    /** In the chase: the ways you may run now, aimed at in the world (none: none now). */
    'opening.offered': {
        ways: readonly ChaseWay[] | undefined;
        /** The colours of those pointing down each way. */
        tones: Readonly<Partial<Record<ChaseWay, readonly string[]>>>;
    };
    /** How fast the world runs against the clock on the wall (1: as it does; less: slowed). */
    'opening.paced': { rate: number };
    /** The turned, as processes: those there are now. */
    'opening.husks': { list: readonly Husk[] };
    /** A quick-time event opens, and the world draws what is coming. */
    'opening.threatened': { attack: AttackId; seconds: number };
    /** The shot moves on to `phase` (which takes `seconds`), at the processes in `slots`. */
    'opening.shot': { phase: ShotPhase; seconds: number; slots: readonly number[]; punch: boolean };
    /** A thing thrown at you on a run, as it moves on (`StoryFact` `hurled`). */
    'opening.hurled': { way: ChaseWay | undefined; id: number; slot: number; kind: HurlKind; word: string; phase: DodgePhase; seconds: number };
    /** The mouth that pursues you: what it does, how far behind you it is, how fast that closes, and whether it is drawn (`StoryFact` `pursued`). */
    'opening.pursued': { phase: PursuedPhase; gap: number; closing: number; shown: boolean };
    /** What is coming at you (none in `slots`: nothing now): the visor points at it. */
    'opening.incoming': { slots: readonly number[]; kind: ThreatKind; seconds: number };
};

export type OpeningCommands = {
    /** Where the opening has you now, for whoever comes in late. */
    'opening.where': None;
    /** A line typed at the shell. `unseen`: the visitor is in ghost mode. */
    'opening.input': { line: string; unseen: boolean; via?: 'tab' | 'history' };
    /** Put away the crew's tip on show. */
    'opening.dismissTip': None;
    /** A voice of the crew says a line on the channel (the first walk's WINSLOW, outside any beat's script). */
    'opening.remark': { who: Speaker; text: string };
};

export type OpeningReplies = {
    'opening.input': Reply;
    'opening.where': Where;
};
