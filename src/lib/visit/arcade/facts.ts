/**
 * FOUR NINES runs as a small distributed system, and what it leaks as you work it is the owner's
 * résumé: each lesson's ticket prints one fact, and the room's notices carry a few more. Every
 * word of a fact is read from `#lib/content` (never typed here), so nothing can drift or be
 * invented. Pure.
 */
import { RESUME, type DistributedWork } from '#lib/content/resume';
import type { LessonId } from '#lib/visit/arcade/cabinets/lessons';

const metric = (test: RegExp) => RESUME.metrics.find((m) => test.test(m.label)) ?? RESUME.metrics[0];
const work = (test: RegExp): DistributedWork => RESUME.distributed.find((d) => test.test(d.title)) ?? RESUME.distributed[0];
const said = (m: { value: string; label: string }) => `${m.value} ${m.label}`;
const told = (d: DistributedWork) => `${d.title}: ${d.detail}`;

const AVAILABILITY = metric(/availability/i);
const RECOVERY = metric(/recovery/i);
const EVENTS = work(/event/i);
const SCALE = work(/global|availability/i);
const REPLAY = work(/replay/i);
const MONOLITH = work(/monolith/i);
const JOB = RESUME.experience[0];

/** What each lesson's ticket prints: a fact of the owner's, as FOUR NINES' system leaks it. */
export const TICKET_FACTS: Record<LessonId, string> = {
    look: RESUME.profile.focus,
    scores: said(AVAILABILITY),
    aisle: told(EVENTS),
    quorum: told(SCALE),
    prize: said(RECOVERY),
    booth: `${JOB.role}, ${JOB.company}`
};

/** A ticket as it prints: its number, and what it says. */
export const ticketLine = (n: number, fact: string) => `FOUR NINES · TICKET #${n} · ${fact}`;

/** The corkboard's on-call notice. */
export const ON_CALL = `ON-CALL TONIGHT. TARGET: ${said(RECOVERY)}.`;

/** The runbook kept out of sight behind the corkboard (`ls -a` at the back). */
export const RUNBOOK = [`RUNBOOK · ${REPLAY.title.toUpperCase()}`, REPLAY.detail, 'step 1: replay the log. step 2: it comes out the same. step 3: there is no step 3.'] as const;

/** Taped beside DEEP STACK's out-of-order note: it is being taken apart. */
export const MIGRATING = `MIGRATING · ${MONOLITH.title.toUpperCase()}`;
