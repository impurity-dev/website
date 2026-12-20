/** The names of what the head can do about a thing typed (the actor that does them is `player/head/gesture.ts`). */
export const GESTURES = [
    'take',
    'sweep',
    'work',
    'solved',
    'dodge',
    'jolt',
    'shake',
    'crouch',
    // framed moments of the journey: how the head meets a beat, never a jump, none under less motion
    'rise',
    'dive',
    'stare',
    'first',
    'tower',
    'kill'
] as const;
export type GestureName = (typeof GESTURES)[number];
