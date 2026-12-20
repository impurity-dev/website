/** An SVG path for one series, newest at the right, in a 100 × 29 box. */
export const sparkline = (values: readonly number[], top: number, length: number) =>
    values
        .map((v, i) => {
            const x = ((i + length - values.length) / (length - 1)) * 100;
            return `${i ? 'L' : 'M'}${x.toFixed(1)} ${(28 - (Math.min(v, top) / top) * 26).toFixed(1)}`;
        })
        .join('');
