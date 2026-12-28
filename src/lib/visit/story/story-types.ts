import type { ShotPhase, ThreatKind } from '#lib/visit/story/chase/shot';
import type { Tell, Vote } from '#lib/visit/arcade';
import type { AttackId } from '#lib/content/attacks';
import type { ChaseWay, Husk, HurlKind } from '#lib/visit/street';
import type { DodgePhase } from '#lib/visit/story/chase/dodge';
import type { Sight } from '#lib/kit/stealth';
import type { Deed, Gesture } from '#lib/kit/explore';
import type { BeatId, Place, Speaker } from '#lib/visit/story/script/story-script';

type Message = { who: Speaker; text: string };

/** Who points you down each way of the chase, by its word. */
export type Advice = Readonly<Partial<Record<ChaseWay, readonly Speaker[]>>>;

export type StorySnapshot = {
    /** The opening is playing; `undefined` beat means it has not begun or is over. */
    beat: BeatId | undefined;
    finished: boolean;
    place: Place;
    /** While exploring a place, where the prompt says you are: what `pwd` says there. */
    cwd: string | undefined;
    /** A line worth trying, where no one word goes on. */
    suggest: string | undefined;
    /** While exploring a place: every word it answers to (the terminal offers no others). */
    words: readonly string[] | undefined;
    /** What is being said, if anything. */
    message: Message | undefined;
    /** Changes with every new thing said. */
    serial: number;
    /** What to type to go on. */
    command: string | undefined;
    /** In the chase: the ways you may run (`cd <way>`), each a button on touch. */
    choices: readonly string[] | undefined;
    /** In the chase: who points down each way, first the one it is to be followed with. */
    advice: Advice;
    /** In the fall: the word to type before what is coming lands, and how long is left of how long. */
    quick: { word: string; left: number; seconds: number } | undefined;
    sight: Sight | undefined;
    /** In the arcade: tickets, lessons done of how many, and what you carry (for the visor). */
    arcade:
        | {
              tickets: number;
              learned: number;
              of: number;
              carried: readonly string[];
              /** QUORUM waiting for a vote. */
              vote?: Vote;
          }
        | undefined;
};

/** What a line typed during the opening did: dealt with, or left to the shell. */
export type Reply = { handled: boolean };

/** `struck`: the city caught you dawdling in the chase (signal lost, never below a floor). */
export type StoryEvent = 'caught' | 'moved' | 'struck' | 'finished';

/** Where you stand: a spot of a place you explore, a stand of the street, a station of the causeway. */
export type Station = string | number;

/**
 * What the opening tells the world, as it happens (`app/game/publish.ts` puts each on the bus).
 * It never says where things are by being read: everything that changes is told.
 */
export type StoryFact =
    /** Something to show in the log (`show`: open the log for it). */
    | { type: 'said'; lines: string[]; error?: string; show: boolean }
    /** Where you stand now (none: the place's own view). */
    | { type: 'stood'; place: Place; station: Station | undefined }
    /** What your head rests on now (none: what the stand is for). */
    | { type: 'regarded'; place: Place; thing: string | undefined }
    /** Something done: seen done by the head, and followed by whoever wants (`deed`). */
    | { type: 'acted'; gesture?: Gesture | 'jolt' | 'dodge'; deed?: Deed }
    /** On to another place. */
    | { type: 'travelled'; from: Place; to: Place }
    /** A line the opening leaves to the shell. */
    | { type: 'passed' }
    /** In the arcade: something too knowing seen, something hidden noticed. */
    | { type: 'glimpsed'; tell: Tell }
    | { type: 'noticed'; hidden: string }
    | { type: 'advanced'; what: StoryEvent }
    /** In the chase: the ways you may run now, to be aimed at (none: none now). */
    | {
          type: 'offered';
          ways: readonly ChaseWay[] | undefined;
          /** The colours of those pointing down each way (the first's is its own). */
          tones: Readonly<Partial<Record<ChaseWay, readonly string[]>>>;
      }
    /** How fast the world runs against the clock on the wall (1: as it does). */
    | { type: 'paced'; rate: number }
    /** A quick-time event opens: what is coming (`wave`, `drones`, `beam`: drawn by the world), and for how long. */
    | { type: 'threatened'; attack: AttackId; seconds: number }
    /** The turned, as processes: those there are now (none: there are none). */
    | { type: 'husks'; list: readonly Husk[] }
    /** The shot moves on to `phase`, which takes `seconds`; `slots`: what it is at (the visor locks on them). */
    | { type: 'shot'; phase: ShotPhase; seconds: number; slots: readonly number[]; punch: boolean }
    /**
     * A thing thrown at you on a run (`RUN-HURL`): the way it is thrown on (none: the first), its number and
     * slot (what the deck locks on), what it is and its word, and where it has got to (`seconds` until it lands, or 0 once over).
     */
    | { type: 'hurled'; way: ChaseWay | undefined; id: number; slot: number; kind: HurlKind; word: string; phase: DodgePhase; seconds: number }
    /** What is coming at you now (none: nothing): the processes in `slots`, and the seconds until it lands. */
    | { type: 'incoming'; slots: readonly number[]; kind: ThreatKind; seconds: number }
    /**
     * The mouth that pursues you (`MOUTH-*`): what it is doing, how far behind you it is, how fast that closes
     * (0: not closing), and whether it is drawn over the street (`MouthPhase`, `visit/story/chase/chase-mouth.ts`).
     */
    | { type: 'pursued'; phase: PursuedPhase; gap: number; closing: number; shown: boolean; running?: boolean };

/** What the pursuing mouth is doing. */
export type PursuedPhase = 'shut' | 'opening' | 'gnashing' | 'gaining' | 'lookback' | 'hidden' | 'returning' | 'gone';

/** Where the opening has you, for whoever comes in late (the world, built after it began). */
export type Where = {
    place: Place;
    station: Station | undefined;
    regard: string | undefined;
    /** The beat being played (none: not running, or over). */
    beat: BeatId | undefined;
    /** The turned, as processes, if there are any now. */
    husks: readonly Husk[];
    /** The mouth that pursues you, as last told. */
    pursued: Extract<StoryFact, { type: 'pursued' }>;
};

/** Where the opening has got to: at one of its beats, or over. */
export type Step = BeatId | 'over';

/** What the opening understands. `tick` is the eye's too, passed on to its round. */
export type StoryInput =
    | { type: 'tick'; dt: number }
    /** A line typed at the shell. `unseen`: the visitor is in ghost mode. */
    | { type: 'input'; line: string; unseen: boolean; via?: 'tab' | 'history' }
    /** Straight to the hub. */
    | { type: 'skip' }
    /** On to the next beat. */
    | { type: 'next' };

export const IDLE: StorySnapshot = {
    beat: undefined,
    finished: false,
    place: 'hub',
    cwd: undefined,
    suggest: undefined,
    words: undefined,
    message: undefined,
    serial: 0,
    command: undefined,
    choices: undefined,
    advice: {},
    quick: undefined,
    sight: undefined,
    arcade: undefined
};
