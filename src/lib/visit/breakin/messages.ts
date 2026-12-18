/** What the break-in announces. */
export type IntrusionEvents = {
    /** The rig struck a key typing for you, or ticked printing its answer. */
    'intrusion.struck': { sound: 'key' | 'print' };
};
