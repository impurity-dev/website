/**
 * A payload as one log line. A message may carry a live object (a realm, a scene) that holds the engine and
 * loops back on itself, so only plain data is walked: a class instance is named, never opened.
 */
export const describe = (payload: unknown): string => {
    const seen = new WeakSet<object>();
    const text = JSON.stringify(payload, (_key, value: unknown) => {
        if (typeof value !== 'object' || value === null) return value;
        const proto: unknown = Object.getPrototypeOf(value);
        if (proto !== Object.prototype && proto !== Array.prototype && proto !== null) return `[${(value as object).constructor.name}]`;
        if (seen.has(value)) return '[circular]';
        seen.add(value);
        return value;
    });
    return text ?? 'undefined';
};
